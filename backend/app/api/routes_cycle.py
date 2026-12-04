from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import CycleLog, User
from app.schemas.schemas import CycleLogIn, CycleLogOut, CyclePredictions
from app.services import cycle as cycle_service

router = APIRouter(prefix="/cycle", tags=["cycle"])


@router.get("/logs", response_model=list[CycleLogOut])
def list_logs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(CycleLog).where(CycleLog.user_id == user.id).order_by(CycleLog.logged_on.desc())
    ).all()
    return rows


@router.post("/logs", response_model=CycleLogOut, status_code=201)
def add_log(body: CycleLogIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    logged_on = body.logged_on or date.today()
    # one row per day: merge if it already exists
    row = db.scalar(select(CycleLog).where(CycleLog.user_id == user.id, CycleLog.logged_on == logged_on))
    if row is None:
        row = CycleLog(user_id=user.id, logged_on=logged_on)
        db.add(row)
    row.is_period = body.is_period or row.is_period
    if body.flow:
        row.flow = body.flow
    if body.symptoms:
        row.symptoms = sorted(set(list(row.symptoms or []) + body.symptoms))
    if body.mood:
        row.mood = body.mood
    if body.notes:
        row.notes = body.notes
    db.commit()
    db.refresh(row)
    return row


@router.delete("/logs/{log_id}", status_code=204)
def delete_log(log_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(CycleLog, log_id)
    if row and row.user_id == user.id:
        db.delete(row)
        db.commit()


@router.get("/predictions", response_model=CyclePredictions)
def predictions(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    logs = db.scalars(select(CycleLog).where(CycleLog.user_id == user.id)).all()
    last_start = cycle_service.last_period_start(logs)
    return cycle_service.predict(last_start)


@router.get("/context")
def context(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Cycle context used by the AI avatar (Home screen)."""
    cutoff = date.today() - timedelta(days=30)
    logs = db.scalars(
        select(CycleLog).where(CycleLog.user_id == user.id, CycleLog.logged_on >= cutoff)
    ).all()
    last_start = cycle_service.last_period_start(logs)
    pred = cycle_service.predict(last_start)
    return {"predictions": pred, "context": cycle_service.context_summary(pred, logs, user.name)}
