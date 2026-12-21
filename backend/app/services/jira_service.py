from datetime import datetime, timedelta, timezone
import os
from typing import Optional
from urllib.parse import urlencode

import httpx
from sqlalchemy.orm import Session

from app.core.database import Developer, OAuthConnection, OAuthState, Task
from app.core.security import decrypt_token, encrypt_token, generate_oauth_state

JIRA_CLIENT_ID = os.getenv("JIRA_CLIENT_ID", "").strip()
JIRA_CLIENT_SECRET = os.getenv("JIRA_CLIENT_SECRET", "").strip()
JIRA_REDIRECT_URI = os.getenv(
    "JIRA_REDIRECT_URI", "http://localhost:8000/integrations/jira/callback"
).strip()
JIRA_SCOPES = "read:jira-user read:jira-work write:jira-work offline_access"

ATLASSIAN_AUTH_URL = "https://auth.atlassian.com/authorize"
ATLASSIAN_TOKEN_URL = "https://auth.atlassian.com/oauth/token"
ATLASSIAN_RESOURCES_URL = "https://api.atlassian.com/oauth/token/accessible-resources"

PRIORITY_MAP = {
    "low": "Low",
    "medium": "Medium",
    "high": "High",
}


def is_jira_oauth_configured() -> bool:
    return bool(
        os.getenv("JIRA_CLIENT_ID", "").strip()
        and os.getenv("JIRA_CLIENT_SECRET", "").strip()
        and os.getenv("JIRA_REDIRECT_URI", "http://localhost:8000/integrations/jira/callback").strip()
    )


def build_jira_auth_url(db: Session) -> str:
    client_id = os.getenv("JIRA_CLIENT_ID", "").strip()
    redirect_uri = os.getenv(
        "JIRA_REDIRECT_URI", "http://localhost:8000/integrations/jira/callback"
    ).strip()
    if not client_id or not os.getenv("JIRA_CLIENT_SECRET", "").strip():
        raise RuntimeError(
            "Jira OAuth is not configured. Add JIRA_CLIENT_ID, JIRA_CLIENT_SECRET, and "
            "JIRA_REDIRECT_URI to backend/.env."
        )

    state = generate_oauth_state()
    db.add(
        OAuthState(
            state=state,
            provider="jira",
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=15),
        )
    )
    db.commit()

    params = {
        "audience": "api.atlassian.com",
        "client_id": client_id,
        "scope": JIRA_SCOPES,
        "redirect_uri": redirect_uri,
        "state": state,
        "response_type": "code",
        "prompt": "consent",
    }
    return f"{ATLASSIAN_AUTH_URL}?{urlencode(params)}"


def _validate_and_consume_state(db: Session, state: str, provider: str) -> None:
    record = (
        db.query(OAuthState)
        .filter(OAuthState.state == state, OAuthState.provider == provider)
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
        raise ValueError("OAuth state expired. Please reconnect again.")
    db.delete(record)
    db.commit()


def exchange_jira_code(db: Session, code: str, state: str) -> OAuthConnection:
    _validate_and_consume_state(db, state, "jira")

    client_id = os.getenv("JIRA_CLIENT_ID", "").strip()
    client_secret = os.getenv("JIRA_CLIENT_SECRET", "").strip()
    redirect_uri = os.getenv(
        "JIRA_REDIRECT_URI", "http://localhost:8000/integrations/jira/callback"
    ).strip()

    token_resp = httpx.post(
        ATLASSIAN_TOKEN_URL,
        json={
            "grant_type": "authorization_code",
            "client_id": client_id,
            "client_secret": client_secret,
            "code": code,
            "redirect_uri": redirect_uri,
        },
        timeout=20.0,
    )
    token_resp.raise_for_status()
    token_data = token_resp.json()

    access_token = token_data["access_token"]
    refresh_token = token_data.get("refresh_token")
    expires_in = int(token_data.get("expires_in", 3600))
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=expires_in - 60)

    # Fetch accessible Jira Cloud site
    res_resp = httpx.get(
        ATLASSIAN_RESOURCES_URL,
        headers={"Authorization": f"Bearer {access_token}", "Accept": "application/json"},
        timeout=20.0,
    )
    res_resp.raise_for_status()
    resources = res_resp.json()
    if not resources:
        raise RuntimeError(
            "No accessible Jira Cloud sites found for this Atlassian account."
        )

    site = resources[0]
    cloud_id = site["id"]
    site_url = site.get("url", "").rstrip("/")
    site_name = site.get("name", site_url)

    # Fetch current Jira user profile
    account_name = site_name
    account_email = None
    try:
        me_resp = httpx.get(
            f"https://api.atlassian.com/ex/jira/{cloud_id}/rest/api/3/myself",
            headers={"Authorization": f"Bearer {access_token}", "Accept": "application/json"},
            timeout=15.0,
        )
        if me_resp.is_success:
            me = me_resp.json()
            account_name = me.get("displayName") or account_name
            account_email = me.get("emailAddress")
    except Exception:
        pass

    conn = db.query(OAuthConnection).filter(OAuthConnection.provider == "jira").first()
    now = datetime.now(timezone.utc)
    if not conn:
        conn = OAuthConnection(provider="jira", connected_at=now)
        db.add(conn)

    conn.cloud_id = cloud_id
    conn.site_url = site_url
    conn.account_name = account_name
    conn.account_email = account_email
    conn.encrypted_access_token = encrypt_token(access_token)
    if refresh_token:
        conn.encrypted_refresh_token = encrypt_token(refresh_token)
    conn.token_expires_at = expires_at
    conn.scopes = token_data.get("scope", JIRA_SCOPES)
    conn.updated_at = now
    db.commit()
    db.refresh(conn)
    return conn


