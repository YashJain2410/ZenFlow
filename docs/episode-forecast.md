# Seven-day episode forecast

## Status

ZenFlow ships an optional daily episode check-in and an on-device learning pipeline. The numeric forecast is a **developer-only research preview**. The model was trained and evaluated retrospectively against one public cohort. Independent prospective validation is pending. The ordinary app displays the episode check-in and the existing wellness outlook. It issues no episode-risk alerts.

## Research and provenance

- Jang et al., *A digital phenotyping dataset for impending panic symptoms: a prospective longitudinal study*, Scientific Data (2024), [study and codebook](https://doi.org/10.1038/s41597-024-04147-6). The study followed 43 participants using app diaries and wearables.
- [Original processed tables, Zenodo DOI 10.5281/zenodo.13633241](https://zenodo.org/records/13633241), Creative Commons Attribution 4.0. Analysis uses `merged_df.feather` for cohort membership only, plus `panic.feather`, `emotion_diary.feather` and `sleep.feather`. The loader checks each file against Zenodo’s published MD5 checksum. The repo contains no participant-level records.
- [Authors’ panic preprocessing](https://github.com/DigitalHealthcareLab/24PanicPrediction/blob/HEAD/src/1_preprocessing/other_panic.py) and [merge script](https://github.com/DigitalHealthcareLab/24PanicPrediction/blob/HEAD/src/3_data_merge/data_merge.py). In the panic table, code 2 means same-day report and code 1 is a record shifted one day earlier. We recover event dates from both codes and deduplicate. The merged analysis table zero-fills missing values and removes code-2 days, so its label field is unsuitable for this target.
- The [2022 seven-day cohort study](https://medinform.jmir.org/2022/2/e33063/) informed the horizon. The [2025 scoping review](https://pmc.ncbi.nlm.nih.gov/articles/PMC12576224/) discusses variation in wearable studies and uncertainty in prediction timeframes. The separate [LEMURS study](https://www.frontiersin.org/journals/digital-health/articles/10.3389/fdgth.2026.1978650/full) could support independent evaluation if the investigators and their IRB grant access. We trained solely on the public Jang cohort.

## Outcome and inputs

For each eligible anchor date, the retrospective target is **one or more reported panic-symptom days in the following seven local calendar days**. A day with a completed emotion diary and no separate panic report is treated as a proxy negative. A day lacking both records remains unknown. We require documented follow-up on all seven days for both classes in the training experiment. This limits unequal follow-up between positive and negative windows, but selects for more consistent reporters. The study’s negative proxy differs from the app’s direct Yes/No question.

The source mapping produced 422 report days and 6,584 proxy-negative diary days across the 43-person cohort. A model anchor requires an answered day and at least seven answered days in the previous 28 days, inclusive of the anchor. Features use only dates through the anchor. The preview uses yesterday as the anchor, so its period starts today. Existing local episode entries are user-editable and record the latest edit timestamp.

The candidate predictors were report counts and answered-day counts over 7 and 28 days, optionally with mean sleep hours and sleep coverage over 7 days. For study sleep, we shift records forward one day to avoid using sleep measurements for an interval that may end the next morning. On dates with several sleep rows, we use the longest valid interval. The released research artifact uses episode history and coverage only. Sleep did not improve participant-validation Brier score. Caffeine, raw sensors and demographics were outside these experiments. Study diary dates do not establish exactly when each report became available, which limits retrospective conclusions.

## Experiment and results

We used median imputation, standard scaling and L2-regularized logistic regression. The shared TypeScript pipeline builds input vectors for training and browser inference. Participant-disjoint splits were stratified by whether the participant had a positive eligible window, using seed 42. We selected the feature set and regularization strength on validation Brier score, then refit on training and validation combined. We ran an initial exploratory label-coverage experiment before choosing the current symmetric coverage rule, so the final internal holdout is still development evidence.

| Split | Participants | Windows | Positive windows |
|---|---:|---:|---:|
| Training | 21 | 2,920 | 404 |
| Validation | 8 | 1,010 | 298 |
| Participant holdout | 8 | 608 | 90 |

Six participants contributed no eligible windows. Overlapping seven-day windows are correlated, so 608 windows do not represent 608 independent observations.

| Participant holdout comparison | Brier ↓ | Average precision ↑ | ROC AUC ↑ | Log loss ↓ |
|---|---:|---:|---:|---:|
| Constant development prevalence | 0.1271 | 0.1480 | 0.5000 | 0.4226 |
| Episode-history logistic regression, selected model | 0.0580 | 0.8071 | 0.9754 | 0.2088 |

Best validation Brier was 0.1606 for history only and 0.1626 with sleep. The mean forecast on the holdout was 16.0%, with 14.8% observed positive windows. Agreement of those averages alone does not establish calibration. The artifact uses the fitted logistic probability with no separate calibration step. As a secondary development check, a within-person chronological split held out the last 30% of eligible anchors and removed training windows that overlapped the test period. Its 1,193 windows had Brier 0.0893 and average precision 0.6418.

The versioned browser artifact [`model.json`](../src/wellness/forecast/model.json) contains the ordered features, imputation values, means, scales, weights, intercept and selected regularization `C=10`. The model beat a constant-prevalence baseline in this cohort. Gains over the episode-history baseline were zero because the same model was selected. These results do not establish transportability to ZenFlow users or clinical suitability. Before public probabilities, validate with an independent cohort using direct daily Yes/No outcomes, check calibration across risk levels and users, and predefine acceptable false-alarm and missed-episode rates.

## Reproduce and test

Download the four files listed above into a directory outside the repo. With Node dependencies installed and Python 3.12 available:

```sh
python3.12 -m venv /tmp/zenflow-forecast-venv
/tmp/zenflow-forecast-venv/bin/python -m pip install -r scripts/forecast/requirements.txt
/tmp/zenflow-forecast-venv/bin/python -W error scripts/forecast/train.py /path/to/zenodo-files \
  --model /tmp/zenflow-model.json --report /tmp/zenflow-forecast-report.json
diff -u src/wellness/forecast/model.json /tmp/zenflow-model.json
npm run lint
npm test
npm run build
```

The report contains aggregate metrics and a synthetic Python-to-TypeScript parity fixture. Tiny floating-point differences can occur across platforms; the parity test tolerates differences below `1e-10`.

For local research preview, start Vite development mode with `VITE_ZENFLOW_RESEARCH_FORECAST=true npm run dev`. Open **Daily check-in**. With the flag absent, only the local entry form appears. A development preview needs an answer for yesterday and seven answered days through yesterday within the previous 28 days. Production builds keep the number hidden even when the flag is set. Episode answers are stored locally, with no upload or tracking endpoint.
