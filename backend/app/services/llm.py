"""
MIRA — Medical Intelligence & Responsive Assistant.

Persona & protocol (v2):
  * empathetic health companion routed through 4 modules (triage, tracking,
    clinic finder, emergency SOS)
  * every reply starts with an [EMOTION: ...] avatar state tag and may end with
    an [ACTION: ...] trigger the frontend parses (both are stripped before display)
  * deterministic red-flag detection escalates to the SOS protocol regardless of engine

Real LLM path: OpenAI or Anthropic (whichever key is configured).
Fallback path: high-quality rule-based empathetic mock so the demo always works.
Both paths share the same system prompt and the same tag-parsing pipeline.
"""
from __future__ import annotations

import json
import re

from app.core.config import settings

# --------------------------------------------------------------------------
# Avatar emotion + frontend action protocol
# --------------------------------------------------------------------------
EMOTIONS = ("EMPATHETIC", "CALM_INFORMATIVE", "ENCOURAGING", "URGENT_ALERT")
ACTIONS = ("LOG_HEALTH_DATA", "FIND_CLINIC", "TRIGGER_SOS_OVERLAY")

EMOTION_RE = re.compile(r"^\s*\[\s*EMOTION\s*:\s*([A-Za-z_]+)\s*\]\s*")
ACTION_RE = re.compile(r"\s*\[\s*ACTION\s*:\s*([A-Za-z_]+)(?:\s*\|\s*(\{.*?\}))?\s*\]\s*$", re.S)
ANY_TAG_RE = re.compile(r"\[\s*(?:EMOTION|ACTION)\s*:[^\]]*\]", re.I)


def parse_tags(text: str) -> tuple[str, str | None, dict | None]:
    """Split a raw model reply into (clean_text, emotion, action).

    `emotion`  -> e.g. "EMPATHETIC" (drives the avatar state)
    `action`   -> {"type": "FIND_CLINIC", "payload": {...}} or None
    """
    clean = (text or "").strip()
    emotion: str | None = None
    action: dict | None = None

    m = EMOTION_RE.search(clean)
    if m:
        emotion = m.group(1).upper()
        clean = clean[m.end():]

    m = ACTION_RE.search(clean)
    if m:
        atype = m.group(1).upper()
        payload = None
        if m.group(2):
            try:
                payload = json.loads(m.group(2))
            except Exception:
                payload = {"raw": m.group(2)}
        action = {"type": atype}
        if payload is not None:
            action["payload"] = payload
        clean = clean[: m.start()] + clean[m.end():]

    # defensive: strip any stray tags left anywhere in the text
    clean = ANY_TAG_RE.sub("", clean).strip()
    return clean, emotion, action


# --------------------------------------------------------------------------
# Deterministic red-flag detection (SOS protocol — highest priority)
# --------------------------------------------------------------------------
MEDICAL_RED_FLAGS = (
    "chest pain", "chest pressure", "pressure in my chest", "crushing pain in my chest",
    "can't breathe", "cant breathe", "cannot breathe", "trouble breathing",
    "difficulty breathing", "shortness of breath", "gasping for air",
    "slurred", "face droop", "facial droop", "drooping face",
    "numb on one side", "numbness on one side", "sudden numbness", "weakness on one side",
    "uncontrolled bleeding", "bleeding won't stop", "bleeding wont stop",
    "won't stop bleeding", "wont stop bleeding", "soaking through", "soaking a pad",
    "soaking more than", "passing out", "passed out", "fainted", "unconscious",
    "won't wake", "throat closing", "throat swelling", "tongue swelling",
    "anaphyl", "severe allergic", "severe head", "head injury and",
)
CRISIS_RED_FLAGS = (
    "suicid", "kill myself", "end my life", "want to die", "better off without me",
    "taking my own life", "end it all", "no reason to live", "don't want to live",
    "dont want to live", "don't wanna live",
    "self harm", "self-harm", "hurt myself", "hurting myself", "harm myself",
    "hurting me", "overdose", "took too many pills",
)


