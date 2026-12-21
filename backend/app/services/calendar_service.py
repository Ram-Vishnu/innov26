from datetime import datetime, time, timedelta, timezone
import os
from typing import Optional
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

import httpx
from sqlalchemy.orm import Session

from app.core.database import Developer, OAuthConnection, OAuthState, Task
from app.core.security import decrypt_token, encrypt_token, generate_oauth_state

APP_TIMEZONE = os.getenv("APP_TIMEZONE", "Asia/Kolkata")
GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo"
GOOGLE_CALENDAR_LIST_API = "https://www.googleapis.com/calendar/v3/users/me/calendarList"
GOOGLE_SCOPES = (
    "https://www.googleapis.com/auth/calendar.events "
    "https://www.googleapis.com/auth/calendar.readonly "
    "https://www.googleapis.com/auth/userinfo.email "
    "https://www.googleapis.com/auth/userinfo.profile"
)


def _calendar_events_url(calendar_id: str = "primary") -> str:
    from urllib.parse import quote

    cid = quote((calendar_id or "primary").strip(), safe="")
    return f"https://www.googleapis.com/calendar/v3/calendars/{cid}/events"


def list_google_calendars(db: Session) -> list[dict]:
    """Fetch the authenticated user's available Google Calendars."""
    _, access_token = get_valid_google_token(db)
    resp = httpx.get(
        GOOGLE_CALENDAR_LIST_API,
        headers={"Authorization": f"Bearer {access_token}"},
        timeout=20.0,
    )
    if not resp.is_success:
        raise RuntimeError(f"Google Calendar list error ({resp.status_code}): {resp.text}")

    items = resp.json().get("items", [])
    return [
        {
            "id": cal.get("id"),
            "summary": cal.get("summary") or cal.get("id"),
            "primary": bool(cal.get("primary", False)),
            "access_role": cal.get("accessRole"),
            "time_zone": cal.get("timeZone"),
        }
        for cal in items
        if cal.get("accessRole") in ("owner", "writer")
    ]


def is_google_oauth_configured() -> bool:
    return bool(
        os.getenv("GOOGLE_CLIENT_ID", "").strip()
        and os.getenv("GOOGLE_CLIENT_SECRET", "").strip()
    )


def build_google_auth_url(db: Session) -> str:
    client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    client_secret = os.getenv("GOOGLE_CLIENT_SECRET", "").strip()
    redirect_uri = os.getenv(
        "GOOGLE_REDIRECT_URI", "http://localhost:8000/integrations/calendar/callback"
    ).strip()

    if not client_id or not client_secret:
        raise RuntimeError(
            "Google Calendar OAuth is not configured. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, "
            "and GOOGLE_REDIRECT_URI to backend/.env."
        )

    state = generate_oauth_state()
    db.add(
        OAuthState(
            state=state,
            provider="google_calendar",
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=15),
        )
    )
    db.commit()

    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": GOOGLE_SCOPES,
        "access_type": "offline",
        "prompt": "consent",
        "state": state,
    }
    return f"{GOOGLE_AUTH_URL}?{urlencode(params)}"


def _validate_and_consume_state(db: Session, state: str) -> None:
    record = (
        db.query(OAuthState)
        .filter(OAuthState.state == state, OAuthState.provider == "google_calendar")
        .first()
    )
    if not record:
        raise ValueError("Invalid or already-used OAuth state parameter.")
    expires_at = record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        db.delete(record)
        db.commit()
        raise ValueError("OAuth state expired. Please reconnect Google Calendar.")
    db.delete(record)
    db.commit()


