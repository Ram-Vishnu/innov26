import os
from typing import Optional

import httpx

from app.core.database import Developer, Task

JIRA_BASE_URL = os.getenv("JIRA_BASE_URL", "").rstrip("/")
JIRA_EMAIL = os.getenv("JIRA_EMAIL", "")
JIRA_API_TOKEN = os.getenv("JIRA_API_TOKEN", "")
JIRA_PROJECT_KEY = os.getenv("JIRA_PROJECT_KEY", "")

PRIORITY_MAP = {
    "low": "Low",
    "medium": "Medium",
    "high": "High",
}


def create_jira_issue(task: Task, developer: Optional[Developer] = None) -> str:
    """Create a Jira issue via Jira REST API v3 and return its issue key."""
    if not all([JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN, JIRA_PROJECT_KEY]):
        raise RuntimeError("Jira credentials are not fully configured in .env")

    fields: dict = {
        "project": {"key": JIRA_PROJECT_KEY},
        "summary": task.title[:255],
        "description": {
            "type": "doc",
            "version": 1,
            "content": [
                {
                    "type": "paragraph",
                    "content": [
                        {
                            "type": "text",
                            "text": f"{task.description}\n\nMeeting: {task.meeting_title}\nEvidence: \"{task.evidence}\"",
                        }
                    ],
                }
            ],
        },
        "issuetype": {"name": "Task"},
        "priority": {"name": PRIORITY_MAP.get(task.priority, "Medium")},
    }

    if task.due_date:
        fields["duedate"] = task.due_date.isoformat()

    if developer and developer.jira_account_id:
        fields["assignee"] = {"accountId": developer.jira_account_id}

    response = httpx.post(
        f"{JIRA_BASE_URL}/rest/api/3/issue",
        auth=(JIRA_EMAIL, JIRA_API_TOKEN),
        headers={"Accept": "application/json", "Content-Type": "application/json"},
        json={"fields": fields},
        timeout=15.0,
    )
    response.raise_for_status()
    data = response.json()
    return data["key"]
