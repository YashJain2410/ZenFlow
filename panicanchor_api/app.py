import hashlib
import re
import time
from contextlib import asynccontextmanager
from typing import Annotated, Literal, Optional

from fastapi import FastAPI, Header, HTTPException, Query, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator

from .store import initialize, session

PRACTICES = ("meditation", "practice", "game")
COHORT_SIZE = 20
MAX_PENDING = 500


@asynccontextmanager
async def lifespan(_app):
    initialize()
    yield


app = FastAPI(title="PanicAnchor", lifespan=lifespan)


@app.middleware("http")
async def private_responses(request: Request, call_next):
    length = request.headers.get("content-length")
    if length and (not length.isdecimal() or int(length) > 16_384):
        response = JSONResponse({"detail": "Request body is too large."}, status_code=413)
    else:
        response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


class PostDraft(BaseModel):
    body: str = Field(min_length=12, max_length=1000)
    parent_id: Optional[int] = Field(default=None, gt=0)

    @field_validator("body", mode="before")
    @classmethod
    def normalize(cls, value):
        return value.strip() if isinstance(value, str) else value


class Report(BaseModel):
    reason: Literal["privacy", "unsafe advice", "harassment", "spam", "other"]


class Feedback(BaseModel):
    choice: Literal["meditation", "practice", "game"]


DeviceHeader = Annotated[Optional[str], Header(alias="X-Anchor-Device")]


def owner_key(value: Optional[str], namespace: str = "community"):
    if not value or not re.fullmatch(r"[0-9a-f]{32,64}", value):
        raise HTTPException(401, "A valid device session is required.")
    return hashlib.sha256(f"{namespace}:{value}".encode()).hexdigest()


def post_record(row, caller: str):
    return {
        "id": row["id"],
        "parent_id": row["parent_id"],
        "body": row["body"],
        "status": row["status"],
        "own": row["owner"] == caller,
        "created_at": row["created_at"],
    }


def approved_post(conn, post_id):
    return conn.execute(
        """SELECT child.id, child.parent_id FROM posts child
           WHERE child.id = ? AND child.status = 'approved'
             AND (child.parent_id IS NULL OR EXISTS (
                 SELECT 1 FROM posts parent WHERE parent.id = child.parent_id AND parent.status = 'approved'
             ))""",
        (post_id,),
    ).fetchone()


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/community")
def community(device: DeviceHeader = None, before: Optional[int] = Query(default=None, gt=0)):
    owner = owner_key(device)
    with session() as conn:
        roots = conn.execute(
            """SELECT * FROM posts WHERE parent_id IS NULL AND status = 'approved'
               AND (? IS NULL OR id < ?) ORDER BY id DESC LIMIT 21""",
            (before, before),
        ).fetchall()
        visible = roots[:20]
        threads = []
        for row in visible:
            replies = conn.execute(
                """SELECT * FROM posts WHERE parent_id = ? AND status = 'approved'
                   ORDER BY id LIMIT 40""",
                (row["id"],),
            ).fetchall()
            threads.append({**post_record(row, owner), "replies": [post_record(item, owner) for item in replies]})

        submissions = conn.execute(
            """SELECT * FROM posts WHERE owner = ? AND status IN ('pending', 'rejected')
               ORDER BY id DESC LIMIT 20""",
            (owner,),
        ).fetchall()
        return {
            "threads": threads,
            "before": visible[-1]["id"] if len(roots) > 20 else None,
            "submissions": [post_record(row, owner) for row in submissions],
        }


