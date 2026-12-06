"""Simple SQLite-backed HTTP server for EasyPlan."""

import json
import sqlite3
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "easyplan.db"
HOST = "0.0.0.0"
PORT = 8123

SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS company (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    assigned_member_id TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'Medium',
    due_date TEXT NOT NULL DEFAULT '',
    reviewed INTEGER NOT NULL DEFAULT 0,
    decline_reason TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_member_id) REFERENCES members(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS task_comments (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    author_id TEXT NOT NULL,
    text TEXT NOT NULL,
    time TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'comment',
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS purchases (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    item TEXT NOT NULL,
    amount REAL NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    purchase_id TEXT NOT NULL,
    name TEXT NOT NULL,
    amount REAL NOT NULL,
    date TEXT NOT NULL,
    FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    channel_id TEXT NOT NULL,
    sender_id TEXT NOT NULL,
    text TEXT NOT NULL,
    time TEXT NOT NULL
);
"""


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def seed_if_empty(conn: sqlite3.Connection) -> None:
    if conn.execute("SELECT COUNT(*) FROM company").fetchone()[0] > 0:
        return

    with conn:
        conn.execute("INSERT INTO company (id, name) VALUES (1, ?)", ("EasyPlan Demo Co.",))
        conn.executemany(
            "INSERT INTO members (id, name, email, password, role) VALUES (?, ?, ?, ?, ?)",
            [
                ("m1", "Owner", "owner@easyplan.com", "1234", "owner"),
                ("m2", "Ahmed", "ahmed@easyplan.com", "1234", "staff"),
                ("m3", "Sara", "sara@easyplan.com", "1234", "staff"),
            ],
        )
        conn.executemany(
            "INSERT INTO projects (id, name, status) VALUES (?, ?, ?)",
            [
                ("p1", "Website Redesign", "Active"),
                ("p2", "Mobile App", "Active"),
            ],
        )
        conn.executemany(
            """
            INSERT INTO tasks (id, project_id, assigned_member_id, title, status, priority, due_date, reviewed, decline_reason)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                ("t1", "p1", "m2", "Design homepage", "Doing", "High", "2026-01-15", 0, ""),
                ("t2", "p1", "m3", "Write website content", "To Do", "Medium", "2026-12-20", 0, ""),
                ("t3", "p2", "m2", "Setup project repo", "Done", "Low", "2026-01-05", 0, ""),
            ],
        )
        conn.executemany(
            "INSERT INTO purchases (id, project_id, item, amount) VALUES (?, ?, ?, ?)",
            [
                ("b1", "p1", "Stock photos", 1000),
                ("b2", "p2", "Cloud hosting", 300),
            ],
        )
        conn.executemany(
            "INSERT INTO payments (id, purchase_id, name, amount, date) VALUES (?, ?, ?, ?, ?)",
            [
                ("pay1", "b1", "Initial deposit", 600, "2026-01-10"),
            ],
        )
        conn.executemany(
            "INSERT INTO messages (id, channel_id, sender_id, text, time) VALUES (?, ?, ?, ?, ?)",
            [
                ("msg1", "group", "m1", "Welcome to the team group chat!", "2026-01-10T09:00:00.000Z"),
                ("msg2", "m1__m2", "m1", "Hi Ahmed, how is the homepage design going?", "2026-01-10T09:15:00.000Z"),
            ],
        )


def init_db() -> None:
    with get_conn() as conn:
        conn.executescript(SCHEMA_SQL)
        seed_if_empty(conn)


def read_db() -> dict:
    with get_conn() as conn:
        company_row = conn.execute("SELECT name FROM company WHERE id = 1").fetchone()
        members = [
            dict(r)
            for r in conn.execute("SELECT id, name, email, password, role FROM members").fetchall()
        ]
        projects = [
            dict(r)
            for r in conn.execute("SELECT id, name, status FROM projects").fetchall()
        ]

        comments_by_task: dict[str, list[dict]] = {}
        for c in conn.execute(
            "SELECT id, task_id, author_id, text, time, type FROM task_comments"
        ).fetchall():
            comments_by_task.setdefault(c["task_id"], []).append(
                {
                    "id": c["id"],
                    "authorId": c["author_id"],
                    "text": c["text"],
                    "time": c["time"],
                    "type": c["type"],
                }
            )

        tasks = []
        for t in conn.execute(
            """
            SELECT id, project_id, assigned_member_id, title, status, priority, due_date, reviewed, decline_reason
            FROM tasks
            """
        ).fetchall():
            task_obj = {
                "id": t["id"],
                "projectId": t["project_id"],
                "assignedMemberId": t["assigned_member_id"],
                "title": t["title"],
                "status": t["status"],
                "priority": t["priority"],
                "dueDate": t["due_date"],
                "reviewed": bool(t["reviewed"]),
                "comments": comments_by_task.get(t["id"], []),
            }
            if t["decline_reason"]:
                task_obj["declineReason"] = t["decline_reason"]
            tasks.append(task_obj)

        purchases = [
            {
                "id": p["id"],
                "projectId": p["project_id"],
                "item": p["item"],
                "amount": p["amount"],
            }
            for p in conn.execute("SELECT id, project_id, item, amount FROM purchases").fetchall()
        ]
        payments = [
            {
                "id": p["id"],
                "purchaseId": p["purchase_id"],
                "name": p["name"],
                "amount": p["amount"],
                "date": p["date"],
            }
            for p in conn.execute("SELECT id, purchase_id, name, amount, date FROM payments").fetchall()
        ]
        messages = [
            {
                "id": m["id"],
                "channelId": m["channel_id"],
                "senderId": m["sender_id"],
                "text": m["text"],
                "time": m["time"],
            }
            for m in conn.execute("SELECT id, channel_id, sender_id, text, time FROM messages").fetchall()
        ]

        return {
            "company": {"name": company_row["name"] if company_row else "EasyPlan Demo Co."},
            "members": members,
            "projects": projects,
            "tasks": tasks,
            "purchases": purchases,
            "payments": payments,
            "messages": messages,
        }