def exchange_google_code(db: Session, code: str, state: str) -> OAuthConnection:
    _validate_and_consume_state(db, state)

    redirect_uri = os.getenv(
        "GOOGLE_REDIRECT_URI", "http://localhost:8000/integrations/calendar/callback"
    ).strip()

    token_resp = httpx.post(
        GOOGLE_TOKEN_URL,
        data={
            "code": code,
            "client_id": os.getenv("GOOGLE_CLIENT_ID", "").strip(),
            "client_secret": os.getenv("GOOGLE_CLIENT_SECRET", "").strip(),
            "redirect_uri": redirect_uri,
            "grant_type": "authorization_code",
        },
        timeout=20.0,
    )
    token_resp.raise_for_status()
    token_data = token_resp.json()

    access_token = token_data["access_token"]
    refresh_token = token_data.get("refresh_token")
    expires_in = int(token_data.get("expires_in", 3600))
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=expires_in - 60)

    account_email = None
    account_name = "Google Account"
    try:
        info_resp = httpx.get(
            GOOGLE_USERINFO_URL,
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=15.0,
        )
        if info_resp.is_success:
            info = info_resp.json()
            account_email = info.get("email")
            account_name = info.get("name") or account_email or account_name
    except Exception:
        pass

    conn = (
        db.query(OAuthConnection)
        .filter(OAuthConnection.provider == "google_calendar")
        .first()
    )
    now = datetime.now(timezone.utc)
    if not conn:
        conn = OAuthConnection(provider="google_calendar", connected_at=now)
        db.add(conn)

    conn.account_email = account_email
    conn.account_name = account_name
    conn.encrypted_access_token = encrypt_token(access_token)
    if refresh_token:
        conn.encrypted_refresh_token = encrypt_token(refresh_token)
    conn.token_expires_at = expires_at
    conn.scopes = token_data.get("scope", GOOGLE_SCOPES)
    conn.updated_at = now
    db.commit()
    db.refresh(conn)
    return conn


def get_valid_google_token(db: Session) -> tuple[OAuthConnection, str]:
    conn = (
        db.query(OAuthConnection)
        .filter(OAuthConnection.provider == "google_calendar")
        .first()
    )
    if not conn or not conn.encrypted_access_token:
        raise RuntimeError(
            "Google Calendar is not connected. Please authorize Google Calendar from the Integrations page."
        )

    access_token = decrypt_token(conn.encrypted_access_token)
    expires_at = conn.token_expires_at
    if expires_at and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    needs_refresh = (
        not access_token
        or not expires_at
        or expires_at <= datetime.now(timezone.utc)
    )
    if not needs_refresh:
        return conn, access_token

    refresh_token = decrypt_token(conn.encrypted_refresh_token)
    if not refresh_token:
        raise RuntimeError(
            "Google Calendar access token expired and no refresh token is stored. Please reconnect."
        )

    resp = httpx.post(
        GOOGLE_TOKEN_URL,
        data={
            "client_id": os.getenv("GOOGLE_CLIENT_ID", "").strip(),
            "client_secret": os.getenv("GOOGLE_CLIENT_SECRET", "").strip(),
            "refresh_token": refresh_token,
            "grant_type": "refresh_token",
        },
        timeout=20.0,
    )
    resp.raise_for_status()
    data = resp.json()

    new_access = data["access_token"]
    expires_in = int(data.get("expires_in", 3600))
    conn.encrypted_access_token = encrypt_token(new_access)
    conn.token_expires_at = datetime.now(timezone.utc) + timedelta(seconds=expires_in - 60)
    conn.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(conn)
    return conn, new_access