def get_valid_jira_token(db: Session) -> tuple[OAuthConnection, str]:
    conn = db.query(OAuthConnection).filter(OAuthConnection.provider == "jira").first()
    if not conn or not conn.encrypted_access_token or not conn.cloud_id:
        raise RuntimeError("Jira is not connected. Please authorize Jira from the Integrations page.")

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
        raise RuntimeError("Jira access token expired and no refresh token is stored. Please reconnect Jira.")

    resp = httpx.post(
        ATLASSIAN_TOKEN_URL,
        json={
            "grant_type": "refresh_token",
            "client_id": os.getenv("JIRA_CLIENT_ID", "").strip(),
            "client_secret": os.getenv("JIRA_CLIENT_SECRET", "").strip(),
            "refresh_token": refresh_token,
        },
        timeout=20.0,
    )
    resp.raise_for_status()
    data = resp.json()

    new_access = data["access_token"]
    new_refresh = data.get("refresh_token")
    expires_in = int(data.get("expires_in", 3600))

    conn.encrypted_access_token = encrypt_token(new_access)
    if new_refresh:
        conn.encrypted_refresh_token = encrypt_token(new_refresh)
    conn.token_expires_at = datetime.now(timezone.utc) + timedelta(seconds=expires_in - 60)
    conn.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(conn)
    return conn, new_access


def list_jira_projects(db: Session) -> list[dict]:
    conn, access_token = get_valid_jira_token(db)
    resp = httpx.get(
        f"https://api.atlassian.com/ex/jira/{conn.cloud_id}/rest/api/3/project/search",
        headers={"Authorization": f"Bearer {access_token}", "Accept": "application/json"},
        params={"maxResults": 100},
        timeout=20.0,
    )
    resp.raise_for_status()
    values = resp.json().get("values", [])
    return [
        {
            "id": p.get("id"),
            "key": p.get("key"),
            "name": p.get("name"),
            "project_type": p.get("projectTypeKey"),
        }
        for p in values
    ]


def create_jira_issue_oauth(
    db: Session,
    task: Task,
    developer: Optional[Developer] = None,
    project_key_override: Optional[str] = None,
) -> dict:
    """Create a Jira issue via Atlassian OAuth 2.0 (3LO). Prevents duplicate issue creation."""
    if task.jira_issue_id:
        return {
            "key": task.jira_issue_id,
            "url": task.jira_issue_url,
            "project_key": task.jira_project_key,
            "duplicate_prevented": True,
        }

    conn, access_token = get_valid_jira_token(db)
    project_key = (project_key_override or conn.selected_project_key or "").strip()
    if not project_key:
        raise RuntimeError(
            "No Jira project selected. Choose a Jira project on the Integrations page first."
        )

    evidence_text = f'\nEvidence: "{task.evidence}"' if task.evidence else ""
    fields: dict = {
        "project": {"key": project_key},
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
                            "text": f"{task.description}\n\nMeeting: {task.meeting_title}{evidence_text}",
                        }
                    ],
                }
            ],
        },
        "issuetype": {"name": "Task"},
        "priority": {"name": PRIORITY_MAP.get((task.priority or "medium").lower(), "Medium")},
    }

    if task.due_date:
        fields["duedate"] = task.due_date.isoformat()

    if developer and developer.jira_account_id:
        fields["assignee"] = {"accountId": developer.jira_account_id}

    resp = httpx.post(
        f"https://api.atlassian.com/ex/jira/{conn.cloud_id}/rest/api/3/issue",
        headers={
            "Authorization": f"Bearer {access_token}",
            "Accept": "application/json",
            "Content-Type": "application/json",
        },
        json={"fields": fields},
        timeout=20.0,
    )
    if not resp.is_success:
        raise RuntimeError(f"Jira API error ({resp.status_code}): {resp.text}")

    data = resp.json()
    issue_key = data["key"]
    issue_url = f"{conn.site_url}/browse/{issue_key}" if conn.site_url else None
    return {
        "key": issue_key,
        "url": issue_url,
        "project_key": project_key,
        "duplicate_prevented": False,
    }


def disconnect_jira(db: Session) -> None:
    conn = db.query(OAuthConnection).filter(OAuthConnection.provider == "jira").first()
    if conn:
        db.delete(conn)
        db.commit()