def write_db(data: dict) -> None:
    with get_conn() as conn:
        with conn:
            conn.execute("DELETE FROM task_comments")
            conn.execute("DELETE FROM tasks")
            conn.execute("DELETE FROM payments")
            conn.execute("DELETE FROM purchases")
            conn.execute("DELETE FROM projects")
            conn.execute("DELETE FROM members")
            conn.execute("DELETE FROM messages")
            conn.execute("DELETE FROM company")

            company_name = (data.get("company") or {}).get("name", "EasyPlan Demo Co.")
            conn.execute("INSERT INTO company (id, name) VALUES (1, ?)", (company_name,))

            conn.executemany(
                "INSERT INTO members (id, name, email, password, role) VALUES (?, ?, ?, ?, ?)",
                [
                    (m["id"], m["name"], m["email"], m["password"], m["role"])
                    for m in data.get("members", [])
                ],
            )
            conn.executemany(
                "INSERT INTO projects (id, name, status) VALUES (?, ?, ?)",
                [
                    (p["id"], p["name"], p["status"])
                    for p in data.get("projects", [])
                ],
            )
            conn.executemany(
                """
                INSERT INTO tasks (id, project_id, assigned_member_id, title, status, priority, due_date, reviewed, decline_reason)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        t["id"],
                        t["projectId"],
                        t["assignedMemberId"],
                        t["title"],
                        t["status"],
                        t.get("priority", "Medium"),
                        t.get("dueDate", ""),
                        1 if t.get("reviewed") else 0,
                        t.get("declineReason", ""),
                    )
                    for t in data.get("tasks", [])
                ],
            )

            comment_rows = []
            for t in data.get("tasks", []):
                for c in t.get("comments", []) or []:
                    comment_rows.append(
                        (
                            c["id"],
                            t["id"],
                            c["authorId"],
                            c["text"],
                            c["time"],
                            c.get("type", "comment"),
                        )
                    )
            conn.executemany(
                "INSERT INTO task_comments (id, task_id, author_id, text, time, type) VALUES (?, ?, ?, ?, ?, ?)",
                comment_rows,
            )

            conn.executemany(
                "INSERT INTO purchases (id, project_id, item, amount) VALUES (?, ?, ?, ?)",
                [
                    (p["id"], p["projectId"], p["item"], p["amount"])
                    for p in data.get("purchases", [])
                ],
            )
            conn.executemany(
                "INSERT INTO payments (id, purchase_id, name, amount, date) VALUES (?, ?, ?, ?, ?)",
                [
                    (p["id"], p["purchaseId"], p["name"], p["amount"], p["date"])
                    for p in data.get("payments", [])
                ],
            )
            conn.executemany(
                "INSERT INTO messages (id, channel_id, sender_id, text, time) VALUES (?, ?, ?, ?, ?)",
                [
                    (m["id"], m["channelId"], m["senderId"], m["text"], m["time"])
                    for m in data.get("messages", [])
                ],
            )


class EasyPlanHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path == "/api/health":
            self._send_json(HTTPStatus.OK, {"ok": True})
            return
        if self.path == "/api/db":
            self._send_json(HTTPStatus.OK, read_db())
            return
        super().do_GET()

    def do_PUT(self) -> None:
        if self.path != "/api/db":
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
            return
        length = int(self.headers.get("Content-Length", "0"))
        try:
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            write_db(payload)
        except (ValueError, KeyError, sqlite3.Error) as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return
        self._send_json(HTTPStatus.OK, {"ok": True})


if __name__ == "__main__":
    init_db()
    server = ThreadingHTTPServer((HOST, PORT), EasyPlanHandler)
    print(f"EasyPlan running at http://localhost:{PORT} (SQLite: {DB_PATH})")
    server.serve_forever()
