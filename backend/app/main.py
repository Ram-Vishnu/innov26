import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / ".env"
load_dotenv(dotenv_path=ENV_PATH, override=True)

from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
import re
import secrets
from typing import Optional
from uuid import uuid4
from zoneinfo import ZoneInfo

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
import jwt
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import (
    Developer,
    IntegrationLog,
    Meeting,
    OAuthConnection,
    Task,
    User,
    get_db,
    init_db,
)
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.services.ai_extractor import (
    GEMINI_API_KEY,
    analyze_media_with_gemini,
    analyze_meeting_with_gemini,
    parse_transcript_segments,
)
from app.services.approval_service import approve_task, reject_task
from app.services.calendar_service import (
    build_google_auth_url,
    cancel_calendar_event_oauth,
    disconnect_google,
    exchange_google_code,
    is_google_oauth_configured,
    list_google_calendars,
    reschedule_calendar_event_oauth,
    schedule_calendar_event_oauth,
)
from app.services.developer_service import assign_developer, list_developers_context
from app.services.jira_service import (
    build_jira_auth_url,
    create_jira_issue_oauth,
    disconnect_jira,
    exchange_jira_code,
    is_jira_oauth_configured,
    list_jira_projects,
)
from app.services.sync_service import sync_task

LOCAL_TZ = ZoneInfo(os.getenv("APP_TIMEZONE", "Asia/Kolkata"))
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")


def _normalize_dedupe_key(scope: str, title: str) -> str:
    cleaned = " ".join(title.strip().lower().split())
    return f"{scope}:{cleaned}"[:250]


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="Echo API",
    description="AI-Powered Meeting Intelligence & Action Management Agent (Gemini + SQLAlchemy + Jira & Google Calendar OAuth)",
    version="3.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL, "http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------


class UserRegisterRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)


class UserLoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)


class GoogleAuthRequest(BaseModel):
    credential: str = Field(..., min_length=10)


class UserResponse(BaseModel):
    id: int
    name: str
    email: str
    role: Optional[str] = "user"
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class MeetingProcessRequest(BaseModel):
    meeting_title: str = Field(..., min_length=1)
    transcript: str = Field(..., min_length=1)
    duration: Optional[str] = None
    video_filename: Optional[str] = None


class TaskCreateRequest(BaseModel):
    meeting_id: Optional[int] = None
    meeting_title: Optional[str] = "Manual Task"
    title: str = Field(..., min_length=1)
    description: str = ""
    assignee: Optional[str] = None
    priority: str = "medium"
    due_date: Optional[date] = None
    status: str = "pending_approval"
    evidence: str = ""


