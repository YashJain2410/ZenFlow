import os
import tempfile
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from panicanchor_api.app import app, COHORT_SIZE
from panicanchor_api.moderation import moderate
from panicanchor_api.store import session


def device(number):
    return {"X-Anchor-Device": f"{number:064x}"}


class PanicAnchorApiTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        environment = patch.dict(os.environ, {"PANICANCHOR_DB": self.directory.name + "/test.sqlite3"})
        environment.start()
        self.addCleanup(environment.stop)
        self.client = TestClient(app)
        self.client.__enter__()
        self.addCleanup(self.client.__exit__, None, None, None)

    def create_post(self, number, text="A grounding practice helped me pause.", parent=None):
        response = self.client.post(
            "/community", json={"body": text, "parent_id": parent}, headers=device(number)
        )
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()["id"]

    def test_moderation_ownership_replies_reports_and_deletion(self):
        self.assertEqual(self.client.get("/community").status_code, 401)
        post = self.create_post(1)
        self.assertEqual(self.client.get("/community", headers=device(2)).json()["threads"], [])
        own = self.client.get("/community", headers=device(1)).json()["submissions"]
        self.assertEqual(own[0]["status"], "pending")
        self.assertEqual(self.client.delete(f"/community/{post}", headers=device(2)).status_code, 404)
        self.assertTrue(moderate(post, "approve"))
        visible = self.client.get("/community", headers=device(2)).json()["threads"][0]
        self.assertFalse(visible["own"])
        self.assertNotIn("owner", visible)

        reply = self.create_post(2, "Thank you for sharing your experience.", post)
        self.assertTrue(moderate(reply, "approve"))
        feed = self.client.get("/community", headers=device(1)).json()["threads"]
        self.assertEqual(feed[0]["replies"][0]["id"], reply)

        report = self.client.post(f"/community/{reply}/report", json={"reason": "privacy"}, headers=device(1))
        self.assertEqual(report.status_code, 200)
        self.assertTrue(moderate(reply, "hide"))
        self.assertEqual(self.client.get("/community", headers=device(2)).json()["threads"][0]["replies"], [])
        self.assertEqual(self.client.delete(f"/community/{post}", headers=device(1)).status_code, 204)
        self.assertEqual(self.client.get("/community", headers=device(2)).json()["threads"], [])

    def test_sensitive_contact_fields_and_daily_post_limit(self):
        denied = self.client.post("/community", headers=device(1), json={"body": "Contact me at person@example.com"})
        self.assertEqual(denied.status_code, 400)
        self.assertEqual(self.client.get("/health").headers["cache-control"], "no-store")
        for _ in range(5):
            self.create_post(1)
        limited = self.client.post("/community", headers=device(1), json={"body": "Here is a new message."})
        self.assertEqual(limited.status_code, 429)

    def test_learning_publishes_only_after_a_full_cohort_and_is_idempotent(self):
        for number in range(COHORT_SIZE - 1):
            response = self.client.post("/learning", json={"choice": "practice"}, headers=device(number))
            self.assertTrue(response.json()["accepted"])
        self.assertFalse(self.client.get("/learning").json()["ready"])
        repeated = self.client.post("/learning", json={"choice": "meditation"}, headers=device(0))
        self.assertFalse(repeated.json()["accepted"])
        self.client.post("/learning", json={"choice": "practice"}, headers=device(COHORT_SIZE))
        result = self.client.get("/learning").json()
        self.assertTrue(result["ready"])
        self.assertEqual(result["prior"]["practice"], 1)
        with session() as conn:
            self.assertEqual(conn.execute("SELECT count(choice) FROM learning").fetchone()[0], 0)


if __name__ == "__main__":
    unittest.main()
