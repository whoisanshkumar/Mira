from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import Consultation, Reel, User
from app.schemas.schemas import ConsultationIn, ConsultationOut, ReelOut

router = APIRouter(tags=["telehealth"])


@router.get("/reels", response_model=list[ReelOut])
def list_reels(_: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(select(Reel).order_by(Reel.views.desc())).all()


@router.get("/consultations", response_model=list[ConsultationOut])
def list_consultations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(
        select(Consultation).where(Consultation.user_id == user.id).order_by(Consultation.scheduled_at.desc())
    ).all()


@router.post("/consultations", response_model=ConsultationOut, status_code=201)
def book_consultation(body: ConsultationIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = Consultation(
        user_id=user.id,
        doctor_name=body.doctor_name,
        specialty=body.specialty,
        scheduled_at=body.scheduled_at,
        fee_inr=body.fee_inr,
        status="confirmed",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row
