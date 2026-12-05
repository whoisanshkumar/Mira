import math

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import Clinic, User
from app.schemas.schemas import ClinicOut

router = APIRouter(prefix="/clinics", tags=["clinics"])


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


@router.get("", response_model=list[ClinicOut])
def list_clinics(
    lat: float | None = Query(default=None, ge=-90, le=90),
    lng: float | None = Query(default=None, ge=-180, le=180),
    radius_km: float = Query(default=15, ge=0.5, le=100),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clinics = db.scalars(select(Clinic)).all()
    out: list[ClinicOut] = []
    for c in clinics:
        # Seeded listings are examples, not verified real-world care providers.
        item = ClinicOut.model_validate(c).model_copy(update={"verified": False})
        if lat is not None and lng is not None:
            d = _haversine_km(lat, lng, c.lat, c.lng)
            item.distance_km = round(d, 2)
            if d > radius_km:
                continue
        out.append(item)
    if lat is not None:
        out.sort(key=lambda c: c.distance_km if c.distance_km is not None else 1e9)
    return out
