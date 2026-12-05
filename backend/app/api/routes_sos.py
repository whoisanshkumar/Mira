from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import EmergencyContact, SOSAlert, User
from app.schemas.schemas import ContactIn, ContactOut, SOSIn, SOSOut

router = APIRouter(prefix="/sos", tags=["sos"])


@router.post("", response_model=SOSOut, status_code=201)
def trigger_sos(body: SOSIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if body.audio_recorded:
        raise HTTPException(422, "Audio recording is not supported")
    alert = SOSAlert(
        user_id=user.id,
        kind=body.kind if body.kind in ("panic", "sos_pad", "harassment") else "panic",
        lat=body.lat,
        lng=body.lng,
        audio_recorded=body.audio_recorded,
        message=body.message,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert


@router.get("/alerts", response_model=list[SOSOut])
def my_alerts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(
        select(SOSAlert).where(SOSAlert.user_id == user.id).order_by(SOSAlert.created_at.desc()).limit(20)
    ).all()


@router.patch("/alerts/{alert_id}/resolve", response_model=SOSOut)
def resolve_alert(alert_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    alert = db.get(SOSAlert, alert_id)
    if not alert or alert.user_id != user.id:
        raise HTTPException(404, "Alert not found")
    alert.status = "resolved"
    alert.resolved_at = datetime.utcnow()
    db.commit()
    db.refresh(alert)
    return alert


@router.get("/contacts", response_model=list[ContactOut])
def list_contacts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(select(EmergencyContact).where(EmergencyContact.user_id == user.id)).all()


@router.post("/contacts", response_model=ContactOut, status_code=201)
def add_contact(body: ContactIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = EmergencyContact(user_id=user.id, name=body.name, phone=body.phone, relation=body.relation)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/contacts/{contact_id}", status_code=204)
def delete_contact(contact_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(EmergencyContact, contact_id)
    if row and row.user_id == user.id:
        db.delete(row)
        db.commit()
