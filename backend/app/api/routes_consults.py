from datetime import timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import Consultation, Reel, User
from app.schemas.schemas import ConsultationIn, ConsultationOut, ReelOut

router = APIRouter(tags=["telehealth"])


@router.get("/reels", response_model=list[ReelOut])
def list_reels(_: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # These seeded cards have no clinical verification; never assert otherwise.
    reels = db.scalars(select(Reel).order_by(Reel.views.desc())).all()
    return [ReelOut.model_validate(r).model_copy(update={"verified": False}) for r in reels]


@router.get("/consultations", response_model=list[ConsultationOut])
def list_consultations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(
        select(Consultation).where(Consultation.user_id == user.id).order_by(Consultation.scheduled_at.desc())
    ).all()


@router.post("/consultations", response_model=ConsultationOut, status_code=201)
def book_consultation(body: ConsultationIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if body.scheduled_at.tzinfo is None or body.scheduled_at.utcoffset() is None:
        raise HTTPException(422, "scheduled_at must include a timezone")
    scheduled_utc = body.scheduled_at.astimezone(timezone.utc).replace(tzinfo=None)
    row = Consultation(
        user_id=user.id,
        doctor_name=body.doctor_name,
        specialty=body.specialty,
        scheduled_at=scheduled_utc,
        fee_inr=body.fee_inr,
        status="demo",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row