def schedule_calendar_event_oauth(
    db: Session,
    task: Task,
    start_at: Optional[datetime] = None,
    end_at: Optional[datetime] = None,
    tz_name: Optional[str] = None,
    developer: Optional[Developer] = None,
) -> dict:
    """Create a Google Calendar event for a task. Prevents duplicate events per task."""
    if task.calendar_event_id:
        return {
            "event_id": task.calendar_event_id,
            "html_link": task.calendar_event_link,
            "start_at": task.calendar_start_at.isoformat() if task.calendar_start_at else None,
            "end_at": task.calendar_end_at.isoformat() if task.calendar_end_at else None,
            "duplicate_prevented": True,
        }

    conn, access_token = get_valid_google_token(db)
    target_calendar_id = (conn.selected_project_key or "primary").strip()
    active_tz_name = tz_name or os.getenv("APP_TIMEZONE", APP_TIMEZONE)
    tz = ZoneInfo(active_tz_name)

    if start_at is None:
        target_date = task.due_date or (datetime.now(tz).date() + timedelta(days=1))
        start_at = datetime.combine(target_date, time(10, 0), tzinfo=tz)
    elif start_at.tzinfo is None:
        start_at = start_at.replace(tzinfo=tz)

    if end_at is None:
        end_at = start_at + timedelta(hours=1)
    elif end_at.tzinfo is None:
        end_at = end_at.replace(tzinfo=tz)

    if end_at <= start_at:
        raise RuntimeError("Event end time must be after start time.")

    description_lines = [
        task.description or "",
        "",
        f"Meeting: {task.meeting_title}",
    ]
    if task.jira_issue_id:
        description_lines.append(f"Jira: {task.jira_issue_id} {task.jira_issue_url or ''}".strip())
    if task.evidence:
        description_lines.append(f'Evidence: "{task.evidence}"')

    event_body: dict = {
        "summary": f"[Echo] {task.title}",
        "description": "\n".join(description_lines).strip(),
        "start": {"dateTime": start_at.isoformat(), "timeZone": active_tz_name},
        "end": {"dateTime": end_at.isoformat(), "timeZone": active_tz_name},
        "reminders": {
            "useDefault": False,
            "overrides": [
                {"method": "email", "minutes": 24 * 60},
                {"method": "popup", "minutes": 60},
            ],
        },
    }

    if developer and developer.email and "@example.com" not in developer.email:
        event_body["attendees"] = [{"email": developer.email}]

    resp = httpx.post(
        _calendar_events_url(target_calendar_id),
        headers={
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        },
        json=event_body,
        timeout=20.0,
    )
    if not resp.is_success:
        raise RuntimeError(f"Google Calendar API error ({resp.status_code}): {resp.text}")

    created = resp.json()
    return {
        "event_id": created["id"],
        "html_link": created.get("htmlLink"),
        "start_at": start_at,
        "end_at": end_at,
        "duplicate_prevented": False,
    }


def reschedule_calendar_event_oauth(
    db: Session,
    task: Task,
    start_at: datetime,
    end_at: datetime,
    tz_name: Optional[str] = None,
) -> dict:
    if not task.calendar_event_id:
        raise RuntimeError("This task does not have a scheduled Google Calendar event yet.")

    conn, access_token = get_valid_google_token(db)
    target_calendar_id = (conn.selected_project_key or "primary").strip()
    active_tz_name = tz_name or os.getenv("APP_TIMEZONE", APP_TIMEZONE)
    tz = ZoneInfo(active_tz_name)

    if start_at.tzinfo is None:
        start_at = start_at.replace(tzinfo=tz)
    if end_at.tzinfo is None:
        end_at = end_at.replace(tzinfo=tz)
    if end_at <= start_at:
        raise RuntimeError("Event end time must be after start time.")

    resp = httpx.patch(
        f"{_calendar_events_url(target_calendar_id)}/{task.calendar_event_id}",
        headers={
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        },
        json={
            "start": {"dateTime": start_at.isoformat(), "timeZone": active_tz_name},
            "end": {"dateTime": end_at.isoformat(), "timeZone": active_tz_name},
        },
        timeout=20.0,
    )
    if not resp.is_success:
        raise RuntimeError(f"Google Calendar reschedule error ({resp.status_code}): {resp.text}")

    updated = resp.json()
    return {
        "event_id": updated["id"],
        "html_link": updated.get("htmlLink") or task.calendar_event_link,
        "start_at": start_at,
        "end_at": end_at,
    }


def cancel_calendar_event_oauth(db: Session, task: Task) -> None:
    if not task.calendar_event_id:
        raise RuntimeError("This task does not have a scheduled Google Calendar event.")

    conn, access_token = get_valid_google_token(db)
    target_calendar_id = (conn.selected_project_key or "primary").strip()
    resp = httpx.delete(
        f"{_calendar_events_url(target_calendar_id)}/{task.calendar_event_id}",
        headers={"Authorization": f"Bearer {access_token}"},
        timeout=20.0,
    )
    # 204 No Content or 410 Gone (already deleted) both mean the event is no longer active
    if resp.status_code not in (200, 204, 410, 404):
        raise RuntimeError(f"Google Calendar cancel error ({resp.status_code}): {resp.text}")


def disconnect_google(db: Session) -> None:
    conn = (
        db.query(OAuthConnection)
        .filter(OAuthConnection.provider == "google_calendar")
        .first()
    )
    if conn:
        db.delete(conn)
        db.commit()