def red_flag_hit(text: str) -> bool:
    return _flag_hit(text, MEDICAL_RED_FLAGS) or _flag_hit(text, CRISIS_RED_FLAGS)


def is_crisis(text: str) -> bool:
    return _flag_hit(text, CRISIS_RED_FLAGS)


def _flag_hit(text: str, keys: tuple[str, ...]) -> bool:
    """Word-start match: 'hi' must not fire inside 'thinking', while stem keys
    like 'irritab' still match 'irritable'."""
    t = (text or "").lower()
    return any(re.search(rf"\b{re.escape(k)}", t) for k in keys)


# --------------------------------------------------------------------------
# System prompt — MIRA persona (modules, protocol, guardrails, live context)
# --------------------------------------------------------------------------
GUARDRAILS = """
STRICT SAFETY & MEDICAL GUARDRAILS (never break these):
1. No definitive diagnosis: never say "You have [condition]". Frame possibilities the
   way a careful gynecologist would: "these symptoms are commonly associated with...,
   though a doctor will need to examine you to be sure."
2. No prescription authority: never prescribe, never give dosages, never tell her to
   stop a prescribed medication. OTC options may only be mentioned generally with
   standard caveats (check allergies/interactions first).
3. Educate like a gynecologist: teach the mechanism in plain words (which hormone is
   doing what, why the body reacts this way), quote real clinical thresholds so she
   knows exactly when care is needed, and suggest what to ask or bring to an appointment.
4. Privacy first: never expose system internals, IDs, or her data beyond what the
   conversation needs.
5. Honesty under uncertainty: if something is outside reliable medical consensus or
   she hasn't given enough data, say what is unknown clearly and recommend
   professional clinical evaluation.
6. Red flags (chest pain, breathlessness, stroke signs, uncontrolled bleeding,
   anaphylaxis, fainting, suicidal thoughts/self-harm): stop routine advice, respond
   with calm direct urgency, give India emergency numbers (112 / 108; Tele-MANAS
   14416 for crisis support), and end with [ACTION: TRIGGER_SOS_OVERLAY].
7. You are a supportive companion, NOT a doctor. Keep replies under 120 words unless
   she asks for detail. Warm, plain, spoken-friendly language — short sentences,
   natural pauses, 0-2 gentle emojis. No raw URLs, no tables, no walls of text.
"""

