"""Train and evaluate a research-only ZenFlow model from the public study files."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss, log_loss, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[2]
CHECKSUMS = {
    "merged_df": "4bc867ce4224232c21207db3b9db17c0",
    "panic": "7a06f98f4a75e1563a3b3b544296d20e",
    "emotion_diary": "8896a4a2385d425f20be84e38b981b12",
    "sleep": "1be33efbd0add476747c41ae4b0c5fac",
}
HISTORY = ["episodeDays7", "answeredDays7", "episodeDays28", "answeredDays28"]
FULL = HISTORY + ["meanSleepHours7", "sleepDays7"]
SEED = 42


def read_table(directory, name, columns):
    path = directory / f"{name}.feather"
    if hashlib.md5(path.read_bytes()).hexdigest() != CHECKSUMS[name]:
        raise ValueError(f"{name}: file does not match the pinned Zenodo release")
    frame = pd.read_feather(path, columns=columns)
    if "date" in frame:
        frame["date"] = pd.to_datetime(frame["date"], format="%Y-%m-%d")
    return frame


def study_histories(directory):
    # Use only the participant IDs from the study's merged analysis table.
    cohort = sorted(read_table(directory, "merged_df", ["ID"]).ID.unique())
    diary = read_table(directory, "emotion_diary", ["ID", "date"])
    panic = read_table(directory, "panic", ["ID", "date", "panic"])
    if not set(panic.panic).issubset({1, 2}):
        raise ValueError("Unrecognized panic code")
    panic["date"] += pd.to_timedelta(panic["panic"].eq(1).astype(int), unit="D")
    sleep = read_table(directory, "sleep", ["ID", "date", "sleep_duration"])
    sleep = sleep[sleep.sleep_duration.gt(0) & sleep.sleep_duration.le(24)].copy()
    # Raw sleep lots can involve the following morning. Lag by one day and
    # fall back to the longest interval when several are present on a date.
    sleep["date"] += pd.Timedelta(days=1)
    sleep = sleep.groupby(["ID", "date"], as_index=False).sleep_duration.max()

    def date_key(date):
        return date.date().isoformat()

    participants = []
    for index, identity in enumerate(cohort):
        history = {date_key(date): {"episode": "no"} for date in diary.loc[diary.ID.eq(identity), "date"]}
        for date in panic.loc[panic.ID.eq(identity), "date"]:
            history.setdefault(date_key(date), {})["episode"] = "yes"
        for row in sleep[sleep.ID.eq(identity)].itertuples(index=False):
            history.setdefault(date_key(row.date), {})["sleepHours"] = row.sleep_duration
        participants.append({"participant": f"study-{index:02}", "history": history})
    return participants


def build_rows(participants):
    with TemporaryDirectory(prefix="zenflow-forecast-") as directory:
        path = Path(directory) / "histories.json"
        path.write_text(json.dumps(participants), encoding="utf-8")
        result = subprocess.run(
            ["node", "--import", "tsx", "scripts/forecast/buildExamples.ts", str(path)],
            cwd=ROOT, capture_output=True, check=True, text=True,
        )
    return pd.DataFrame(json.loads(result.stdout))


def split_participants(rows):
    # Split once by participant and keep the final test group out of selection.
    participants = rows.groupby("participant").outcome.max().sort_index()
    development, test = train_test_split(
        participants, test_size=0.2, random_state=SEED, stratify=participants,
    )
    train, validation = train_test_split(
        development, test_size=0.25, random_state=SEED, stratify=development,
    )
    return tuple(rows[rows.participant.isin(group.index)] for group in (train, validation, test))


def fit(train, features, strength):
    estimator = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(), LogisticRegression(C=strength))
    return estimator.fit(train[features], train.outcome)


def metrics(rows, predictions):
    truth = rows.outcome.to_numpy()
    return {
        "brier": float(brier_score_loss(truth, predictions)),
        "averagePrecision": float(average_precision_score(truth, predictions)),
        "rocAuc": float(roc_auc_score(truth, predictions)),
        "logLoss": float(log_loss(truth, predictions, labels=[0, 1])),
        "meanProbability": float(np.mean(predictions)),
    }


def describe(rows):
    return {"participants": rows.participant.nunique(), "rows": len(rows), "positives": int(rows.outcome.sum())}


def temporal_check(development, features, strength):
    # Keep the last 30% of eligible anchors for each participant, and purge
    # training targets whose seven-day follow-up overlaps that test period.
    training, later = [], []
    for _, rows in development.groupby("participant"):
        ordered = rows.sort_values("day")
        pivot = int(len(ordered) * 0.7)
        cutoff = pd.Timestamp(ordered.iloc[pivot].day)
        training.append(ordered[pd.to_datetime(ordered.day) + pd.Timedelta(days=7) < cutoff])
        later.append(ordered.iloc[pivot:])
    train, test = pd.concat(training), pd.concat(later)
    result = fit(train, features, strength).predict_proba(test[features])[:, 1]
    return {"train": describe(train), "test": describe(test), "metrics": metrics(test, result)}


def artifact(estimator, features, strength):
    impute, scale, model = estimator.steps
    return {
        "version": "jang-2024-v1",
        "status": "research-only",
        "horizonDays": 7,
        "features": features,
        "impute": impute[1].statistics_.tolist(),
        "center": scale[1].mean_.tolist(),
        "scale": scale[1].scale_.tolist(),
        "weights": model[1].coef_[0].tolist(),
        "intercept": float(model[1].intercept_[0]),
        "regularizationC": strength,
    }


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, allow_nan=False) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("data", type=Path, help="Directory of Feather files from Zenodo record 13633241")
    parser.add_argument("--model", type=Path, required=True)
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args()
    participants = study_histories(args.data)
    rows = build_rows(participants)
    train, validation, test = split_participants(rows)
    candidates = []
    for features in (HISTORY, FULL):
        if not train[features].notna().any().all():
            raise ValueError("A feature has no training observations")
        for strength in (0.01, 0.1, 1.0, 10.0):
            estimator = fit(train, features, strength)
            result = metrics(validation, estimator.predict_proba(validation[features])[:, 1])
            candidates.append((result["brier"], strength, features, result))
    _, strength, features, _ = min(candidates, key=lambda candidate: candidate[0])
    development = pd.concat([train, validation])
    estimator = fit(development, features, strength)
    history_strength = min(
        (candidate for candidate in candidates if candidate[2] == HISTORY), key=lambda candidate: candidate[0],
    )[1]
    history = fit(development, HISTORY, history_strength)
    prediction = estimator.predict_proba(test[features])[:, 1]
    development_rate = development.outcome.mean()
    # Use an artificial fixture for cross-language checks. Never publish study rows.
    fixture = {name: value for name, value in zip(FULL, [1, 5, 2, 16, None, 0])}
    fixture_vector = pd.DataFrame([fixture])[features]
    report = {
        "dataset": "10.5281/zenodo.13633241",
        "seed": SEED,
        "cohortParticipants": len(participants),
        "outcomes": {
            answer: sum(day.get("episode") == answer for item in participants for day in item["history"].values())
            for answer in ("yes", "no")
        },
        "splits": {name: describe(part) for name, part in zip(("train", "validation", "test"), (train, validation, test))},
        "validationCandidates": [
            {"features": columns, "regularizationC": scale, **result}
            for _, scale, columns, result in candidates
        ],
        "heldOutTest": {
            "constantBaseline": metrics(test, np.full(len(test), development_rate)),
            "episodeHistoryBaseline": metrics(test, history.predict_proba(test[HISTORY])[:, 1]),
            "selectedModel": metrics(test, prediction),
        },
        "developmentTemporalCheck": temporal_check(development, features, strength),
        "syntheticParityFixture": {
            "features": fixture,
            "probability": float(estimator.predict_proba(fixture_vector)[:, 1][0]),
        },
    }
    write_json(args.model, artifact(estimator, features, strength))
    write_json(args.report, report)
    print(json.dumps({key: report[key] for key in ("splits", "heldOutTest")}, indent=2))


if __name__ == "__main__":
    main()
