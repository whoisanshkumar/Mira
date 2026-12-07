"""Opt-in relay for preview gateways that discard browser auth headers/cookies.

The signed access token remains required and is forwarded only to the local ASGI
app, never to an arbitrary host. Do not enable request-body logging when enabled.
"""
import re
from typing import Any, Literal

import httpx
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field

from app.core.config import settings

router = APIRouter(tags=["preview relay"])
ALLOWED = {
    "GET": re.compile(r"/(?:auth/me|chat/history|datasets/(?:gyn/status|fedcycle-summary|pcos-research-summary|synthetic-questionnaire)|cycle/(?:logs|predictions|context)|sos/(?:contacts|alerts)|consultations|reels|clinics)"),
    "POST": re.compile(r"/(?:chat(?:/stream)?|cycle/(?:logs|import(?:/preview)?)|sos(?:/contacts)?|consultations)"),
    "PATCH": re.compile(r"/(?:auth/me|sos/alerts/[0-9]+/resolve)"),
    "DELETE": re.compile(r"/(?:cycle/logs|sos/contacts)/[0-9]+"),
}


class RelayIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(min_length=1, max_length=4096, repr=False)
    method: Literal["GET", "POST", "PATCH", "DELETE"]
    path: str = Field(min_length=1, max_length=120)
    body: dict[str, Any] | None = None


@router.post("/_preview-relay")
async def preview_relay(body: RelayIn, request: Request):
    if not settings.preview_body_auth_enabled:
        raise HTTPException(404, "Not found")
    if not ALLOWED[body.method].fullmatch(body.path):
        raise HTTPException(400, "Unsupported preview request")
    # Only synthesize an authorization header: all ordinary endpoint checks and
    # user ownership protections still execute inside the same ASGI app.
    transport = httpx.ASGITransport(app=request.app)
    async with httpx.AsyncClient(transport=transport, base_url="http://internal") as client:
        response = await client.request(body.method, "/api" + body.path,
            headers={"Authorization": "Bearer " + body.token}, json=body.body)
    return Response(content=response.content, status_code=response.status_code,
                    media_type=response.headers.get("content-type"),
                    headers={"Cache-Control": "no-store"})
