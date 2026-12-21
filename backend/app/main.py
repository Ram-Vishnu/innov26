import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / ".env"
load_dotenv(dotenv_path=ENV_PATH, override=True)

print("ENV FILE EXISTS:", ENV_PATH.exists())
print("GEMINI API KEY LOADED:", bool(os.getenv("GEMINI_API_KEY")))
print("DATABASE URL LOADED:", bool(os.getenv("DATABASE_URL")))

from contextlib import asynccontextmanager
from datetime import date, datetime, timezone
from typing import Optional
from uuid import uuid4
from zoneinfo import ZoneInfo

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.services.ai_extractor import GEMINI_API_KEY, extract_tasks_with_gemini
from app.services.approval_service import approve_task, reject_task
from app.core.database import Meeting, Task, get_db, init_db
from app.services.developer_service import assign_developer, list_developers_context
from app.services.sync_service import sync_task

LOCAL_TZ = ZoneInfo(os.getenv("APP_TIMEZONE", "Asia/Kolkata"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="Echo API",
    description="AI-Powered Automation Agent for Task Planning (Gemini + PostgreSQL + Jira & Google Calendar)",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_URL", "http://localhost:5173")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class MeetingProcessRequest(BaseModel):
    meeting_title: str = Field(..., min_length=1)
    transcript: str = Field(..., min_length=1)


class TaskUpdateRequest(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    assignee: Optional[str] = None
    priority: Optional[str] = None
    due_date: Optional[date] = None
    status: Optional[str] = None


class TaskResponse(BaseModel):
    id: str
    meeting_id: int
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
    jira_sync_status: str
    calendar_event_id: Optional[str]
    calendar_sync_status: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


@app.get("/")
def home():
    return {"message": "Echo Backend Running", "version": "2.0.0"}


@app.get("/health")
def health():
    return {
        "status": "ok",
        "gemini_configured": bool(GEMINI_API_KEY),
    }


@app.post("/meetings/process", response_model=list[TaskResponse])
def process_meeting(payload: MeetingProcessRequest, db: Session = Depends(get_db)):
    """Extract tasks with Gemini, match developers from DB, and persist pending tasks."""
    meeting = Meeting(title=payload.meeting_title, transcript=payload.transcript)
    db.add(meeting)
    db.commit()
    db.refresh(meeting)

    developers = list_developers_context(db)
    extracted_tasks = extract_tasks_with_gemini(
        payload.meeting_title,
        payload.transcript,
        developers,
    )

    now = datetime.now(timezone.utc)
    created_tasks: list[Task] = []

    for item in extracted_tasks:
        matched_dev = assign_developer(db, item.assignee, f"{item.title} {item.description}")
        task = Task(
            id=uuid4().hex[:8],
            meeting_id=meeting.id,
            meeting_title=payload.meeting_title,
            title=item.title,
            description=item.description,
            assignee=matched_dev.name if matched_dev else None,
            developer_id=matched_dev.id if matched_dev else None,
            priority=item.priority,
            due_date=item.due_date,
            evidence=item.evidence,
            confidence=item.confidence,
            status="pending_approval",
            created_at=now,
            updated_at=now,
        )
        db.add(task)
        created_tasks.append(task)

    db.commit()
    for task in created_tasks:
        db.refresh(task)
    return created_tasks


@app.post("/tasks/{task_id}/approve")
def approve_and_sync_task(task_id: str, db: Session = Depends(get_db)):
    """Approve a task and independently synchronize it with Jira and Google Calendar."""
    task = approve_task(db, task_id)
    sync_status = sync_task(db, task)
    return {
        "task": TaskResponse.model_validate(task),
        "sync_status": sync_status,
    }


@app.post("/tasks/{task_id}/reject", response_model=TaskResponse)
def reject_and_discard_task(task_id: str, db: Session = Depends(get_db)):
    """Reject/discard a pending task."""
    return reject_task(db, task_id)


@app.get("/tasks", response_model=list[TaskResponse])
def list_tasks(status: Optional[str] = Query(default=None), db: Session = Depends(get_db)):
    """List all tasks, optionally filtered by status."""
    query = db.query(Task)
    if status is not None:
        query = query.filter(Task.status == status)
    return query.order_by(Task.created_at.desc()).all()


@app.get("/tasks/overdue", response_model=list[TaskResponse])
def list_overdue_tasks(db: Session = Depends(get_db)):
    """Return tasks whose due_date has passed and are not completed."""
    today = datetime.now(LOCAL_TZ).date()
    return (
        db.query(Task)
        .filter(Task.due_date.is_not(None), Task.due_date < today, Task.status != "completed")
        .all()
    )


@app.patch("/tasks/{task_id}", response_model=TaskResponse)
def update_task(task_id: str, payload: TaskUpdateRequest, db: Session = Depends(get_db)):
    """Update task details or deadline."""
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(task, field, value)
    task.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(task)
    return task
