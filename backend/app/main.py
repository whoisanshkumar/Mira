from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import routes_auth, routes_chat, routes_clinics, routes_consults, routes_cycle, routes_sos
from app.core.config import settings
from app.db.session import Base, SessionLocal, engine
from app.seed import seed


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed(db)
    yield


app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins if origins != ["*"] else ["*"],
    # Optional extra pattern (e.g. Vercel preview URLs: https://.*\.vercel\.app)
    allow_origin_regex=settings.cors_origin_regex or None,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    from app.services.llm import active_engine

    return {"status": "ok", "app": settings.app_name, "llm_engine": active_engine()}


for r in (routes_auth, routes_chat, routes_clinics, routes_consults, routes_cycle, routes_sos):
    app.include_router(r.router, prefix="/api")
