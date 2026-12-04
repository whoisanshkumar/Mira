# Mira 💜

**An empathetic, AI-powered lifelong health, education & safety companion for women.**

Evolved from a data analytics initiative into a comprehensive FemTech platform supporting girls and
women from the onset of puberty and early sex education through to menopause — combining proactive
emotional AI, verified telehealth, clinic discovery, and real-time emergency safety.

## The five core app pillars

| # | Pillar | What it does | Strategic role |
|---|--------|--------------|----------------|
| 1 | **AI Avatar Companion** (Home) | Customizable 2D/3D avatar conversing in comforting, empathetic language tailored to mood swings and emotional states | Primary daily engagement hook, strict privacy |
| 2 | **EdTech & Telehealth Hub** (Learn) | Short-form reels from verified gynecologists + 1-on-1 paid consultation booking | Core monetization engine |
| 3 | **Geolocation Directory** (Map) | Interactive map of nearby gynecologists/clinics with reviews & "Mira Verified" badges | Immediate offline medical utility |
| 4 | **Safety & Emergency Hub** (SOS) | Live location sharing, audio recording, harassment reporting, and an "SOS Pad Button" for urgent sanitary supplies | High-impact safety net |
| 5 | **Personal Profile Dashboard** (You) | Period/cycle tracker, symptom logs, medical history — feeding live cycle context to the Home AI | Proactive, unprompted care |

## Repository layout

```
mira/
├── backend/      FastAPI + SQLAlchemy API — auth, chat (LLM), cycle analytics,
│                 clinics, SOS, consultations, reels. SQLite dev / PostgreSQL prod.
├── mobile/       React Native (Expo SDK 58) app — expo-router tabs, the production client.
├── web-demo/     Vite + React clickable prototype of the mobile app (live preview).
├── docker-compose.yml   PostgreSQL + API + web for production-parity runs.
└── docs/
    └── Mira Startup & Tech Stack Overview.pdf   Original blueprint.
```

## Quick start (web demo — what's running now)

```bash
# 1. backend (port 8000)
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --port 8000

# 2. web demo (port 5173, proxies /api → :8000)
cd ../web-demo
npm install && npm run dev
```

Open http://localhost:5173 — demo login is automatic (`demo@mira.app / mira1234`).

## Live deployment (Vercel + Supabase)

MIRA runs 24/7 from this repo:

| Piece | Where | Notes |
|-------|-------|-------|
| **Web demo** | `mira-web-whoisanshkumars-projects.vercel.app` (Vercel project `mira-web`) | Vite build from `web-demo/`, talks to the API via `VITE_API_URL` |
| **API** | `mira-api-whoisanshkumars-projects.vercel.app` (Vercel project `mira-api`) | FastAPI serverless functions from `backend/`, auto-detected by Vercel, pinned to Mumbai (`bom1`) |
| **Database** | Supabase project `Mira` (`kjfdayvynoiqdzrlikcb`, Mumbai `ap-south-1`) | PostgreSQL via the session pooler; schema + demo seed are created automatically on first cold start |

Environment lives in the Vercel project settings (`DATABASE_URL`, `SECRET_KEY`,
`CORS_ORIGINS`, `CORS_ORIGIN_REGEX`, `VITE_API_URL`) — nothing secret is committed.
Redeploys happen via the Vercel dashboard/API from any branch; the API's Swagger docs
are at `/docs` on the API URL.

> Note: Vercel's team-default **Deployment Protection** (SSO login wall) applies to
> these projects. To share the demo publicly, set Deployment Protection → **Disabled**
> for both projects in their Vercel settings, or add a custom domain.


## Enabling the real LLM (GPT-4o / Claude)

The empathy engine (`backend/app/services/llm.py`) uses a real LLM when a key is present, and a
built-in high-quality empathetic mock otherwise — the rest of the app is identical.

```bash
cd backend
cp .env.example .env
# then add ONE of:
echo "OPENAI_API_KEY=sk-..." >> .env
# or
echo "ANTHROPIC_API_KEY=sk-ant-..." >> .env
```

Restart the backend — the Home chat switches to the real model automatically
(`GET /api/health` reports `llm_engine: openai | anthropic | mock`).

Both engines share the same **system prompt**: Mira's persona + live cycle context
(day/phase/fertile window/recent symptoms & moods) + strict medical safety guardrails
(no diagnosis, red-flag escalation, SOS nudge, <120-word warm replies).

## Production tech stack (from the blueprint)

| Layer | Technologies |
|-------|-------------|
| Mobile frontend | React Native (Expo), NativeWind, Rive / Ready Player Me, Mux |
| AI & empathy engine | GPT-4o / Claude (HIPAA/BAA), LangGraph, pgvector, ElevenLabs |
| Backend & telehealth | Python (FastAPI), PostgreSQL, Redis, 100ms / Agora, Razorpay / Stripe |
| Maps & SOS hub | Google Maps Platform, PostGIS, Socket.io, Twilio SMS / WhatsApp |
| Security & privacy | AES-256 & TLS 1.3, Clerk / Auth0 (biometric lock), AWS region-locked |

Compliance targets: **DPDP Act, HIPAA, GDPR** — field-level encryption for cycle/chat logs.

## Phased rollout roadmap

- **Phase 1 — MVP (8–10 weeks)** ✅ *this repo*: RN app, FastAPI + PostgreSQL, avatar +
  LLM cycle context, profile cycle tracker, physical safety SOS alerts.
- **Phase 2 — Monetization & Directory**: gynecologist verification portal, Mux reel feed,
  100ms telehealth video, Razorpay/Stripe payouts, clinic map directory.
- **Phase 3 — Scale & Community**: real-time voice/lip-sync avatar, predictive
  menopause/cycle analytics, peer-to-peer + rapid-commerce SOS Pad network.

## API surface

`POST /api/auth/register|login` · `GET /api/auth/me` ·
`GET|POST /api/cycle/logs` · `GET /api/cycle/predictions` · `GET /api/cycle/context` ·
`GET|POST /api/chat` · `GET /api/clinics?lat&lng` ·
`POST /api/sos` · `GET /api/sos/alerts` · `PATCH /api/sos/alerts/{id}/resolve` ·
`GET|POST|DELETE /api/sos/contacts` · `GET /api/reels` ·
`GET|POST /api/consultations` · `GET /api/health`
