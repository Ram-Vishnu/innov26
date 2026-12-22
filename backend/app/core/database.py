from datetime import date, datetime, timezone
import os
from typing import Optional

from dotenv import load_dotenv
from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    create_engine,
    inspect,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker

load_dotenv()

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "sqlite:///./echo.db",
).strip()

# SQLAlchemy 2.x defaults postgresql:// to psycopg2; normalize to installed psycopg v3 driver
if DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1)
elif DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg://", 1)

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[Optional[str]] = mapped_column(String(50), default="user")
    created_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime, default=lambda: datetime.now(timezone.utc)
    )


class Developer(Base):
    __tablename__ = "developers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    skills: Mapped[list[str]] = mapped_column(JSON, default=list)
    active_workload: Mapped[int] = mapped_column(Integer, default=0)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True)
    jira_account_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)


class Meeting(Base):
    __tablename__ = "meetings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    transcript: Mapped[str] = mapped_column(Text, nullable=False)
    duration: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    key_discussions: Mapped[Optional[list[str]]] = mapped_column(JSON, default=list)
    decisions: Mapped[Optional[list[str]]] = mapped_column(JSON, default=list)
    transcript_segments: Mapped[Optional[list[dict]]] = mapped_column(JSON, default=list)
    video_filename: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    tasks: Mapped[list["Task"]] = relationship(
        "Task", back_populates="meeting", cascade="all, delete-orphan"
    )


class Task(Base):
    __tablename__ = "tasks"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, index=True)
    meeting_id: Mapped[Optional[int]] = mapped_column(ForeignKey("meetings.id"), nullable=True)
    meeting_title: Mapped[str] = mapped_column(String(255), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    assignee: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    developer_id: Mapped[Optional[int]] = mapped_column(ForeignKey("developers.id"), nullable=True)
    priority: Mapped[str] = mapped_column(String(20), default="medium")
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    evidence: Mapped[str] = mapped_column(Text, nullable=False, default="")
    confidence: Mapped[float] = mapped_column(Float, default=1.0)
    status: Mapped[str] = mapped_column(String(32), default="pending_approval")
    dedupe_key: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    jira_issue_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    jira_issue_url: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    jira_project_key: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    jira_sync_status: Mapped[str] = mapped_column(String(32), default="pending")
    calendar_event_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    calendar_event_link: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    calendar_start_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    calendar_end_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    calendar_sync_status: Mapped[str] = mapped_column(String(32), default="pending")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    meeting: Mapped[Optional["Meeting"]] = relationship("Meeting", back_populates="tasks")


class IntegrationLog(Base):
    __tablename__ = "integration_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    task_id: Mapped[str] = mapped_column(ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False)
    provider: Mapped[str] = mapped_column(String(32), nullable=False)  # jira | calendar
    status: Mapped[str] = mapped_column(String(32), nullable=False)  # success | failed | cancelled | rescheduled
    external_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


class OAuthConnection(Base):
    __tablename__ = "oauth_connections"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    provider: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)  # jira | google_calendar
    account_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    account_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    cloud_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    site_url: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    selected_project_key: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    selected_project_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    encrypted_access_token: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    encrypted_refresh_token: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    token_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    scopes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    connected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


class OAuthState(Base):
    __tablename__ = "oauth_states"

    state: Mapped[str] = mapped_column(String(128), primary_key=True)
    provider: Mapped[str] = mapped_column(String(32), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


def _ensure_column(table_name: str, column_name: str, ddl_sql: str) -> None:
    """Safely add missing columns to existing SQLite/PostgreSQL tables without breaking data."""
    inspector = inspect(engine)
    if table_name not in inspector.get_table_names():
        return
    existing = {col["name"] for col in inspector.get_columns(table_name)}
    if column_name not in existing:
        with engine.begin() as conn:
            conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {ddl_sql}"))


def init_db() -> None:
    Base.metadata.create_all(bind=engine)

    is_sqlite = DATABASE_URL.startswith("sqlite")
    json_type = "TEXT" if is_sqlite else "JSONB"
    ts_type = "DATETIME" if is_sqlite else "TIMESTAMPTZ"

    # Incremental migrations for existing echo.db / PostgreSQL tables
    meeting_cols = [
        ("duration", "VARCHAR(64)"),
        ("summary", "TEXT"),
        ("key_discussions", json_type),
        ("decisions", json_type),
        ("transcript_segments", json_type),
        ("video_filename", "VARCHAR(255)"),
        ("updated_at", ts_type),
    ]
    for col, ddl in meeting_cols:
        _ensure_column("meetings", col, ddl)

    task_cols = [
        ("dedupe_key", "VARCHAR(255)"),
        ("jira_issue_url", "VARCHAR(512)"),
        ("jira_project_key", "VARCHAR(64)"),
        ("calendar_event_link", "VARCHAR(512)"),
        ("calendar_start_at", ts_type),
        ("calendar_end_at", ts_type),
    ]
    for col, ddl in task_cols:
        _ensure_column("tasks", col, ddl)

    db = SessionLocal()
    try:
        if db.query(Developer).count() == 0:
            db.add_all(
                [
                    Developer(
                        name="Arun",
                        email="arun@example.com",
                        skills=["python", "fastapi", "auth", "jwt", "api", "backend"],
                        active_workload=1,
                        is_available=True,
                    ),
                    Developer(
                        name="Bala",
                        email="bala@example.com",
                        skills=["react", "frontend", "dashboard", "testing", "ui"],
                        active_workload=1,
                        is_available=True,
                    ),
                ]
            )
            db.commit()
    finally:
        db.close()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
