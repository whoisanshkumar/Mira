from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import ChatMessage, CycleLog, User
from app.schemas.schemas import ChatIn, ChatMessageOut, ChatOut
from app.services import cycle as cycle_service
from app.services.llm import mira_reply, parse_tags, red_flag_hit

router = APIRouter(prefix="/chat", tags=["chat"])


@router.get("/history", response_model=list[ChatMessageOut])
def history(user: User = Depends(get_current_user), db: Session = Depends(get_db), limit: int = 50):
    rows = db.scalars(
        select(ChatMessage)
        .where(ChatMessage.user_id == user.id)
        .order_by(ChatMessage.created_at.desc())
        .limit(limit)
    ).all()
    return list(reversed(rows))


@router.post("", response_model=ChatOut)
async def chat(body: ChatIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user_msg = ChatMessage(user_id=user.id, role="user", content=body.message.strip())
    db.add(user_msg)
    db.commit()

    # build live cycle context
    cutoff = date.today() - timedelta(days=30)
    logs = db.scalars(
        select(CycleLog).where(CycleLog.user_id == user.id, CycleLog.logged_on >= cutoff)
    ).all()
    last_start = cycle_service.last_period_start(logs)
    pred = cycle_service.predict(last_start)
    ctx = cycle_service.context_summary(pred, logs, user.name)
    # runtime profile context (MIRA persona spec)
    ctx.update({
        "age": user.age if user.age is not None else "not shared",
        "sex": user.sex if user.sex else "not shared",
        "allergies": user.allergies or ["none recorded"],
        "conditions": user.conditions or ["none recorded"],
        "medications": user.medications or ["none recorded"],
        "city_region": "not shared",
        "mode": "TEXT_CHAT",
    })

    # open conversation history for the model
    prior = db.scalars(
        select(ChatMessage)
        .where(ChatMessage.user_id == user.id)
        .order_by(ChatMessage.created_at.desc())
        .limit(12)
    ).all()
    history_msgs = [
        {"role": m.role, "content": m.content} for m in reversed(list(prior))
    ]

    raw_reply, engine = await mira_reply(history_msgs, ctx)
    reply_text, emotion, action = parse_tags(raw_reply)

    # deterministic safety net: a red flag always escalates, whatever the engine returned
    if red_flag_hit(body.message):
        emotion = "URGENT_ALERT"
        action = {"type": "TRIGGER_SOS_OVERLAY"}

    db.add(ChatMessage(user_id=user.id, role="assistant", content=reply_text))
    db.commit()

    return ChatOut(reply=reply_text, engine=engine, context_used=ctx,
                   emotion=emotion, action=action)
