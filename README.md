# Mira 💜

**An empathetic, AI-powered lifelong health, education & safety companion for women.**

Evolved from a data analytics initiative into a comprehensive FemTech platform supporting girls and
women from the onset of puberty and early sex education through to menopause — combining proactive
emotional AI, verified telehealth, clinic discovery, and real-time emergency safety.

## 🌐 Live demo

MIRA is deployed and running 24/7:

| Piece | URL | Source |
|-------|-----|--------|
| **Web demo** | https://mira-web-whoisanshkumars-projects.vercel.app | `web-demo/` → Vercel project `mira-web` |
| **API** | https://mira-api-whoisanshkumars-projects.vercel.app (Swagger docs at `/docs`) | `backend/` → Vercel project `mira-api` |
| **Database** | Supabase project `Mira` (Mumbai `ap-south-1`) | PostgreSQL via the Supabase session pooler |

Demo login is automatic in the web demo (`demo@mira.app / mira1234`), or hit the API directly:

```bash
curl https://mira-api-whoisanshkumars-projects.vercel.app/api/health
```

> **Heads-up:** Vercel's team-default **Deployment Protection** (SSO login wall) applies to these
> projects. To share them publicly, set *Settings → Deployment Protection → Disabled* on both
> projects in the Vercel dashboard, or attach a custom domain.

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
├── backend/            FastAPI + SQLAlchemy API — auth, chat (LLM), cycle analytics,
│   ├── app/…           clinics, SOS, consultations, reels. SQLite dev / PostgreSQL prod.
│   ├── vercel.json     Pins the API's serverless functions to Mumbai (bom1).
│   └── requirements.txt
├── web-demo/           Vite + React clickable prototype of the mobile app — the deployed web client.
├── mobile/             React Native (Expo SDK 58) app — expo-router tabs, the production client.
├── docker-compose.yml  PostgreSQL + API + web for production-parity local runs.
└── docs/
    └── Mira Startup & Tech Stack Overview.pdf   Original blueprint.
```

**How a request flows in production:** the web demo (static Vite build on Vercel) calls the API
cross-origin via `VITE_API_URL` → FastAPI serverless functions in Mumbai → Supabase Postgres
(session pooler). On the first cold start the API creates its schema and seeds demo data
(demo user, cycle logs, Mathura-area clinics, reels) automatically.

## Local development

### Web demo + API (the fast path)

```bash
# 1. backend (port 8000)
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --port 8000

# 2. web demo (port 5173, proxies /api → :8000)
cd ../web-demo
npm install && npm run dev
```

Open http://localhost:5173 — demo login is automatic. Locally the API uses SQLite
(`backend/mira.db`) unless `DATABASE_URL` is set, so no cloud dependencies.

### One-command production-parity stack

```bash
docker compose up --build     # web on :3000, API on :8000, PostgreSQL on :5432
```

### Mobile app (React Native / Expo)

```bash
cd mobile
npm install
npx expo start        # scan the QR with Expo Go — see mobile/README.md for device setup
```

## Deployment (Vercel + Supabase)

Two Vercel projects build from this repo; environment is configured entirely in the
Vercel dashboard — nothing secret is committed.

**`mira-api`** (root directory `backend/`, framework auto-detected as FastAPI):

| Variable | Value |
|----------|-------|
| `DATABASE_URL` | Supabase session-pooler URL: `postgresql://postgres.<ref>:<password>@aws-0-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=require` |
| `SECRET_KEY` | Random 32-byte token (signs auth tokens) |
| `CORS_ORIGINS` | `https://mira-web-whoisanshkumars-projects.vercel.app,https://mira-web.vercel.app,http://localhost:5173,http://localhost:8081` |
| `CORS_ORIGIN_REGEX` | `https://.*\.vercel\.app` (lets preview deployments through) |

**`mira-web`** (root directory `web-demo/`, Vite framework preset):

| Variable | Value |
|----------|-------|
| `VITE_API_URL` | `https://mira-api-whoisanshkumars-projects.vercel.app` (baked into the bundle at build time) |

**Redeploying:** push to a branch and trigger *Redeploy* from the Vercel dashboard (or the
Deployments tab / `vercel` CLI). The API's `vercel.json` keeps functions in `bom1` next to the
database. Free-tier Supabase projects pause after ~1 week of inactivity — restore from the
Supabase dashboard and the next API call re-seeds and recovers.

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
(`GET /api/health` reports `llm_engine: openai | anthropic | mock`). For the deployed API, add
the same `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` variable to the `mira-api` project in Vercel.

Both engines share the same **system prompt**: Mira's persona + live cycle context
(day/phase/fertile window/recent symptoms & moods) + strict medical safety guardrails
(no diagnosis, red-flag escalation, SOS nudge, <120-word warm replies).

## API surface

All routes are prefixed with `/api` and (except auth + health) require a bearer token.
Interactive docs live at `/docs` on either the local or deployed API.

- **Auth** — `POST /auth/register` · `POST /auth/login` · `GET /auth/me`
- **Cycle** — `GET|POST /cycle/logs` · `DELETE /cycle/logs/{id}` · `GET /cycle/predictions` · `GET /cycle/context`
- **Chat** — `POST /chat` · `GET /chat/history`
- **Clinics** — `GET /clinics?lat=&lng=&radius_km=` (haversine-sorted, "Mira Verified" badges)
- **SOS** — `POST /sos` · `GET /sos/alerts` · `PATCH /sos/alerts/{id}/resolve` · `GET|POST|DELETE /sos/contacts`
- **Telehealth** — `GET /reels` · `GET|POST /consultations`
- **Health** — `GET /health`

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

- **Phase 1 — MVP (8–10 weeks)** ✅ *this repo, deployed*: RN app, FastAPI + PostgreSQL,
  avatar + LLM cycle context, profile cycle tracker, physical safety SOS alerts.
- **Phase 2 — Monetization & Directory**: gynecologist verification portal, Mux reel feed,
  100ms telehealth video, Razorpay/Stripe payouts, clinic map directory.
- **Phase 3 — Scale & Community**: real-time voice/lip-sync avatar, predictive
  menopause/cycle analytics, peer-to-peer + rapid-commerce SOS Pad network.
