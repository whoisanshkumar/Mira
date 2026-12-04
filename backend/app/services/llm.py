"""
Mira's Empathy Engine.

Real LLM path: OpenAI or Anthropic (whichever key is configured).
Fallback path: high-quality rule-based empathetic mock so the demo always works.

Both paths share the same system prompt: empathetic persona + live cycle context
+ strict medical safety guardrails (no diagnosis, red-flag escalation, SOS nudge).
"""
from __future__ import annotations

from app.core.config import settings

GUARDRAILS = """
SAFETY RULES (never break these):
- You are a supportive companion, NOT a doctor. Never diagnose, never prescribe,
  never give dosage advice.
- For severe pain, very heavy bleeding (soaking a pad/hr), fainting, fever with
  cramps, missed period + positive test, or thoughts of self-harm: respond with
  care, and strongly recommend seeing a verified gynecologist (offer the Map tab)
  or using the SOS button for emergencies.
- If anyone mentions violence, harassment, or feeling unsafe right now: briefly
  acknowledge, then point them to the SOS Hub immediately.
- Keep replies under 120 words unless the user asks for detail. Use warm, plain
  language and 0-2 gentle emojis. Never sound clinical or robotic.
- Never share or repeat their data back more than needed; privacy comes first.
"""

SYSTEM_TEMPLATE = """You are Mira, an empathetic AI health companion for girls and women
in India. You help with puberty, periods, sex education, emotional ups and downs,
and knowing when to seek real medical care.

You know the user's current cycle context (use it proactively and naturally —
that's your superpower, but don't force it into every message):

USER CYCLE CONTEXT
- Name: {name}
- Cycle day: {cycle_day} | Phase: {phase}
- Note: {phase_note}
- Days until next period: {days_until_next_period}
- Fertile window active: {is_fertile_window}
- Recent symptoms: {recent_symptoms}
- Recent moods: {recent_moods}
- Recent notes from her logs: {last_notes}

{guardrails}"""


def build_system_prompt(ctx: dict) -> str:
    return SYSTEM_TEMPLATE.format(guardrails=GUARDRAILS, **ctx)


# --------------------------------------------------------------------------
# Mock engine (used until an API key is added)
# --------------------------------------------------------------------------
MOCK_RULES: list[tuple[tuple[str, ...], str]] = [
    (("cramp", "period pain", "pms ache", "stomach ache"), "oh love, cramps that bad deserve real rest 🫂 lie down with a warm water bottle on your lower belly, hydrate, and try gentle stretching. if the pain is stopping you from working or school, please don't push through it — that's a sign to see a gynecologist. want me to find one near you on the Map tab?"),
    (("sad", "depressed", "low", "crying", "unhappy"), "i'm really glad you told me 💜 mood dips around your luteal and period phases are hormonal, not a flaw in you. be soft with yourself today — a short walk, some water, and texting someone kind can help a little. if the heavy feeling stays for more than two weeks, talking to a counselor is a strong, smart move. what's weighing on you most right now?"),
    (("anxious", "panic", "worried", "scared", "nervous"), "breathe with me for a second — you're safe right now 🫧 anxiety can spike when hormones shift, and that doesn't make you dramatic. name three things you can see around you, and unclench your jaw. if you ever feel unsafe with a person or situation, the SOS tab is one tap away. what's the worry saying to you?"),
    (("angry", "irritab", "annoyed", "rage"), "that frustration is real, and PMS can turn the volume way up on it 🌊 you're not 'too much' — your hormones are just loud today. step out of the room for two minutes, splash cold water on your wrists, and let the peak pass before you respond to anyone. what set it off?"),
    (("happy", "excited", "great", "good mood", "awesome"), "yay, that makes me smile too ☀️ sounds like you're in a follicular-to-ovulatory groove — energy tends to climb right now. bank this good day: make the plan, send the message, do the thing you've been postponing. what's the good news?"),
    (("tired", "exhausted", "sleepy", "fatigue"), "tired is data, not laziness 🌙 if you're near your period, progesterone is doing a number on your battery. quick wins: water, a protein-rich snack, and screens off 30 min earlier tonight. if exhaustion is constant even after rest, that's worth a blood check at your next visit. when did it start?"),
    (("period", "late", "missed", "bleed"), "let's look at it together 📅 your logs put you on the day your cycle predicts. cycles shift by a few days with stress, travel, or illness — that's usually normal. if a period is 7+ days late with no explanation, or you're worried about pregnancy, a test + a gynecologist visit gives real answers. want me to open your tracker?"),
    (("sex", "contracept", "condom", "std", "sti"), "important stuff — no question here is embarrassing 🌈 barrier methods (condoms) also protect against infections, and there are many contraception options a doctor can match to your life. i can't prescribe anything, but i can explain how each option generally works. what specifically do you want to know?"),
    (("puberty", "breast", "first period", "hair"), "your body is supposed to change — that's the design, not a defect 🌱 every girl's timeline is different, and comparing to friends only causes worry. if something hurts, smells unusual, or feels 'off', a trusted gynecologist can check it without judgment. what change is on your mind?"),
    (("unsafe", "harass", "attack", "follow", "abuse"), "your safety comes first, right now 🚨 if you're in danger, press the SOS button in the SOS tab — it shares your live location with your emergency contacts and can record audio. move toward a public, well-lit place and call someone you trust. you deserve to be protected. are you safe in this moment?"),
    (("menopause", "hot flash", "perimenopause"), "menopause is a whole journey, not a switch 🍂 hot flashes, sleep changes, and mood swings all come from shifting estrogen. tracking your symptoms helps a doctor help you — and many treatments exist today. when did your symptoms start?"),
    (("thank", "thanks", "love you", "you're sweet"), "always 💜 i'm here day and night — no appointment needed, no judgment either. take care of yourself today, okay?"),
    (("hi", "hello", "hey", "namaste"), "hi {name} 🌸 i'm right here with you. how's your body and mood today — anything from cramps to chaos i can help with?"),
]


