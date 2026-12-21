from datetime import datetime, time, timedelta
import os
from typing import Optional
from zoneinfo import ZoneInfo

from google.oauth2 import service_account
from googleapiclient.discovery import build

from app.core.database import Developer, Task

GOOGLE_SERVICE_ACCOUNT_FILE = os.getenv("GOOGLE_SERVICE_ACCOUNT_FILE", "")
GOOGLE_CALENDAR_ID = os.getenv("GOOGLE_CALENDAR_ID", "")
APP_TIMEZONE = os.getenv("APP_TIMEZONE", "Asia/Kolkata")
SCOPES = ["https://www.googleapis.com/auth/calendar"]


def create_calendar_event(task: Task, developer: Optional[Developer] = None) -> str:
    """Create a Google Calendar event for an approved task and return the event ID."""
    if not GOOGLE_SERVICE_ACCOUNT_FILE or not GOOGLE_CALENDAR_ID:
        raise RuntimeError("Google Calendar credentials are not configured in .env")
    if not os.path.exists(GOOGLE_SERVICE_ACCOUNT_FILE):
        raise FileNotFoundError(f"Service account file not found: {GOOGLE_SERVICE_ACCOUNT_FILE}")

    credentials = service_account.Credentials.from_service_account_file(
        GOOGLE_SERVICE_ACCOUNT_FILE, scopes=SCOPES
    )
    service = build("calendar", "v3", credentials=credentials, cache_discovery=False)

    tz = ZoneInfo(APP_TIMEZONE)
    target_date = task.due_date or (datetime.now(tz).date() + timedelta(days=1))
    start_dt = datetime.combine(target_date, time(10, 0), tzinfo=tz)
    end_dt = start_dt + timedelta(hours=1)

    event_body: dict = {
        "summary": f"[Echo] {task.title}",
        "description": f"{task.description}\n\nMeeting: {task.meeting_title}\nJira: {task.jira_issue_id or 'Pending'}",
        "start": {"dateTime": start_dt.isoformat(), "timeZone": APP_TIMEZONE},
        "end": {"dateTime": end_dt.isoformat(), "timeZone": APP_TIMEZONE},
        "reminders": {
            "useDefault": False,
            "overrides": [
                {"method": "email", "minutes": 24 * 60},
                {"method": "popup", "minutes": 60},
            ],
        },
    }

    if developer and developer.email:
        event_body["attendees"] = [{"email": developer.email}]

    created = service.events().insert(calendarId=GOOGLE_CALENDAR_ID, body=event_body).execute()
    return created["id"]