@app.post("/community", status_code=201)
def submit(draft: PostDraft, device: DeviceHeader = None):
    owner = owner_key(device)
    if re.search(r"https?://|www\.|\b[\w.+-]+@[\w.-]+\.\w{2,}\b|(?<!\d)(?:\+?\d[\s().-]*){7,15}(?!\d)", draft.body, re.I):
        raise HTTPException(400, "Remove links and contact details before sharing.")
    now = int(time.time())
    with session(write=True) as conn:
        recent = conn.execute("SELECT count(*) FROM posts WHERE owner = ? AND created_at > ?", (owner, now - 86400)).fetchone()[0]
        if recent >= 5:
            raise HTTPException(429, "You can submit five messages per day.")
        pending = conn.execute("SELECT count(*) FROM posts WHERE status = 'pending'").fetchone()[0]
        if pending >= MAX_PENDING:
            raise HTTPException(503, "The review queue is full. Please check back later.")
        if draft.parent_id is not None:
            parent = approved_post(conn, draft.parent_id)
            if not parent or parent["parent_id"] is not None:
                raise HTTPException(404, "The discussion is unavailable.")
            replies = conn.execute(
                "SELECT count(*) FROM posts WHERE parent_id = ? AND status IN ('pending', 'approved')",
                (draft.parent_id,),
            ).fetchone()[0]
            if replies >= 40:
                raise HTTPException(409, "This discussion has reached its reply limit.")

        cursor = conn.execute(
            "INSERT INTO posts(owner, body, parent_id, created_at) VALUES (?, ?, ?, ?)",
            (owner, draft.body, draft.parent_id, now),
        )
        return {"id": cursor.lastrowid, "status": "pending"}


@app.post("/community/{post_id}/report")
def report_post(post_id: int, report: Report, device: DeviceHeader = None):
    reporter = owner_key(device)
    with session(write=True) as conn:
        if not approved_post(conn, post_id):
            raise HTTPException(404, "The message is unavailable.")
        now = int(time.time())
        recent = conn.execute(
            "SELECT count(*) FROM reports WHERE reporter = ? AND created_at > ?",
            (reporter, now - 86400),
        ).fetchone()[0]
        if recent >= 10:
            raise HTTPException(429, "You have reached the daily report limit.")
        conn.execute(
            "INSERT OR IGNORE INTO reports VALUES (?, ?, ?, ?)",
            (post_id, reporter, report.reason, now),
        )
    return {"status": "reported"}


@app.delete("/community/{post_id}", status_code=204)
def remove_post(post_id: int, device: DeviceHeader = None):
    owner = owner_key(device)
    with session(write=True) as conn:
        removed = conn.execute(
            "UPDATE posts SET status = 'deleted', body = '' WHERE id = ? AND owner = ? AND status != 'deleted'",
            (post_id, owner),
        ).rowcount
        if not removed:
            raise HTTPException(404, "The message is unavailable.")


@app.get("/learning")
def learning():
    with session() as conn:
        latest = conn.execute("SELECT * FROM recommendations ORDER BY round DESC LIMIT 1").fetchone()
    return {
        "ready": latest is not None,
        "prior": {name: latest[name] for name in PRACTICES} if latest else {},
    }


@app.post("/learning", status_code=201)
def update_model(feedback: Feedback, device: DeviceHeader = None):
    owner = owner_key(device, "practice-feedback")
    with session(write=True) as conn:
        cursor = conn.execute(
            "INSERT OR IGNORE INTO learning VALUES (?, ?, ?)",
            (owner, feedback.choice, int(time.time())),
        )
        if not cursor.rowcount:
            return {"accepted": False}

        rows = conn.execute("SELECT choice, count(*) AS quantity FROM learning WHERE choice IS NOT NULL GROUP BY choice").fetchall()
        size = sum(item["quantity"] for item in rows)
        if size >= COHORT_SIZE:
            counts = {item["choice"]: item["quantity"] for item in rows}
            scores = [max(0, (counts.get(kind, 0) / size - 0.2) / 0.4) for kind in PRACTICES]
            total = sum(scores) or 1
            conn.execute(
                "INSERT INTO recommendations(meditation, practice, game) VALUES (?, ?, ?)",
                [round(score / total, 3) for score in scores],
            )
            conn.execute("UPDATE learning SET choice = NULL WHERE choice IS NOT NULL")
    return {"accepted": True}
