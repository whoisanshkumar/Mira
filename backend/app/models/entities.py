from datetime import date, datetime

from sqlalchemy import JSON, Boolean, DDL, Date, DateTime, Float, ForeignKey, Integer, String, Text, event
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    password_hash: Mapped[str] = mapped_column(String(255))
    avatar_style: Mapped[str] = mapped_column(String(40), default="aurora")
    # Health profile — stored on the account, not automatically sent to models.
    age: Mapped[int | None] = mapped_column(nullable=True)
    sex: Mapped[str | None] = mapped_column(String(20), nullable=True)
    allergies: Mapped[list] = mapped_column(JSON, default=list)
    conditions: Mapped[list] = mapped_column(JSON, default=list)
    medications: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    cycle_logs: Mapped[list["CycleLog"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    chat_messages: Mapped[list["ChatMessage"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    contacts: Mapped[list["EmergencyContact"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class CycleLog(Base):
    """A single day entry: period days, symptoms, mood, notes."""

    __tablename__ = "cycle_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    logged_on: Mapped[date] = mapped_column(Date, index=True)
    is_period: Mapped[bool] = mapped_column(Boolean, default=False)
    flow: Mapped[str | None] = mapped_column(String(20), nullable=True)  # light | medium | heavy
    symptoms: Mapped[list] = mapped_column(JSON, default=list)  # cramps, headache, acne, fatigue...
    mood: Mapped[str | None] = mapped_column(String(40), nullable=True)  # calm, moody, anxious, happy...
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped[User] = relationship(back_populates="cycle_logs")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    role: Mapped[str] = mapped_column(String(20))  # user | assistant
    content: Mapped[str] = mapped_column(Text)
    policy_version: Mapped[str | None] = mapped_column(String(30), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped[User] = relationship(back_populates="chat_messages")


class Clinic(Base):
    __tablename__ = "clinics"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    specialty: Mapped[str] = mapped_column(String(120), default="Gynecology")
    address: Mapped[str] = mapped_column(String(400))
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    rating: Mapped[float] = mapped_column(Float, default=4.5)
    review_count: Mapped[int] = mapped_column(Integer, default=0)
    verified: Mapped[bool] = mapped_column(Boolean, default=False)  # Unverified demo listing
    open_now: Mapped[bool] = mapped_column(Boolean, default=True)


class SOSAlert(Base):
    __tablename__ = "sos_alerts"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    kind: Mapped[str] = mapped_column(String(30), default="panic")  # panic | sos_pad | harassment
    status: Mapped[str] = mapped_column(String(20), default="active")  # active | resolved
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    audio_recorded: Mapped[bool] = mapped_column(Boolean, default=False)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class EmergencyContact(Base):
    __tablename__ = "emergency_contacts"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(30))
    relation: Mapped[str | None] = mapped_column(String(60), nullable=True)

    user: Mapped[User] = relationship(back_populates="contacts")


class Consultation(Base):
    __tablename__ = "consultations"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    doctor_name: Mapped[str] = mapped_column(String(160))
    specialty: Mapped[str | None] = mapped_column(String(120), nullable=True)
    scheduled_at: Mapped[datetime] = mapped_column(DateTime)
    fee_inr: Mapped[int] = mapped_column(Integer, default=499)
    status: Mapped[str] = mapped_column(String(20), default="demo")  # demo record; not a real booking


class Reel(Base):
    __tablename__ = "reels"

    id: Mapped[int] = mapped_column(primary_key=True)
    doctor_name: Mapped[str] = mapped_column(String(160))
    title: Mapped[str] = mapped_column(String(300))
    topic: Mapped[str] = mapped_column(String(80))  # periods | sex-ed | pregnancy | menopause | mental-health
    duration_sec: Mapped[int] = mapped_column(Integer, default=45)
    views: Mapped[int] = mapped_column(Integer, default=0)
    gradient: Mapped[str] = mapped_column(String(80), default="rose")  # visual theme key
    verified: Mapped[bool] = mapped_column(Boolean, default=False)


class SyntheticQuestionnaireDataset(Base):
    """Isolated test data, never linked to a user or used as medical context."""
    __tablename__ = "synthetic_questionnaire_datasets"

    dataset_key: Mapped[str] = mapped_column(String(100), primary_key=True)
    source_sha256: Mapped[str] = mapped_column(String(64))
    records: Mapped[list] = mapped_column(JSON)
    summary: Mapped[dict] = mapped_column(JSON)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


# Supabase's PostgREST roles must not read uploaded records directly. The API
# exposes aggregates only. PostgreSQL table owners retain backend access.
event.listen(
    SyntheticQuestionnaireDataset.__table__, "after_create",
    DDL("ALTER TABLE synthetic_questionnaire_datasets ENABLE ROW LEVEL SECURITY").execute_if(dialect="postgresql"),
)
