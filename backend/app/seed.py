"""Idempotent seed data: demo user, clinics around Mathura, reels, contacts."""
from datetime import date, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import Clinic, CycleLog, EmergencyContact, Reel, User

DEMO_EMAIL = "demo@mira.app"
DEMO_PASSWORD = "mira1234"


def seed(db: Session) -> None:
    # ---- demo user ----
    user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    if user is None:
        user = User(email=DEMO_EMAIL, name="Aanya", password_hash=hash_password(DEMO_PASSWORD))
        db.add(user)
        db.flush()

        # cycle logs: period started 10 days ago, some symptoms since
        start = date.today() - timedelta(days=10)
        db.add(CycleLog(user_id=user.id, logged_on=start, is_period=True, flow="medium",
                        symptoms=["cramps"], mood="tired", notes="First day — cramps were strong in the morning."))
        db.add(CycleLog(user_id=user.id, logged_on=start + timedelta(days=1), is_period=True, flow="heavy",
                        symptoms=["cramps", "fatigue"], mood="moody"))
        db.add(CycleLog(user_id=user.id, logged_on=start + timedelta(days=2), is_period=True, flow="medium",
                        symptoms=["fatigue"], mood="calm"))
        db.add(CycleLog(user_id=user.id, logged_on=date.today() - timedelta(days=4),
                        symptoms=["mild cramps", "bloating"], mood="anxious", notes="Presentation at work — on edge all day."))
        db.add(CycleLog(user_id=user.id, logged_on=date.today() - timedelta(days=1),
                        symptoms=["headache"], mood="happy", notes="Good energy in the evening walk."))

        db.add(EmergencyContact(user_id=user.id, name="Maa", phone="+91 98765 43210", relation="Mother"))
        db.add(EmergencyContact(user_id=user.id, name="Riya", phone="+91 98123 45678", relation="Best friend"))

    # ---- clinics (Mathura / Vrindavan area) ----
    if db.scalar(select(Clinic).limit(1)) is None:
        clinics = [
            Clinic(name="Shree Krishna Women's Hospital", specialty="Gynecology & Obstetrics",
                   address="Governor House Rd, Mathura, UP 281001", lat=27.4924, lng=77.6737,
                   phone="+91 565 242 0101", rating=4.7, review_count=312, verified=False, open_now=True),
            Clinic(name="Vrindavan Care Clinic", specialty="Adolescent & Reproductive Health",
                   address="Bhuteshwar Rd, Vrindavan, Mathura, UP 281121", lat=27.5806, lng=77.7006,
                   phone="+91 565 254 1122", rating=4.5, review_count=148, verified=False, open_now=True),
            Clinic(name="Govardhan Maternity Home", specialty="Maternity & Prenatal Care",
                   address="NH-2, Govardhan, Mathura, UP 281303", lat=27.4975, lng=77.4960,
                   phone="+91 565 260 3344", rating=4.4, review_count=96, verified=False, open_now=False),
            Clinic(name="Mathura Child & Family Clinic", specialty="Pediatrics & Family Medicine",
                   address="Station Rd, Mathura, UP 281001", lat=27.4889, lng=77.6811,
                   phone="+91 565 246 5566", rating=4.3, review_count=210, verified=False, open_now=True),
            Clinic(name="Radha Rani Wellness Centre", specialty="Menopause & Hormonal Health",
                   address="Gokul Rd, Mathura, UP 281001", lat=27.5120, lng=77.6660,
                   phone="+91 565 243 7788", rating=4.8, review_count=74, verified=False, open_now=True),
            Clinic(name="Kosi Primary Health Centre", specialty="Government PHC — Women's Health",
                   address="Kosi Kalan, Mathura, UP 281403", lat=27.7940, lng=77.4380,
                   phone="+91 565 281 9900", rating=4.1, review_count=58, verified=False, open_now=True),
        ]
        db.add_all(clinics)

    # ---- reels ----
    if db.scalar(select(Reel).limit(1)) is None:
        reels = [
            Reel(doctor_name="Dr. Meera Nair", title="Period pain 101: what's normal and what's not",
                 topic="periods", duration_sec=58, views=184000, gradient="rose", verified=False),
            Reel(doctor_name="Dr. Aisha Khan", title="Consent, explained simply — for every age",
                 topic="sex-ed", duration_sec=47, views=326000, gradient="violet", verified=False),
            Reel(doctor_name="Dr. Sanya Kapoor", title="Your first gynecologist visit, step by step",
                 topic="sex-ed", duration_sec=63, views=97000, gradient="peach", verified=False),
            Reel(doctor_name="Dr. Ritika Sharma", title="PMS vs PMDD — when mood swings need care",
                 topic="mental-health", duration_sec=52, views=143000, gradient="mint", verified=False),
            Reel(doctor_name="Dr. Kavita Verma", title="PCOS: the 5 myths doctors hear weekly",
                 topic="periods", duration_sec=71, views=412000, gradient="rose", verified=False),
            Reel(doctor_name="Dr. Neha Iyer", title="Perimenopause — the decade nobody warned you about",
                 topic="menopause", duration_sec=66, views=88000, gradient="violet", verified=False),
        ]
        db.add_all(reels)

    db.commit()
