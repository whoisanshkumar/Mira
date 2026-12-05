from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings


def _normalize_database_url(url: str) -> str:
    """Accept postgres:// / postgresql:// URLs (Supabase/Heroku style) and route
    them through the psycopg2 driver, which SQLAlchemy needs spelled out."""
    if url.startswith("postgres://"):
        return "postgresql+psycopg2://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg2://" + url[len("postgresql://"):]
    return url


DATABASE_URL = _normalize_database_url(settings.database_url)

if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
else:
    # Serverless-friendly Postgres (Supabase pooler): keep the pool small,
    # recycle connections before the gateway's idle timeout, and drop dead ones.
    engine = create_engine(DATABASE_URL, pool_pre_ping=True, pool_recycle=240, pool_size=3, max_overflow=5)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def ensure_schema(engine) -> None:
    """Lightweight column migration for fields added after first release.

    Base.metadata.create_all only creates missing *tables*, so columns we add to
    existing tables later are patched here (works on SQLite and PostgreSQL).
    """
    from sqlalchemy import inspect, text

    insp = inspect(engine)
    tables = insp.get_table_names()
    # Ensure the synthetic dataset is not exposed through Supabase REST.
    # No public policies are installed; the API database owner can read it.
    if engine.dialect.name == "postgresql" and "synthetic_questionnaire_datasets" in tables:
        with engine.begin() as conn:
            conn.execute(text("ALTER TABLE synthetic_questionnaire_datasets ENABLE ROW LEVEL SECURITY"))
    if "chat_messages" in tables:
        chat_columns = {c["name"] for c in insp.get_columns("chat_messages")}
        if "policy_version" not in chat_columns:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE chat_messages ADD COLUMN policy_version VARCHAR(30)"))
    if "users" not in tables:
        return
    existing = {c["name"] for c in insp.get_columns("users")}
    additions = {
        "age": "ALTER TABLE users ADD COLUMN age INTEGER",
        "sex": "ALTER TABLE users ADD COLUMN sex VARCHAR(20)",
        "allergies": "ALTER TABLE users ADD COLUMN allergies JSON",
        "conditions": "ALTER TABLE users ADD COLUMN conditions JSON",
        "medications": "ALTER TABLE users ADD COLUMN medications JSON",
    }
    with engine.begin() as conn:
        for col, ddl in additions.items():
            if col not in existing:
                conn.execute(text(ddl))
        # Legacy rows predate the JSON columns. Keep response schemas valid.
        for col in ("allergies", "conditions", "medications"):
            conn.execute(text(f"UPDATE users SET {col} = '[]' WHERE {col} IS NULL"))


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
