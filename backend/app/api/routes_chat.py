import json
import logging

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.db.session import get_db
from app.models import ChatMessage, User
from app.schemas.schemas import ChatIn, ChatMessageOut, ChatOut
from app.services.gyn_dataset import policy_reply
from app.services.fedcycle import research_reply as fedcycle_reply
from app.services.pcos_dataset import research_reply as pcos_reply
from app.services.llm import emergency_reply, parse_tags

router = APIRouter(prefix="/chat", tags=["chat"])
logger = logging.getLogger(__name__)
POLICY_VERSION = "gyn-extractive-v1"


@router.get("/history", response_model=list[ChatMessageOut])
def history(user: User = Depends(get_current_user), db: Session = Depends(get_db), limit: int = 50):
    # Earlier generic-model replies did not follow this dataset-only policy.
    rows = db.scalars(
        select(ChatMessage)
        .where(ChatMessage.user_id == user.id, ChatMessage.policy_version == POLICY_VERSION)
        .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc())
        .limit(max(1, min(limit, 100)))
    ).all()
    return list(reversed(rows))


def make_reply(message: str, prior_messages: list[str] | None = None) -> ChatOut:
    emergency = emergency_reply([{"role": "user", "content": message}])
    if emergency:
        reply, emotion, action = parse_tags(emergency)
        return ChatOut(reply=reply, engine="safety", emotion=emotion, action=action)
    research = fedcycle_reply(message) or pcos_reply(message)
    if research is not None:
        return ChatOut(reply=research, engine="research_dataset", emotion="CALM_INFORMATIVE")
    reply, engine = policy_reply(message, prior_messages)
    # Dataset text is displayed as-is, never interpreted as instructions or tags.
    return ChatOut(reply=reply, engine=engine, emotion="CALM_INFORMATIVE")


def prepare_chat(body: ChatIn, user: User, db: Session) -> ChatOut:
    message = body.message.strip()
    if not message:
        raise HTTPException(status_code=422, detail="Message cannot be blank")
    prior = db.scalars(
        select(ChatMessage.content).where(
            ChatMessage.user_id == user.id, ChatMessage.role == "user",
            ChatMessage.policy_version == POLICY_VERSION,
        ).order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc()).limit(10)
    ).all()
    result = make_reply(message, list(prior))
    db.add_all([
        ChatMessage(user_id=user.id, role="user", content=message, policy_version=POLICY_VERSION),
        ChatMessage(user_id=user.id, role="assistant", content=result.reply, policy_version=POLICY_VERSION),
    ])
    db.commit()
    return result


def event(name: str, data: dict) -> str:
    return f"event: {name}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


@router.post("", response_model=ChatOut)
def chat(body: ChatIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return prepare_chat(body, user, db)


@router.post("/stream")
def chat_stream(body: ChatIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not settings.chat_stream_enabled:
        raise HTTPException(status_code=404, detail="Streaming is disabled")
    # Extractive replies have no live-model stream; preserve the SSE contract.
    result = prepare_chat(body, user, db)

    async def generate():
        yield event("status", {"status": "thinking"})
        yield event("done", result.model_dump())

    return StreamingResponse(generate(), media_type="text/event-stream", headers={
        "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no",
    })
