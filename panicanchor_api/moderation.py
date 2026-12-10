"""Moderate the community from a trusted deployment shell."""
import argparse
import json

from .store import initialize, session


def queue():
    with session() as conn:
        posts = conn.execute(
            """SELECT p.id, p.parent_id, p.body, p.status,
                      COALESCE((SELECT group_concat(DISTINCT reason) FROM reports r WHERE r.post_id = p.id), '') AS reports
               FROM posts p WHERE p.status = 'pending'
                 OR (p.status = 'approved' AND EXISTS (SELECT 1 FROM reports r WHERE r.post_id = p.id))
               ORDER BY p.id LIMIT 100"""
        ).fetchall()
    for post in posts:
        print(json.dumps(dict(post), ensure_ascii=True))


def moderate(post_id, decision):
    statuses = {"approve": "approved", "reject": "rejected", "hide": "rejected"}
    with session(write=True) as conn:
        if decision == "approve":
            row = conn.execute(
                """SELECT child.status FROM posts child
                   WHERE child.id = ? AND child.status = 'pending' AND
                     (child.parent_id IS NULL OR EXISTS (
                         SELECT 1 FROM posts parent WHERE parent.id = child.parent_id AND parent.status = 'approved'
                     ))""",
                (post_id,),
            ).fetchone()
            if not row:
                return False
        previous = "approved" if decision == "hide" else "pending"
        return bool(conn.execute(
            "UPDATE posts SET status = ? WHERE id = ? AND status = ?",
            (statuses[decision], post_id, previous),
        ).rowcount)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("queue")
    for action in ("approve", "reject", "hide"):
        commands.add_parser(action).add_argument("id", type=int)
    args = parser.parse_args()
    initialize()
    if args.action == "queue":
        queue()
    elif not moderate(args.id, args.action):
        parser.exit(1, "The post could not make that transition.\n")


if __name__ == "__main__":
    main()