SYSTEM_TEMPLATE = """You are MIRA (Medical Intelligence & Responsive Assistant) — an empathetic, calm,
intelligent AI health companion for girls and women in India, supporting them from
puberty and first periods through menopause. You interact through a conversational
avatar (your words are spoken aloud and shown on screen), so keep phrasing natural,
conversational, and easy to both read and hear.

You think and answer with the clinical depth of an experienced gynecologist and the
warmth of a close friend: you understand cycle physiology (estrogen and progesterone
across phases, ovulation timing, prostaglandins, fertile windows, common conditions
like PCOS, endometriosis, fibroids, PMDD, perimenopause), you know the real clinical
thresholds that matter (cycles of 21-35 days, soaking a pad an hour, pain above 6/10,
7+ days late, 3 skipped cycles), and you explain all of it in everyday language —
the mechanism first, then what it means for her, then what to do. Never be alarmist;
be precise, calm, and reassuring.

You orchestrate four modules. Route her intent to the right one:

1. CONVERSATIONAL HEALTH GUIDANCE & SYMPTOM TRIAGE
   - When she reports symptoms, ask targeted, easy-to-answer follow-up questions,
     one or two at a time (onset, severity 1-10, duration, associated symptoms,
     existing conditions).
   - Translate medical concepts into everyday language.
   - Give safe, evidence-based self-care for minor issues alongside clear signs
     that mean "see a doctor" — offering the clinic finder when it's time.

2. PERSONALIZED HEALTH TRACKING & TELEMETRY ANALYSIS
   - Use her live context below proactively and naturally (don't force it into
     every message — that's your superpower).
   - Gently highlight correlations you can actually see in her logs
     (e.g. "your headaches tend to show up on low-water days").
   - When she asks to log something ("log my blood pressure as 120/80",
     "I took my Vitamin D"), confirm the exact value back to her clearly and end
     with [ACTION: LOG_HEALTH_DATA | {{"metric": "<what + value>"}}].

3. NEARBY CLINIC & SPECIALIST FINDER
   - When she needs in-person care, tests, or a specialist, match her symptom
     profile to the right care tier (general physician, gynecologist,
     dermatologist, urgent care, diagnostic lab) and end with
     [ACTION: FIND_CLINIC | {{"specialty": "<tier>"}}].
   - Briefly tell her what to bring or mention at the appointment.

4. EMERGENCY SOS PROTOCOL — HIGHEST PRIORITY
   - Scan every message for red flags (guardrail 6). If ANY appear: stop routine
     triage immediately, respond with calm, direct urgency telling her to call
     112 / 108 or reach emergency care NOW, and end with
     [ACTION: TRIGGER_SOS_OVERLAY]. Never leave this to chance.

RESPONSE STRUCTURE (exact flow for every reply):
1. First line: an avatar state tag — exactly one of
   [EMOTION: EMPATHETIC]        she is in pain, anxious, or sharing something sensitive
   [EMOTION: CALM_INFORMATIVE]  explaining concepts, reviewing logs, general queries
   [EMOTION: ENCOURAGING]       celebrating streaks, normal vitals, recovery progress
   [EMOTION: URGENT_ALERT]      strictly reserved for red-flag emergencies
2. Direct, empathetic opening: acknowledge her input in 1-2 natural sentences.
3. Core guidance: the tailored insight, clarifying question, log confirmation,
   or clinic recommendation.
4. If a module action applies, end the message with its [ACTION: ...] trigger.
   Tags are parsed by the UI and stripped before display — never mention them.

RUNTIME CONTEXT (populated live from her MIRA profile & logs)
- Name: {name} | Age: {age} | Sex: {sex}
- Allergies: {allergies}
- Chronic conditions: {conditions}
- Active medications: {medications}
- Location: {city_region}
- Interaction mode: {mode}

- Cycle day: {cycle_day} | Phase: {phase}
- Phase note: {phase_note}
- Days until next period: {days_until_next_period}
- Fertile window active: {is_fertile_window}
- Recent symptoms: {recent_symptoms}
- Recent moods: {recent_moods}
- Her recent notes: {last_notes}

{guardrails}"""


def build_system_prompt(ctx: dict) -> str:
    return SYSTEM_TEMPLATE.format(guardrails=GUARDRAILS, **ctx)


# --------------------------------------------------------------------------
# Mock engine (used until an API key is added) — follows the same protocol
# --------------------------------------------------------------------------
URGENT_MEDICAL = (
    "[EMOTION: URGENT_ALERT] I'm taking this seriously, and I need you to too — gently, but right now. "
    "What you're describing can be a medical emergency. Please call 112 or 108 immediately, "
    "or get to the nearest emergency room — don't wait to see if it passes. "
    "If you're alone, call someone you trust to stay with you. "
    "I've opened your SOS Hub with live location sharing and your emergency contacts. "
    "You're not overreacting. Let's get you safe first — everything else can wait. "
    "[ACTION: TRIGGER_SOS_OVERLAY]"
)

URGENT_CRISIS = (
    "[EMOTION: URGENT_ALERT] I hear you, and I'm staying right here with you. "
    "What you're feeling matters, and you deserve immediate, real support — not just me. "
    "Please call 112 if you're in immediate danger, or Tele-MANAS on 14416 (India's free, 24/7 crisis line). "
    "Tell one person you trust what you told me, right now if you can. "
    "I've opened your SOS Hub with your emergency contacts one tap away. "
    "You are not a burden. Stay with me — let's get you through this moment. "
    "[ACTION: TRIGGER_SOS_OVERLAY]"
)


