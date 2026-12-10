import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner TEXT NOT NULL,
    body TEXT NOT NULL,
    parent_id INTEGER REFERENCES posts(id),
    status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS posts_review ON posts(status, parent_id, id);
CREATE INDEX IF NOT EXISTS posts_owner ON posts(owner, created_at);
CREATE TABLE IF NOT EXISTS reports (
    post_id INTEGER NOT NULL REFERENCES posts(id),
    reporter TEXT NOT NULL,
    reason TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (post_id, reporter)
);
CREATE TABLE IF NOT EXISTS learning (
    owner TEXT PRIMARY KEY,
    choice TEXT,
    contributed_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS recommendations (
    round INTEGER PRIMARY KEY AUTOINCREMENT,
    meditation REAL NOT NULL,
    practice REAL NOT NULL,
    game REAL NOT NULL
);
"""


def database_path() -> Path:
    return Path(os.environ.get("PANICANCHOR_DB", ".data/panicanchor.sqlite3"))


def connect() -> sqlite3.Connection:
    path = database_path()
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    path.touch(mode=0o600, exist_ok=True)
    connection = sqlite3.connect(path, timeout=5.0)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def initialize():
    with session() as conn:
        conn.executescript(SCHEMA)


@contextmanager
def session(write=False):
    connection = connect()
    try:
        if write:
            connection.execute("BEGIN IMMEDIATE")
        yield connection
        connection.commit()
    except BaseException:
        connection.rollback()
        raise
    finally:
        connection.close()
