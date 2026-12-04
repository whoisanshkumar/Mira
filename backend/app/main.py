from contextlib import asynccontextmanager

import fastapi
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import routes_auth, routes_chat, routes_clinics, routes_consults, routes_cycle, routes_sos
from app.core.config import settings
from app.db.session import Base, SessionLocal, ensure_schema, engine
from app.seed import seed


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_schema(engine)
    with SessionLocal() as db:
        seed(db)
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    lifespan=lifespan,
    # FastAPI's built-in OpenTelemetry instrumentation crashes with
    # opentelemetry-api 1.46 (get_logger signature change, pulled in by the
    # anthropic SDK) — we don't use it, so switch every piece off. Guarded for
    # older FastAPI versions that don't accept the `telemetry` kwarg.
    **(
        {"telemetry": {"tracing": False, "metrics": False, "logs": False, "operation_spans": False}}
        if int(fastapi.__version__.split(".")[1]) >= 163
        else {}
    ),
)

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
