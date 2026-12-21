from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.services.calendar_service import create_calendar_event
from app.core.database import Developer, IntegrationLog, Task
from app.services.jira_service import create_jira_issue


def sync_task(db: Session, task: Task) -> dict:
    """Independently sync an approved task to Jira and Google Calendar."""
    developer = (
        db.query(Developer).filter(Developer.id == task.developer_id).first()
        if task.developer_id
        else None
    )

    result = {
        "jira": {"status": task.jira_sync_status, "id": task.jira_issue_id, "error": None},
        "calendar": {"status": task.calendar_sync_status, "id": task.calendar_event_id, "error": None},
    }

    if not task.jira_issue_id:
        try:
            jira_id = create_jira_issue(task, developer)
            task.jira_issue_id = jira_id
            task.jira_sync_status = "synced"
            db.add(IntegrationLog(task_id=task.id, provider="jira", status="success", external_id=jira_id))
            result["jira"] = {"status": "synced", "id": jira_id, "error": None}
        except Exception as exc:
            task.jira_sync_status = "failed"
            db.add(IntegrationLog(task_id=task.id, provider="jira", status="failed", error_message=str(exc)))
            result["jira"] = {"status": "failed", "id": None, "error": str(exc)}

    if not task.calendar_event_id:
        try:
            event_id = create_calendar_event(task, developer)
            task.calendar_event_id = event_id
            task.calendar_sync_status = "synced"
            db.add(IntegrationLog(task_id=task.id, provider="calendar", status="success", external_id=event_id))
            result["calendar"] = {"status": "synced", "id": event_id, "error": None}
        except Exception as exc:
            task.calendar_sync_status = "failed"
            db.add(IntegrationLog(task_id=task.id, provider="calendar", status="failed", error_message=str(exc)))
            result["calendar"] = {"status": "failed", "id": None, "error": str(exc)}

    task.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(task)
    return result
