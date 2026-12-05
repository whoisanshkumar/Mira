from datetime import date, datetime, timezone

from pydantic import BaseModel, EmailStr, Field, field_serializer


# ---------- auth ----------
class RegisterIn(BaseModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=6, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: int
    email: str
    name: str
    avatar_style: str
    age: int | None = None
    sex: str | None = None
    allergies: list[str] = []
    conditions: list[str] = []
    medications: list[str] = []

    model_config = {"from_attributes": True}


class ProfileUpdateIn(BaseModel):
    """PATCH /auth/me — stored profile fields, not automatically sent to AI."""
    name: str | None = Field(default=None, min_length=1, max_length=120)
    age: int | None = Field(default=None, ge=1, le=120)
    sex: str | None = Field(default=None, max_length=20)
    allergies: list[str] | None = None
    conditions: list[str] | None = None
    medications: list[str] | None = None


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- cycle ----------
class CycleLogIn(BaseModel):
    logged_on: date | None = None
    is_period: bool = False
    flow: str | None = None
    symptoms: list[str] = []
    mood: str | None = None
    notes: str | None = None


class CycleLogOut(BaseModel):
    id: int
    logged_on: date
    is_period: bool
    flow: str | None
    symptoms: list[str]
    mood: str | None
    notes: str | None

    model_config = {"from_attributes": True}


class CyclePredictions(BaseModel):
    has_data: bool
    cycle_day: int | None = None
    phase: str | None = None
    phase_note: str | None = None
    days_until_next: int | None = None
    next_period: date | None = None
    fertile_start: date | None = None
    fertile_end: date | None = None
    is_fertile: bool = False
    period_length: int = 5
    avg_cycle_length: int = 28


# ---------- cycle CSV import ----------
class CycleCsvIn(BaseModel):
    csv_text: str = Field(min_length=1, max_length=1_000_000)


# ---------- chat ----------
class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    share_cycle_history: bool = False  # accepted for older clients; ignored in dataset-only mode


class ChatOut(BaseModel):
    reply: str
    engine: str  # gyn_dataset | research_dataset | policy | safety
    context_used: dict = {}
    emotion: str | None = None  # EMPATHETIC | CALM_INFORMATIVE | ENCOURAGING | URGENT_ALERT
    action: dict | None = None  # {"type": "TRIGGER_SOS_OVERLAY", "payload": {...}}


class ChatMessageOut(BaseModel):
    role: str
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


# ---------- clinics / map ----------
class ClinicOut(BaseModel):
    id: int
    name: str
    specialty: str
    address: str
    lat: float
    lng: float
    phone: str | None
    rating: float
    review_count: int
    verified: bool
    open_now: bool
    distance_km: float | None = None

    model_config = {"from_attributes": True}


# ---------- SOS ----------
class SOSIn(BaseModel):
    kind: str = "panic"  # panic | sos_pad | harassment
    lat: float | None = None
    lng: float | None = None
    audio_recorded: bool = False
    message: str | None = Field(default=None, max_length=4000)


class SOSOut(BaseModel):
    id: int
    kind: str
    status: str
    lat: float | None
    lng: float | None
    audio_recorded: bool
    message: str | None
    created_at: datetime
    delivery: str = "not_sent"
    notice: str = "Demo record only: contacts and emergency services are not notified."

    model_config = {"from_attributes": True}


class ContactIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    phone: str = Field(min_length=5, max_length=30)
    relation: str | None = Field(default=None, max_length=60)


class ContactOut(BaseModel):
    id: int
    name: str
    phone: str
    relation: str | None

    model_config = {"from_attributes": True}


# ---------- telehealth / reels ----------
class ConsultationIn(BaseModel):
    doctor_name: str = Field(min_length=1, max_length=160)
    specialty: str | None = Field(default=None, max_length=120)
    scheduled_at: datetime
    fee_inr: int = Field(default=499, ge=0)


class ConsultationOut(BaseModel):
    id: int
    doctor_name: str
    specialty: str | None
    scheduled_at: datetime
    fee_inr: int
    status: str

    @field_serializer("scheduled_at")
    def serialize_scheduled_at(self, value: datetime) -> str:
        # Storage is UTC-naive; always return an unambiguous UTC timestamp.
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")

    model_config = {"from_attributes": True}


class ReelOut(BaseModel):
    id: int
    doctor_name: str
    title: str
    topic: str
    duration_sec: int
    views: int
    gradient: str
    verified: bool

    model_config = {"from_attributes": True}
