from datetime import datetime, timezone
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.database import Developer, Task


def approve_task(db: Session, task_id: str) -> Task:
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    task.status = "approved"
    task.updated_at = datetime.now(timezone.utc)

    if task.developer_id:
        dev = db.query(Developer).filter(Developer.id == task.developer_id).first()
        if dev:
            dev.active_workload += 1

    db.commit()
    db.refresh(task)
    return task


def reject_task(db: Session, task_id: str) -> Task:
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    task.status = "rejected"
    task.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(task)
    return task
