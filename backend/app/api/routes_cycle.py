from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import CycleLog, User
from app.schemas.schemas import CycleCsvIn, CycleLogIn, CycleLogOut, CyclePredictions
from app.services import cycle as cycle_service
from app.services.cycle_import import normalize_csv, period_days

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
    all_logs = db.scalars(select(CycleLog).where(CycleLog.user_id == user.id)).all()
    recent_logs = [log for log in all_logs if log.logged_on >= cutoff]
    last_start = cycle_service.last_period_start(all_logs)
    pred = cycle_service.predict(last_start)
    return {"predictions": pred, "context": cycle_service.context_summary(pred, recent_logs, user.name, all_logs)}


def parse_import(body: CycleCsvIn) -> dict:
    try:
        return normalize_csv(body.csv_text)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/import/preview")
def preview_import(body: CycleCsvIn, user: User = Depends(get_current_user)):
    return parse_import(body)


@router.post("/import")
def import_cycles(body: CycleCsvIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    result = parse_import(body)
    if result["errors"] or not result["rows"]:
        raise HTTPException(status_code=422, detail="Resolve invalid rows before importing.")
    if any(any("Overlaps" in warning for warning in row["warnings"]) for row in result["rows"]):
        raise HTTPException(status_code=422, detail="Resolve overlapping period ranges before importing.")
    days = period_days(result["rows"])
    sorted_days = sorted(days)
    existing = []
    for offset in range(0, len(sorted_days), 500):
        existing.extend(db.scalars(select(CycleLog).where(
            CycleLog.user_id == user.id, CycleLog.logged_on.in_(sorted_days[offset:offset + 500])
        )).all())
    by_day = {row.logged_on: row for row in existing}
    added = updated = unchanged = 0
    for day in sorted_days:
        row = by_day.get(day)
        if row is None:
            db.add(CycleLog(user_id=user.id, logged_on=day, is_period=True))
            added += 1
        elif not row.is_period:
            row.is_period = True
            updated += 1
        else:
            unchanged += 1
    db.commit()
    return {"added": added, "updated": updated, "unchanged": unchanged,
            "message": "Only observed period days were imported; predicted dates were not saved."}