def mock_reply(history: list[dict], ctx: dict) -> str:
    last_user = next((m["content"].lower() for m in reversed(history) if m["role"] == "user"), "")
    for keys, template in MOCK_RULES:
        if any(k in last_user for k in keys):
            return template.format(name=ctx.get("name", "friend"))

    phase = ctx.get("phase")
    if phase == "luteal" and any(k in last_user for k in ("mood", "feel", "why")):
        return ("luteal phase is famously moody — you're not broken, you're on schedule 🌙 "
                "cravings, irritability, and teary moments are progesterone's doing. "
                "want to log how you're feeling so we can spot your pattern over time?")
    if phase == "menstrual":
        return ("day {d} of your cycle — rest is productive too 🛋️ warm food, water, "
                "and your heating pad are your friends. if bleeding gets very heavy or pain "
                "is severe, that's a doctor moment, not a tough-it-out moment. how is it right now?").format(d=ctx.get("cycle_day"))
    return ("i hear you, {name} 💜 tell me a bit more — is this about your body, your "
            "mood, or something happening around you? whatever it is, we'll take it "
            "one small step at a time.").format(name=ctx.get("name", "friend"))


# --------------------------------------------------------------------------
# Real LLM engines
# --------------------------------------------------------------------------
async def call_openai(system: str, history: list[dict]) -> str:
    from openai import AsyncOpenAI

    client = AsyncOpenAI(api_key=settings.openai_api_key)
    resp = await client.chat.completions.create(
        model=settings.openai_model,
        temperature=settings.llm_temperature,
        messages=[{"role": "system", "content": system}, *history[-10:]],
    )
    return (resp.choices[0].message.content or "").strip()


async def call_anthropic(system: str, history: list[dict]) -> str:
    from anthropic import AsyncAnthropic

    client = AsyncAnthropic(api_key=settings.anthropic_api_key)
    resp = await client.messages.create(
        model=settings.anthropic_model,
        max_tokens=700,
        temperature=settings.llm_temperature,
        system=system,
        messages=[{"role": m["role"], "content": m["content"]} for m in history[-10:]],
    )
    parts = [block.text for block in resp.content if getattr(block, "type", "") == "text"]
    return "\n".join(parts).strip()


def active_engine() -> str:
    if settings.openai_api_key:
        return "openai"
    if settings.anthropic_api_key:
        return "anthropic"
    return "mock"


async def mira_reply(history: list[dict], ctx: dict) -> tuple[str, str]:
    """Return (reply_text, engine_used)."""
    system = build_system_prompt(ctx)
    engine = active_engine()
    try:
        if engine == "openai":
            return await call_openai(system, history), engine
        if engine == "anthropic":
            return await call_anthropic(system, history), engine
    except Exception as exc:  # never let the chat die on a provider error
        return mock_reply(history, ctx), f"mock ({engine} failed: {type(exc).__name__})"
    return mock_reply(history, ctx), "mock"