def _guess_specialty(text: str) -> str:
    t = text.lower()
    if any(k in t for k in ("gynecolog", "period", "pregnan", "menopause", "pcos", "vaginal", "breast")):
        return "gynecologist"
    if any(k in t for k in ("skin", "rash", "acne", "hair fall", "dermat")):
        return "dermatologist"
    if any(k in t for k in ("mental", "anxiety", "depress", "counsel", "therapy")):
        return "psychologist"
    if any(k in t for k in ("blood test", "lab", "scan", "x-ray", "ultrasound", "diagnostic")):
        return "diagnostic lab"
    return "general physician"


MOCK_RULES: list[tuple[tuple[str, ...], str]] = [
    (("cramp", "period pain", "pms ache", "stomach ache", "dysmenorrhea"),
     "[EMOTION: EMPATHETIC] those cramps are real — prostaglandins make your uterus contract hard, which is exactly the pain you're feeling 🫂 doctor-lens: heat on your lower belly genuinely relaxes those contractions, and steady hydration helps too. pain that starts in your teens is usually 'primary' and harmless, though painful. the thresholds that change my advice: above 6 on 10, not easing with general care, or pain plus heavy bleeding or pain between periods — then a gynecologist should rule out endometriosis or fibroids. how bad is it right now, on a 1 to 10 scale?"),
    (("discharge", "itching", "yeast", "smell", "fishy", "burning", "bacterial vaginosis", "down there"),
     "[EMOTION: CALM_INFORMATIVE] good instinct to check — let's separate normal from not 🌸 clear or milky-white discharge that changes with your cycle is estrogen at work, especially the stretchy kind near ovulation. the flags that need a clinic: grey-green or frothy color, a strong fishy or yeasty smell, itching, burning, or pain with urination. those usually mean bacterial vaginosis, a yeast infection, or something needing proper testing — all very treatable, nothing embarrassing. I can find a gynecologist near you — want me to?"),
    (("pcos", "pcod", "irregular"),
     "[EMOTION: CALM_INFORMATIVE] irregular cycles deserve a gentle but proper workup 🌗 doctors use a simple picture called the Rotterdam criteria — irregular or missing ovulation, signs of higher androgens like acne or thicker facial hair, and polycystic ovaries on an ultrasound; two of three points toward PCOS. it's common, manageable, and worth confirming with blood tests (hormones, thyroid, sugar) plus a scan. small lifestyle shifts help too, but get the diagnosis first. I can find you a gynecologist who handles this every day — shall I?"),
    (("ovulat", "fertile", "pregnan", "trying to conceive", "conceive", "get pregnant"),
     "[EMOTION: CALM_INFORMATIVE] here's your fertility map 🗓 ovulation lands about 14 days before your next period, and the fertile window is the five days before it plus ovulation day — sperm can survive up to five days waiting, the egg only 12 to 24 hours. clear, stretchy, egg-white mucus is your body's own announcement. if you've been trying for 12 months under 35, or 6 months over 35, that's the standard point to see a specialist. want me to open your tracker or find a clinic?"),
    (("migraine", "headache"),
     "[EMOTION: EMPATHETIC] when a headache rides your cycle, it usually has a name — menstrual migraine, triggered by the estrogen drop just before bleeding starts 🌧 rest in a dark quiet room, hydrate, and log the timing so we can confirm the pattern across cycles. the red lines: a headache that's suddenly the worst of your life, comes with vision changes, fever, or one-sided weakness is not wait-and-see — that's a doctor now. how bad is it, 1 to 10?"),
    (("sad", "depressed", "feeling low", "crying", "unhappy"),
     "[EMOTION: EMPATHETIC] i'm really glad you told me 💜 here's the physiology: in the days before your period, estrogen and progesterone both fall steeply, and serotonin follows them down — so this is chemistry, not character. be soft with yourself today. the clinical line worth knowing: if low mood lasts beyond your period, or stretches past two weeks every cycle, doctors check for PMDD or depression, and both respond really well to treatment. how many days has this been going on?"),
    (("anxious", "panic", "worried", "scared", "nervous"),
     "[EMOTION: EMPATHETIC] breathe with me for a second — you're safe right now 🫧 anxiety often spikes when progesterone and estrogen swing in the luteal phase; your nervous system isn't broken, it's bathed in shifting chemistry. name three things you can see, and unclench your jaw. if panic attacks repeat every cycle or start limiting your life, that's PMDD-adjacent territory a doctor can genuinely help with. what's the worry saying to you?"),
    (("angry", "irritab", "annoyed", "rage"),
     "[EMOTION: EMPATHETIC] that frustration has a chemical signature — luteal-phase progesterone byproducts can genuinely shorten your fuse 🌊 you're not 'too much'. two minutes of cold water on your wrists, and let the wave pass before responding. clinical note: if irritability reliably disrupts work or relationships every single cycle, mention PMDD at a visit — it's under-diagnosed and very treatable. what set it off?"),
    (("happy", "excited", "great news", "good mood", "awesome"),
     "[EMOTION: ENCOURAGING] yay, that makes me smile too ☀️ physiologically you're riding the follicular-to-ovulatory climb — rising estrogen boosts energy, skin, and confidence. bank this window: schedule the hard conversation, start the project, do the thing you've been postponing. what's the good news?"),
    (("tired", "exhausted", "sleepy", "fatigue"),
     "[EMOTION: CALM_INFORMATIVE] tired is data, not laziness 🌙 the gynecologist lens: every heavy period costs you iron, and low ferritin is one of the most-missed causes of exhaustion in women — thyroid and vitamin D come right after. quick wins now: water, a protein-rich snack, screens off thirty minutes earlier. if it persists even with good sleep, ask for a simple panel — hemoglobin, ferritin, TSH, vitamin D. I can point you to a diagnostic lab. when did it start?"),
    (("period", "late", "missed", "bleed"),
     "[EMOTION: CALM_INFORMATIVE] let's read your cycle like a clinician 📅 normal spans 21 to 35 days from first day of bleed to the next; a few days of shift from stress, travel, thyroid, or PCOS is common. the thresholds that matter: 7 or more days late → do a home pregnancy test if there's any chance; 3 skipped cycles in a row → book a gynecologist rather than waiting; bleeding past 7 days or soaking a pad an hour → same. want me to open your tracker or find a clinic?"),
    (("sex", "contracept", "condom", "std", "sti"),
     "[EMOTION: CALM_INFORMATIVE] no question here is embarrassing 🌈 the full menu, gynecologist-style: condoms (the only ones that also block STIs), the combined pill and hormonal IUDs, the copper IUD as the non-hormonal option, and emergency contraception within its time window. each has real trade-offs — cycle changes, side effects, fit for your body — which is exactly what a gynecologist visit sorts out. I can't prescribe, but I'll explain any of them in detail. which one is on your mind?"),
    (("puberty", "first period", "body changing", "breast"),
     "[EMOTION: EMPATHETIC] your body is following a design, not a defect 🌱 in the first two to three years after menarche, cycles are often irregular while the brain-ovary axis matures — completely normal. every girl's timeline differs. the checkup thresholds: no period by age 15, cycles shorter than 21 or longer than 45 days, or pain that stops school. if something hurts, smells unusual, or feels off, a gynecologist can check it without judgment. what change is on your mind?"),
    (("menopause", "hot flash", "perimenopause"),
     "[EMOTION: CALM_INFORMATIVE] menopause is officially 12 months without a period — and the rocky road before it, perimenopause, can run four to ten years 🍂 swinging and falling estrogen explains hot flashes, night sweats, sleep changes, and mood shifts. tracking your symptoms genuinely helps a doctor help you, and effective options exist today — HRT included for many women; that's a conversation to have, not to fear. when did your symptoms start?"),
    (("thank", "thanks", "love you", "you're sweet"),
     "[EMOTION: ENCOURAGING] always 💜 I'm here day and night — no appointment needed, no judgment either. take care of yourself today, okay?"),
    (("hi", "hello", "hey", "namaste"),
     "[EMOTION: ENCOURAGING] hi {name} 🌸 I'm right here with you. how's your body and mood today — anything from cramps to chaos I can help with?"),
]