class TaskUpdateRequest(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    assignee: Optional[str] = None
    priority: Optional[str] = None
    due_date: Optional[date] = None
    status: Optional[str] = None


class JiraProjectSelectRequest(BaseModel):
    project_key: str = Field(..., min_length=1)
    project_name: Optional[str] = None


class CalendarScheduleRequest(BaseModel):
    start_at: datetime
    end_at: datetime
    timezone: Optional[str] = None


class TaskResponse(BaseModel):
    id: str
    meeting_id: Optional[int]
    meeting_title: str
    title: str
    description: str
    assignee: Optional[str]
    developer_id: Optional[int]
    priority: str
    due_date: Optional[date]
    evidence: str
    confidence: float
    status: str
    jira_issue_id: Optional[str]
    jira_issue_url: Optional[str]
    jira_project_key: Optional[str]
    jira_sync_status: str
    calendar_event_id: Optional[str]
    calendar_event_link: Optional[str]
    calendar_start_at: Optional[datetime]
    calendar_end_at: Optional[datetime]
    calendar_sync_status: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class MeetingSummaryResponse(BaseModel):
    id: int
    title: str
    duration: Optional[str]
    summary: Optional[str]
    key_discussions: list[str]
    decisions: list[str]
    video_filename: Optional[str]
    task_count: int
    pending_count: int
    created_at: datetime


class MeetingDetailResponse(BaseModel):
    id: int
    title: str
    transcript: str
    duration: Optional[str]
    summary: Optional[str]
    key_discussions: list[str]
    decisions: list[str]
    transcript_segments: list[dict]
    video_filename: Optional[str]
    tasks: list[TaskResponse]
    created_at: datetime


# ---------------------------------------------------------------------------
# Health & Core Routes
# ---------------------------------------------------------------------------


@app.get("/")
def home():
    return {"message": "Echo Backend Running", "version": "3.0.0"}


@app.get("/health")
def health():
    return {
        "status": "ok",
        "gemini_configured": bool(GEMINI_API_KEY),
        "jira_oauth_configured": is_jira_oauth_configured(),
        "google_oauth_configured": is_google_oauth_configured(),
    }


@app.get("/developers")
def list_developers(db: Session = Depends(get_db)):
    return list_developers_context(db)


def _parse_duration_minutes(duration: Optional[str]) -> int:
    """Parse durations like '45 min', '1h 20m', '1 hr', '01:15:00' into integer minutes."""
    if not duration:
        return 0
    text = str(duration).strip().lower()
    colon_parts = text.split(":")
    if all(p.isdigit() for p in colon_parts) and len(colon_parts) in (2, 3):
        if len(colon_parts) == 3:
            return int(colon_parts[0]) * 60 + int(colon_parts[1])
        return int(colon_parts[0])

    total = 0
    hr_match = re.search(r"(\d+)\s*(h|hr|hrs|hour|hours)\b", text)
    min_match = re.search(r"(\d+)\s*(m|min|mins|minute|minutes)\b", text)
    if hr_match:
        total += int(hr_match.group(1)) * 60
    if min_match:
        total += int(min_match.group(1))
    if total == 0:
        num_match = re.search(r"\d+", text)
        if num_match:
            total = int(num_match.group(0))
    return total


def _to_local_dt(dt: Optional[datetime]) -> Optional[datetime]:
    if not dt:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(LOCAL_TZ)


@app.get("/dashboard/summary")
def get_dashboard_summary(db: Session = Depends(get_db)):
    """Real-time meeting intelligence command center metrics computed in APP_TIMEZONE."""
    now_local = datetime.now(LOCAL_TZ)
    today = now_local.date()
    week_start = today - timedelta(days=today.weekday())  # Monday
    week_end = week_start + timedelta(days=6)
    prev_week_start = week_start - timedelta(days=7)
    prev_week_end = week_start - timedelta(days=1)
    next_48h = now_local + timedelta(hours=48)

    all_meetings = (
        db.query(Meeting)
        .filter(Meeting.title != "Manual Tasks")
        .order_by(Meeting.created_at.desc())
        .all()
    )
    all_tasks = db.query(Task).order_by(Task.created_at.desc()).all()

    tasks_by_meeting: dict[int, list[Task]] = {}
    for t in all_tasks:
        if t.meeting_id is not None:
            tasks_by_meeting.setdefault(t.meeting_id, []).append(t)

    meetings_this_week = 0
    meetings_last_week = 0
    team_meetings = 0
    weekly_minutes = 0

    days_labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    daily_activity = [
        {"day": lbl, "date": (week_start + timedelta(days=i)).isoformat(), "meetings": 0, "minutes": 0}
        for i, lbl in enumerate(days_labels)
    ]

    recent_meetings_payload: list[dict] = []
    for m in all_meetings:
        local_created = _to_local_dt(m.created_at)
        m_date = local_created.date() if local_created else today
        mins = _parse_duration_minutes(m.duration)

        segs = m.transcript_segments or []
        speakers = sorted(
            {
                str(s.get("speaker")).strip()
                for s in segs
                if isinstance(s, dict) and s.get("speaker")
            }
        )
        m_tasks = tasks_by_meeting.get(m.id, [])
        if len(speakers) > 1 or len({t.assignee for t in m_tasks if t.assignee}) > 1:
            team_meetings += 1

        if week_start <= m_date <= week_end:
            meetings_this_week += 1
            weekly_minutes += mins
            idx = (m_date - week_start).days
            daily_activity[idx]["meetings"] += 1
            daily_activity[idx]["minutes"] += mins
        elif prev_week_start <= m_date <= prev_week_end:
            meetings_last_week += 1

        if len(recent_meetings_payload) < 5:
            recent_meetings_payload.append(
                {
                    "id": m.id,
                    "title": m.title,
                    "date": m.created_at.isoformat() if m.created_at else None,
                    "duration": m.duration or "Not specified",
                    "participants": speakers,
                    "has_summary": bool(m.summary and m.summary.strip()),
                    "summary": m.summary or "",
                    "action_items_count": len(m_tasks),
                }
            )

    # Task KPIs & Deadline Tracking
    total_tasks = len(all_tasks)
    completed_tasks = sum(1 for t in all_tasks if t.status == "completed")
    completion_rate = round((completed_tasks / total_tasks) * 100) if total_tasks > 0 else 0

    overdue_tasks = [
        t for t in all_tasks if t.due_date and t.due_date < today and t.status != "completed"
    ]
    due_today_tasks = [
        t for t in all_tasks if t.due_date and t.due_date == today and t.status != "completed"
    ]
    due_this_week_tasks = [
        t
        for t in all_tasks
        if t.due_date and today < t.due_date <= (today + timedelta(days=7)) and t.status != "completed"
    ]

    # Upcoming Meetings (Next 48h): from scheduled Calendar events on tasks + optional live Google Calendar read
    upcoming_meetings: list[dict] = []
    for t in all_tasks:
        if t.calendar_start_at:
            local_start = _to_local_dt(t.calendar_start_at)
            if local_start and now_local <= local_start <= next_48h:
                upcoming_meetings.append(
                    {
                        "id": f"task-{t.id}",
                        "title": t.title,
                        "start_at": local_start.isoformat(),
                        "end_at": _to_local_dt(t.calendar_end_at).isoformat()
                        if t.calendar_end_at
                        else None,
                        "participants": [t.assignee] if t.assignee else [],
                        "type": "Scheduled Task",
                        "status": "Starting Soon"
                        if (local_start - now_local).total_seconds() <= 3600
                        else "Upcoming",
                        "join_url": t.calendar_event_link,
                    }
                )
    upcoming_meetings.sort(key=lambda item: item["start_at"])

    # Prioritized upcoming action items
    priority_rank = {"high": 0, "medium": 1, "low": 2}
    active_tasks = [t for t in all_tasks if t.status not in ("completed", "rejected")]
    active_tasks.sort(
        key=lambda t: (
            0 if (t.due_date and t.due_date < today) else 1 if (t.due_date == today) else 2,
            priority_rank.get((t.priority or "medium").lower(), 1),
            t.due_date or date(2099, 12, 31),
        )
    )

    upcoming_action_items = [
        {
            "id": t.id,
            "meeting_id": t.meeting_id,
            "meeting_title": t.meeting_title,
            "project": t.jira_project_key or t.meeting_title,
            "title": t.title,
            "assignee": t.assignee or "Unassigned",
            "due_date": t.due_date.isoformat() if t.due_date else None,
            "priority": t.priority,
            "status": t.status,
            "is_overdue": bool(t.due_date and t.due_date < today),
            "is_due_today": bool(t.due_date and t.due_date == today),
        }
        for t in active_tasks[:6]
    ]

    return {
        "timezone": str(LOCAL_TZ),
        "generated_at": now_local.isoformat(),
        "kpis": {
            "meetings_this_week": meetings_this_week,
            "meetings_last_week": meetings_last_week,
            "meetings_delta": meetings_this_week - meetings_last_week,
            "completed_tasks": completed_tasks,
            "total_tasks": total_tasks,
            "completion_rate": completion_rate,
            "team_meetings": team_meetings,
            "weekly_meeting_minutes": weekly_minutes,
        },
        "upcoming_meetings": upcoming_meetings[:5],
        "upcoming_action_items": upcoming_action_items,
        "deadlines": {
            "overdue_count": len(overdue_tasks),
            "due_today_count": len(due_today_tasks),
            "due_this_week_count": len(due_this_week_tasks),
        },
        "weekly_activity": daily_activity,
        "recent_meetings": recent_meetings_payload,
    }


# ---------------------------------------------------------------------------
# Authentication Routes (PostgreSQL users table + bcrypt + JWT)
# ---------------------------------------------------------------------------


def _normalize_email(email: str) -> str:
    cleaned = email.strip().lower()
    if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    return cleaned


def get_current_user(
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Authentication token missing.")
    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = decode_access_token(token)
        user_id = int(payload["sub"])
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError, KeyError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid or expired authentication token.")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="User account no longer exists.")
    return user


@app.post("/auth/register", response_model=AuthResponse, status_code=201)
@app.post("/api/auth/register", response_model=AuthResponse, status_code=201)
def register_user(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Full name is required.")
    email = _normalize_email(payload.email)

    existing = db.query(User).filter(User.email.ilike(email)).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists. Please log in.",
        )

    user = User(
        name=name,
        email=email,
        password_hash=hash_password(payload.password),
        role="user",
        created_at=datetime.now(timezone.utc).replace(tzinfo=None),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(
        user_id=user.id,
        email=user.email,
        name=user.name,
        role=user.role or "user",
    )
    return AuthResponse(access_token=token, user=UserResponse.model_validate(user))


@app.post("/auth/login", response_model=AuthResponse)
@app.post("/api/auth/login", response_model=AuthResponse)
def login_user(payload: UserLoginRequest, db: Session = Depends(get_db)):
    email = _normalize_email(payload.email)
    user = db.query(User).filter(User.email.ilike(email)).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = create_access_token(
        user_id=user.id,
        email=user.email,
        name=user.name,
        role=user.role or "user",
    )
    return AuthResponse(access_token=token, user=UserResponse.model_validate(user))


@app.get("/auth/me", response_model=UserResponse)
@app.get("/api/auth/me", response_model=UserResponse)
def read_current_user(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)


@app.get("/auth/google/config")
@app.get("/api/auth/google/config")
def get_google_auth_config():
    client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    return {"client_id": client_id, "enabled": bool(client_id)}


@app.post("/auth/google", response_model=AuthResponse)
@app.post("/api/auth/google", response_model=AuthResponse)
def google_sign_in(payload: GoogleAuthRequest, db: Session = Depends(get_db)):
    google_client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    if not google_client_id:
        raise HTTPException(
            status_code=503,
            detail="Google Sign-In is not configured on the server (missing GOOGLE_CLIENT_ID).",
        )

    try:
        id_info = google_id_token.verify_oauth2_token(
            payload.credential,
            google_requests.Request(),
            google_client_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired Google ID token.") from exc

    if id_info.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
        raise HTTPException(status_code=401, detail="Invalid Google token issuer.")

    if not id_info.get("email_verified"):
        raise HTTPException(status_code=401, detail="Google account email is not verified.")

    email = _normalize_email(id_info.get("email", ""))
    if not email:
        raise HTTPException(status_code=401, detail="Google token did not include an email address.")

    display_name = (id_info.get("name") or email.split("@")[0]).strip()[:100]

    user = db.query(User).filter(User.email.ilike(email)).first()
    if not user:
        user = User(
            name=display_name or "ECHO Member",
            email=email,
            password_hash=hash_password(secrets.token_urlsafe(32)),
            role="user",
            created_at=datetime.now(timezone.utc).replace(tzinfo=None),
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    token = create_access_token(
        user_id=user.id,
        email=user.email,
        name=user.name,
        role=user.role or "user",
    )
    return AuthResponse(access_token=token, user=UserResponse.model_validate(user))


# ---------------------------------------------------------------------------
# Meeting Routes
# ---------------------------------------------------------------------------


@app.post("/meetings/process", response_model=list[TaskResponse])
def process_meeting(payload: MeetingProcessRequest, db: Session = Depends(get_db)):
    """Analyze transcript with Gemini, store meeting summary/decisions/segments, and persist deduplicated tasks."""
    now = datetime.now(timezone.utc)
    segments = parse_transcript_segments(payload.transcript)

    developers = list_developers_context(db)
    analysis = analyze_meeting_with_gemini(
        payload.meeting_title,
        payload.transcript,
        developers,
    )

    final_segments = (
        [seg.model_dump() for seg in analysis.transcript_segments]
        if analysis.transcript_segments
        else segments
    )

    meeting = Meeting(
        title=payload.meeting_title.strip(),
        transcript=payload.transcript,
        duration=payload.duration,
        summary=analysis.summary,
        key_discussions=analysis.key_discussions,
        decisions=analysis.decisions,
        transcript_segments=final_segments,
        video_filename=payload.video_filename,
        created_at=now,
        updated_at=now,
    )
    db.add(meeting)
    db.commit()
    db.refresh(meeting)

    created_tasks: list[Task] = []
    seen_keys: set[str] = set()

    for item in analysis.tasks:
        dedupe_key = _normalize_dedupe_key(str(meeting.id), item.title)
        if dedupe_key in seen_keys:
            continue
        seen_keys.add(dedupe_key)

        existing = db.query(Task).filter(Task.dedupe_key == dedupe_key).first()
        if existing:
            continue

        matched_dev = assign_developer(db, item.assignee, f"{item.title} {item.description}")
        task = Task(
            id=uuid4().hex[:8],
            meeting_id=meeting.id,
            meeting_title=meeting.title,
            title=item.title.strip(),
            description=item.description.strip(),
            assignee=matched_dev.name if matched_dev else None,
            developer_id=matched_dev.id if matched_dev else None,
            priority=(item.priority or "medium").lower(),
            due_date=item.due_date,
            evidence=item.evidence.strip(),
            confidence=item.confidence,
            status="pending_approval",
            dedupe_key=dedupe_key,
            created_at=now,
            updated_at=now,
        )
        db.add(task)
        created_tasks.append(task)

    db.commit()
    for task in created_tasks:
        db.refresh(task)
    return created_tasks


@app.post("/meetings/upload")
async def upload_and_analyze_meeting(
    file: UploadFile = File(...),
    meeting_title: Optional[str] = Form(default=None),
    db: Session = Depends(get_db),
):
    """Upload MP4/MOV/MP3/WAV meeting recording, transcribe & analyze via Gemini, and persist meeting + tasks."""
    import asyncio
    import tempfile

    allowed_exts = {".mp4", ".mov", ".mp3", ".wav", ".m4a", ".webm"}
    filename = file.filename or "recording.mp4"
    ext = Path(filename).suffix.lower()
    if ext not in allowed_exts:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed formats: MP4, MOV, MP3, WAV.",
        )

    title = (meeting_title or Path(filename).stem.replace("_", " ").replace("-", " ")).strip()
    if not title:
        title = "Uploaded Meeting"

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            tmp_path = tmp.name
            while chunk := await file.read(1024 * 1024):
                tmp.write(chunk)

        developers = list_developers_context(db)
        analysis = await asyncio.to_thread(
            analyze_media_with_gemini,
            meeting_title=title,
            file_path=tmp_path,
            developers=developers,
            mime_type=file.content_type,
        )

        now = datetime.now(timezone.utc)
        segments = (
            [seg.model_dump() for seg in analysis.transcript_segments]
            if analysis.transcript_segments
            else parse_transcript_segments(analysis.transcript or "")
        )

        meeting = Meeting(
            title=title,
            transcript=analysis.transcript or "",
            duration=analysis.duration or None,
            summary=analysis.summary or "",
            key_discussions=analysis.key_discussions or [],
            decisions=analysis.decisions or [],
            transcript_segments=segments,
            video_filename=filename,
            created_at=now,
            updated_at=now,
        )
        db.add(meeting)
        db.commit()
        db.refresh(meeting)

        created_tasks: list[Task] = []
        seen_keys: set[str] = set()
        for item in analysis.tasks:
            dedupe_key = _normalize_dedupe_key(str(meeting.id), item.title)
            if dedupe_key in seen_keys:
                continue
            seen_keys.add(dedupe_key)
            matched_dev = assign_developer(db, item.assignee, f"{item.title} {item.description}")
            task = Task(
                id=uuid4().hex[:8],
                meeting_id=meeting.id,
                meeting_title=meeting.title,
                title=item.title.strip(),
                description=item.description.strip(),
                assignee=matched_dev.name if matched_dev else None,
                developer_id=matched_dev.id if matched_dev else None,
                priority=(item.priority or "medium").lower(),
                due_date=item.due_date,
                evidence=item.evidence.strip(),
                confidence=item.confidence,
                status="pending_approval",
                dedupe_key=dedupe_key,
                created_at=now,
                updated_at=now,
            )
            db.add(task)
            created_tasks.append(task)

        db.commit()
        for task in created_tasks:
            db.refresh(task)

        return {
            "meeting_id": meeting.id,
            "title": meeting.title,
            "duration": meeting.duration,
            "summary": meeting.summary,
            "tasks": [TaskResponse.model_validate(t) for t in created_tasks],
        }
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass


@app.get("/meetings", response_model=list[MeetingSummaryResponse])
def list_meetings(db: Session = Depends(get_db)):
    meetings = db.query(Meeting).order_by(Meeting.created_at.desc()).all()
    results: list[MeetingSummaryResponse] = []
    for m in meetings:
        tasks = db.query(Task).filter(Task.meeting_id == m.id).all()
        pending = sum(1 for t in tasks if t.status == "pending_approval")
        results.append(
            MeetingSummaryResponse(
                id=m.id,
                title=m.title,
                duration=m.duration,
                summary=m.summary,
                key_discussions=m.key_discussions or [],
                decisions=m.decisions or [],
                video_filename=m.video_filename,
                task_count=len(tasks),
                pending_count=pending,
                created_at=m.created_at,
            )
        )
    return results


@app.get("/meetings/{meeting_id}", response_model=MeetingDetailResponse)
def get_meeting_detail(meeting_id: int, db: Session = Depends(get_db)):
    meeting = db.query(Meeting).filter(Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    tasks = (
        db.query(Task)
        .filter(Task.meeting_id == meeting_id)
        .order_by(Task.created_at.asc())
        .all()
    )
    segments = meeting.transcript_segments or parse_transcript_segments(meeting.transcript or "")

    return MeetingDetailResponse(
        id=meeting.id,
        title=meeting.title,
        transcript=meeting.transcript or "",
        duration=meeting.duration,
        summary=meeting.summary,
        key_discussions=meeting.key_discussions or [],
        decisions=meeting.decisions or [],
        transcript_segments=segments,
        video_filename=meeting.video_filename,
        tasks=[TaskResponse.model_validate(t) for t in tasks],
        created_at=meeting.created_at,
    )


@app.get("/meetings/{meeting_id}/transcript")
def search_meeting_transcript(
    meeting_id: int,
    q: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    meeting = db.query(Meeting).filter(Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    segments = meeting.transcript_segments or parse_transcript_segments(meeting.transcript or "")
    if q and q.strip():
        needle = q.strip().lower()
        segments = [
            s
            for s in segments
            if needle in str(s.get("text", "")).lower()
            or needle in str(s.get("speaker", "")).lower()
        ]
    return {"meeting_id": meeting_id, "query": q or "", "segments": segments}


# ---------------------------------------------------------------------------
# Task CRUD & Approval Routes
# ---------------------------------------------------------------------------


@app.get("/tasks", response_model=list[TaskResponse])
def list_tasks(
    status: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    meeting_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Task)
    if status is not None:
        query = query.filter(Task.status == status)
    if priority is not None:
        query = query.filter(Task.priority == priority.lower())
    if meeting_id is not None:
        query = query.filter(Task.meeting_id == meeting_id)
    return query.order_by(Task.created_at.desc()).all()


@app.get("/tasks/overdue", response_model=list[TaskResponse])
def list_overdue_tasks(db: Session = Depends(get_db)):
    today = datetime.now(LOCAL_TZ).date()
    return (
        db.query(Task)
        .filter(Task.due_date.is_not(None), Task.due_date < today, Task.status != "completed")
        .all()
    )


@app.post("/tasks", response_model=TaskResponse, status_code=201)
def create_task(payload: TaskCreateRequest, db: Session = Depends(get_db)):
    meeting_title = payload.meeting_title or "Manual Task"
    meeting_id = payload.meeting_id
    if meeting_id is not None:
        meeting = db.query(Meeting).filter(Meeting.id == meeting_id).first()
        if not meeting:
            raise HTTPException(status_code=404, detail="Meeting not found")
        meeting_title = meeting.title
    else:
        # Keep backward compatibility with existing DB schemas where tasks.meeting_id is NOT NULL
        manual_meeting = db.query(Meeting).filter(Meeting.title == "Manual Tasks").first()
        if not manual_meeting:
            manual_meeting = Meeting(
                title="Manual Tasks",
                transcript="Tasks created manually outside a specific meeting transcript.",
                summary="Container for manually created tasks.",
                key_discussions=[],
                decisions=[],
                transcript_segments=[],
            )
            db.add(manual_meeting)
            db.commit()
            db.refresh(manual_meeting)
        meeting_id = manual_meeting.id
        meeting_title = manual_meeting.title

    scope = str(meeting_id)
    dedupe_key = _normalize_dedupe_key(scope, payload.title)
    existing = db.query(Task).filter(Task.dedupe_key == dedupe_key).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f"A task with the title '{payload.title.strip()}' already exists in this meeting.",
        )

    dev_id = None
    assignee_name = payload.assignee.strip() if payload.assignee else None
    if assignee_name:
        dev = db.query(Developer).filter(Developer.name.ilike(assignee_name)).first()
        if dev:
            dev_id = dev.id
            assignee_name = dev.name

    now = datetime.now(timezone.utc)
    task = Task(
        id=uuid4().hex[:8],
        meeting_id=meeting_id,
        meeting_title=meeting_title,
        title=payload.title.strip(),
        description=payload.description.strip(),
        assignee=assignee_name,
        developer_id=dev_id,
        priority=(payload.priority or "medium").lower(),
        due_date=payload.due_date,
        evidence=payload.evidence.strip(),
        confidence=1.0,
        status=payload.status or "pending_approval",
        dedupe_key=dedupe_key,
        created_at=now,
        updated_at=now,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@app.patch("/tasks/{task_id}", response_model=TaskResponse)
def update_task(task_id: str, payload: TaskUpdateRequest, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    updates = payload.model_dump(exclude_unset=True)
    if "priority" in updates and updates["priority"]:
        updates["priority"] = updates["priority"].lower()
    if "title" in updates and updates["title"]:
        scope = str(task.meeting_id) if task.meeting_id is not None else "manual"
        new_key = _normalize_dedupe_key(scope, updates["title"])
        conflict = db.query(Task).filter(Task.dedupe_key == new_key, Task.id != task.id).first()
        if conflict:
            raise HTTPException(
                status_code=409,
                detail=f"Another task with title '{updates['title']}' already exists.",
            )
        task.dedupe_key = new_key

    for field, value in updates.items():
        setattr(task, field, value)
    task.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(task)
    return task


@app.delete("/tasks/{task_id}")
def delete_task(task_id: str, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.query(IntegrationLog).filter(IntegrationLog.task_id == task_id).delete()
    db.delete(task)
    db.commit()
    return {"deleted": True, "id": task_id}


@app.post("/tasks/{task_id}/approve")
def approve_and_sync_task(task_id: str, db: Session = Depends(get_db)):
    task = approve_task(db, task_id)
    sync_status = sync_task(db, task)
    return {
        "task": TaskResponse.model_validate(task),
        "sync_status": sync_status,
    }


@app.post("/tasks/{task_id}/reject", response_model=TaskResponse)
def reject_and_discard_task(task_id: str, db: Session = Depends(get_db)):
    return reject_task(db, task_id)


# ---------------------------------------------------------------------------
# Real Jira OAuth 2.0 (3LO) Routes
# ---------------------------------------------------------------------------


@app.get("/integrations/jira/status")
def jira_status(db: Session = Depends(get_db)):
    conn = db.query(OAuthConnection).filter(OAuthConnection.provider == "jira").first()
    return {
        "configured": is_jira_oauth_configured(),
        "connected": bool(conn and conn.encrypted_access_token and conn.cloud_id),
        "account_name": conn.account_name if conn else None,
        "account_email": conn.account_email if conn else None,
        "site_url": conn.site_url if conn else None,
        "selected_project_key": conn.selected_project_key if conn else None,
        "selected_project_name": conn.selected_project_name if conn else None,
    }


@app.get("/integrations/jira/connect")
def jira_connect(db: Session = Depends(get_db)):
    try:
        auth_url = build_jira_auth_url(db)
        return {"auth_url": auth_url}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/integrations/jira/callback")
@app.get("/api/integrations/jira/callback")
def jira_callback(
    code: Optional[str] = Query(default=None),
    state: Optional[str] = Query(default=None),
    error: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    if error or not code or not state:
        return RedirectResponse(f"{FRONTEND_URL}/integrations?jira=error&reason={error or 'missing_code'}")
    try:
        exchange_jira_code(db, code, state)
        return RedirectResponse(f"{FRONTEND_URL}/integrations?jira=connected")
    except Exception as exc:
        from urllib.parse import quote

        return RedirectResponse(f"{FRONTEND_URL}/integrations?jira=error&reason={quote(str(exc))}")


@app.get("/integrations/jira/projects")
def jira_projects(db: Session = Depends(get_db)):
    try:
        return {"projects": list_jira_projects(db)}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/integrations/jira/project")
def select_jira_project(payload: JiraProjectSelectRequest, db: Session = Depends(get_db)):
    conn = db.query(OAuthConnection).filter(OAuthConnection.provider == "jira").first()
    if not conn:
        raise HTTPException(status_code=400, detail="Jira is not connected.")
    conn.selected_project_key = payload.project_key.strip()
    conn.selected_project_name = payload.project_name or payload.project_key.strip()
    conn.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {
        "selected_project_key": conn.selected_project_key,
        "selected_project_name": conn.selected_project_name,
    }


@app.post("/integrations/jira/disconnect")
def jira_disconnect(db: Session = Depends(get_db)):
    disconnect_jira(db)
    return {"disconnected": True}


@app.post("/tasks/{task_id}/jira/push")
def push_task_to_jira(task_id: str, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    developer = (
        db.query(Developer).filter(Developer.id == task.developer_id).first()
        if task.developer_id
        else None
    )
    try:
        res = create_jira_issue_oauth(db, task, developer)
        task.jira_issue_id = res["key"]
        task.jira_issue_url = res.get("url")
        task.jira_project_key = res.get("project_key")
        task.jira_sync_status = "synced"
        task.updated_at = datetime.now(timezone.utc)
        db.add(
            IntegrationLog(
                task_id=task.id,
                provider="jira",
                status="success",
                external_id=res["key"],
            )
        )
        db.commit()
        db.refresh(task)
        return {
            "task": TaskResponse.model_validate(task),
            "jira": res,
        }
    except Exception as exc:
        task.jira_sync_status = "failed"
        task.updated_at = datetime.now(timezone.utc)
        db.add(
            IntegrationLog(
                task_id=task.id,
                provider="jira",
                status="failed",
                error_message=str(exc),
            )
        )
        db.commit()
        raise HTTPException(status_code=400, detail=str(exc))


# ---------------------------------------------------------------------------
# Real Google Calendar OAuth 2.0 Routes
# ---------------------------------------------------------------------------


class CalendarSelectRequest(BaseModel):
    calendar_id: str = Field(..., min_length=1)
    calendar_name: Optional[str] = None


@app.get("/integrations/calendar/status")
def calendar_status(db: Session = Depends(get_db)):
    conn = (
        db.query(OAuthConnection)
        .filter(OAuthConnection.provider == "google_calendar")
        .first()
    )
    return {
        "configured": is_google_oauth_configured(),
        "connected": bool(conn and conn.encrypted_access_token),
        "account_name": conn.account_name if conn else None,
        "account_email": conn.account_email if conn else None,
        "selected_calendar_id": (conn.selected_project_key or "primary") if conn else None,
        "selected_calendar_name": (conn.selected_project_name or "Primary Calendar") if conn else None,
    }


@app.get("/integrations/calendar/connect")
def calendar_connect(db: Session = Depends(get_db)):
    try:
        auth_url = build_google_auth_url(db)
        return {"auth_url": auth_url}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/integrations/calendar/callback")
@app.get("/api/integrations/google/callback")
def calendar_callback(
    code: Optional[str] = Query(default=None),
    state: Optional[str] = Query(default=None),
    error: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    if error or not code or not state:
        return RedirectResponse(
            f"{FRONTEND_URL}/integrations?calendar=error&reason={error or 'missing_code'}"
        )
    try:
        exchange_google_code(db, code, state)
        return RedirectResponse(f"{FRONTEND_URL}/integrations?calendar=connected")
    except Exception as exc:
        from urllib.parse import quote

        return RedirectResponse(f"{FRONTEND_URL}/integrations?calendar=error&reason={quote(str(exc))}")


@app.get("/integrations/calendar/calendars")
def calendar_list(db: Session = Depends(get_db)):
    try:
        return {"calendars": list_google_calendars(db)}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/integrations/calendar/select")
def select_google_calendar(payload: CalendarSelectRequest, db: Session = Depends(get_db)):
    conn = (
        db.query(OAuthConnection)
        .filter(OAuthConnection.provider == "google_calendar")
        .first()
    )
    if not conn:
        raise HTTPException(status_code=400, detail="Google Calendar is not connected.")
    conn.selected_project_key = payload.calendar_id.strip()
    conn.selected_project_name = payload.calendar_name or payload.calendar_id.strip()
    conn.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {
        "selected_calendar_id": conn.selected_project_key,
        "selected_calendar_name": conn.selected_project_name,
    }


@app.post("/integrations/calendar/disconnect")
def calendar_disconnect(db: Session = Depends(get_db)):
    disconnect_google(db)
    return {"disconnected": True}


@app.post("/tasks/{task_id}/calendar/schedule")
def schedule_task_calendar(
    task_id: str,
    payload: CalendarScheduleRequest,
    db: Session = Depends(get_db),
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    developer = (
        db.query(Developer).filter(Developer.id == task.developer_id).first()
        if task.developer_id
        else None
    )
    try:
        res = schedule_calendar_event_oauth(
            db,
            task,
            start_at=payload.start_at,
            end_at=payload.end_at,
            tz_name=payload.timezone,
            developer=developer,
        )
        task.calendar_event_id = res["event_id"]
        task.calendar_event_link = res.get("html_link")
        task.calendar_start_at = res.get("start_at")
        task.calendar_end_at = res.get("end_at")
        task.calendar_sync_status = "synced"
        task.updated_at = datetime.now(timezone.utc)
        db.add(
            IntegrationLog(
                task_id=task.id,
                provider="calendar",
                status="success",
                external_id=res["event_id"],
            )
        )
        db.commit()
        db.refresh(task)
        return {"task": TaskResponse.model_validate(task), "event": res}
    except Exception as exc:
        task.calendar_sync_status = "failed"
        task.updated_at = datetime.now(timezone.utc)
        db.add(
            IntegrationLog(
                task_id=task.id,
                provider="calendar",
                status="failed",
                error_message=str(exc),
            )
        )
        db.commit()
        raise HTTPException(status_code=400, detail=str(exc))


@app.patch("/tasks/{task_id}/calendar/reschedule")
def reschedule_task_calendar(
    task_id: str,
    payload: CalendarScheduleRequest,
    db: Session = Depends(get_db),
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    try:
        res = reschedule_calendar_event_oauth(
            db,
            task,
            start_at=payload.start_at,
            end_at=payload.end_at,
            tz_name=payload.timezone,
        )
        task.calendar_event_link = res.get("html_link")
        task.calendar_start_at = res.get("start_at")
        task.calendar_end_at = res.get("end_at")
        task.calendar_sync_status = "synced"
        task.updated_at = datetime.now(timezone.utc)
        db.add(
            IntegrationLog(
                task_id=task.id,
                provider="calendar",
                status="rescheduled",
                external_id=res["event_id"],
            )
        )
        db.commit()
        db.refresh(task)
        return {"task": TaskResponse.model_validate(task), "event": res}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.delete("/tasks/{task_id}/calendar/cancel")
def cancel_task_calendar(task_id: str, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    try:
        cancel_calendar_event_oauth(db, task)
        old_event_id = task.calendar_event_id
        task.calendar_event_id = None
        task.calendar_event_link = None
        task.calendar_start_at = None
        task.calendar_end_at = None
        task.calendar_sync_status = "cancelled"
        task.updated_at = datetime.now(timezone.utc)
        db.add(
            IntegrationLog(
                task_id=task.id,
                provider="calendar",
                status="cancelled",
                external_id=old_event_id,
            )
        )
        db.commit()
        db.refresh(task)
        return {"task": TaskResponse.model_validate(task), "cancelled": True}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))
