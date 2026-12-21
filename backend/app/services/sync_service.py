from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.core.database import Developer, IntegrationLog, Task
from app.services.calendar_service import schedule_calendar_event_oauth
from app.services.jira_service import create_jira_issue_oauth


def sync_task(db: Session, task: Task) -> dict:
    """Independently sync an approved task to Jira and Google Calendar using real OAuth tokens."""
    developer = (
        db.query(Developer).filter(Developer.id == task.developer_id).first()
        if task.developer_id
        else None
    )

    result = {
        "jira": {
            "status": task.jira_sync_status,
            "id": task.jira_issue_id,
            "url": task.jira_issue_url,
            "error": None,
        },
        "calendar": {
            "status": task.calendar_sync_status,
            "id": task.calendar_event_id,
            "url": task.calendar_event_link,
            "error": None,
        },
    }

    if not task.jira_issue_id:
        try:
            jira_res = create_jira_issue_oauth(db, task, developer)
            task.jira_issue_id = jira_res["key"]
            task.jira_issue_url = jira_res.get("url")
            task.jira_project_key = jira_res.get("project_key")
            task.jira_sync_status = "synced"
            db.add(
                IntegrationLog(
                    task_id=task.id,
                    provider="jira",
                    status="success",
                    external_id=jira_res["key"],
                )
            )
            result["jira"] = {
                "status": "synced",
                "id": jira_res["key"],
                "url": jira_res.get("url"),
                "error": None,
            }
        except Exception as exc:
            task.jira_sync_status = "failed"
            db.add(
                IntegrationLog(
                    task_id=task.id,
                    provider="jira",
                    status="failed",
                    error_message=str(exc),
                )
            )
            result["jira"] = {
                "status": "failed",
                "id": None,
                "url": None,
                "error": str(exc),
            }

    if not task.calendar_event_id:
        try:
            cal_res = schedule_calendar_event_oauth(db, task, developer=developer)
            task.calendar_event_id = cal_res["event_id"]
            task.calendar_event_link = cal_res.get("html_link")
            task.calendar_start_at = cal_res.get("start_at")
            task.calendar_end_at = cal_res.get("end_at")
            task.calendar_sync_status = "synced"
            db.add(
                IntegrationLog(
                    task_id=task.id,
                    provider="calendar",
                    status="success",
                    external_id=cal_res["event_id"],
                )
            )
            result["calendar"] = {
                "status": "synced",
                "id": cal_res["event_id"],
                "url": cal_res.get("html_link"),
                "error": None,
            }
        except Exception as exc:
            task.calendar_sync_status = "failed"
            db.add(
                IntegrationLog(
                    task_id=task.id,
                    provider="calendar",
                    status="failed",
                    error_message=str(exc),
                )
            )
            result["calendar"] = {
                "status": "failed",
                "id": None,
                "url": None,
                "error": str(exc),
            }

    task.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(task)
    return result