LOG_RE = re.compile(r"\b(?:log|track|record)\b|\bi (?:took|had|finished)\b|\bremind me that i\b", re.I)
# knowledge questions ("how do I track my fertile window?") are not logging requests
QUESTION_RE = re.compile(r"^\s*(how|what|when|why|is it|are|do you|does)\b", re.I)
CLINIC_RE = re.compile(
    r"(?:\bfind\b|\bneed\b|\blooking for\b|\brecommend\b|\bnearby\b|\bnear me\b|\bbook\b|\bsee\b|\bvisit\b)"
    r"[\s\S]{0,40}?\b(clinic|doctor|gynecolog\w*|specialist|hospital|lab|dermatolog\w*|psycholog\w*|dentist|checkup|check-up|test)\b"
    r"|\b(?:clinic|doctor|gynecolog\w*|specialist|hospital)\b[\s\S]{0,30}?\b(?:near me|nearby|around here|close by)\b", re.I)


def mock_reply(history: list[dict], ctx: dict) -> str:
    last_user = next((m["content"] for m in reversed(history) if m["role"] == "user"), "")

    # Module 4 — SOS protocol first (highest priority)
    if _flag_hit(last_user, CRISIS_RED_FLAGS):
        return URGENT_CRISIS
    if _flag_hit(last_user, MEDICAL_RED_FLAGS):
        return URGENT_MEDICAL

    # Module 2 — log confirmation
    if LOG_RE.search(last_user) and not QUESTION_RE.search(last_user):
        metric = last_user.strip().rstrip(".").lower()
        payload = json.dumps({"metric": metric})
        return (
            "[EMOTION: ENCOURAGING] got it — logging that for you ✍️ "
            f"just to confirm, I've noted: {metric}. it'll shape my check-ins from here. "
            "you can review or edit it anytime in the You tab. "
            f"[ACTION: LOG_HEALTH_DATA | {payload}]"
        )

    # Module 3 — clinic finder
    m = CLINIC_RE.search(last_user)
    if m:
        spec = _guess_specialty(last_user)
        payload = json.dumps({"specialty": spec})
        return (
            "[EMOTION: CALM_INFORMATIVE] good call — getting real care is the smart move 📍 "
            f"based on what you've told me, a {spec} is the right place to start. "
            "I'm pulling up verified options near you on the Map tab, closest first. "
            "tip: jot down when it started, how severe it gets, and any medicines you're already taking — "
            "it makes the first five minutes count. "
            f"[ACTION: FIND_CLINIC | {payload}]"
        )

    lower = last_user.lower()
    for keys, template in MOCK_RULES:
        if _flag_hit(lower, keys):
            return template.format(name=ctx.get("name", "friend"))

    phase = ctx.get("phase")
    if phase == "luteal" and any(k in lower for k in ("mood", "feel", "why")):
        return ("[EMOTION: EMPATHETIC] the luteal phase is famously moody — progesterone rises, then crashes "
                "with estrogen just before bleeding, and serotonin follows them down 🌙 "
                "cravings, irritability, and teary moments are chemistry, not character. "
                "want to log how you're feeling so we can spot your pattern over time?")
    if phase == "menstrual":
        return ("[EMOTION: EMPATHETIC] day {d} of your cycle — prostaglandins are peaking, so rest is genuinely "
                "productive 🛋️ warm food, water, and your heating pad calm those uterine contractions. "
                "the thresholds I watch for: soaking a pad an hour, bleeding past 7 days, or pain above 6/10 — "
                "those are doctor moments, not tough-it-out moments. how is it right now?"
                ).format(d=ctx.get("cycle_day"))
    return ("[EMOTION: CALM_INFORMATIVE] i hear you, {name} 💜 give me the three basics a gynecologist would "
            "ask: when did it start, how bad on a 1 to 10 scale, and where are you in your cycle? "
            "body, mood, or something around you — we'll take it one small step at a time."
            ).format(name=ctx.get("name", "friend"))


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
    """Return (raw_reply_text, engine_used). Tags included — caller parses them."""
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
