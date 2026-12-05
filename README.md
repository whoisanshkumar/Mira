# Mira 💜

**An empathetic, AI-powered lifelong health, education & safety companion for women.**

Evolved from a data analytics initiative into a comprehensive FemTech platform supporting girls and
women from the onset of puberty and early sex education through to menopause — combining proactive
emotional AI, verified telehealth, clinic discovery, and real-time emergency safety.

## 🌐 Live demo

These are historical deployment URLs, not a guarantee that the current branch is deployed or available:

| Piece | URL | Source |
|-------|-----|--------|
| **Web demo** | https://mira-web-whoisanshkumars-projects.vercel.app | `web-demo/` → Vercel project `mira-web` |
| **API** | https://mira-api-whoisanshkumars-projects.vercel.app (Swagger docs at `/docs`) | `backend/` → Vercel project `mira-api` |
| **Database** | Supabase project `Mira` (Mumbai `ap-south-1`) | Project healthy at last check; deployed API connection not verified |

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
| 2 | **EdTech & Telehealth Hub** (Learn) | User-supplied YouTube video and fictional demo cards / appointment records; no actual bookings or payments | Prototype |
| 3 | **Geolocation Directory** (Map) | Google Maps search for gynecologists; optional browser/device location | Find care nearby |
| 4 | **Safety & Emergency Hub** (SOS) | Saves demo records and offers a phone link; does not notify contacts, dispatch help, record audio, or file reports | Prototype only |
| 5 | **Personal Profile Dashboard** (You) | Period/cycle tracker and stored profile; optional cycle-summary sharing with a configured model | Tracking prototype |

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

**Intended deployed architecture:** the web demo (static Vite build on Vercel) calls the API
cross-origin via `VITE_API_URL` → FastAPI serverless functions in Mumbai → Supabase Postgres
(session pooler). On startup the API creates its schema and seeds demo data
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

Open http://localhost:5173 — demo login is automatic. The account and all its records are shared;
never use real sensitive data in the demo. Locally the API uses SQLite
(`backend/mira.db`) unless `DATABASE_URL` is set, so no cloud dependencies.

### One-command production-parity stack

```bash
docker compose up --build     # web on :3000, API on :8000, PostgreSQL on :5432
```

### Map search

The web Map tab embeds a Google Maps search and links to the same search in Google
Maps. It initially searches around Mathura; **Use my location** requests permission
and searches around the device coordinates. Loading the embed shares the browser's
IP address with Google, and using location includes coordinates in the search.
If embedding is blocked, use the Google Maps link. On mobile the map button opens
Google Maps externally. No Google API key is needed for these links. Listings come
from Google, not Mira: confirm details and availability directly. The API's seeded
`/clinics` entries are demo data and are not displayed as verified real clinics.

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

**Redeploying:** deploy the desired branch through the Vercel dashboard (or the
Deployments tab / `vercel` CLI). Local edits do not update the deployed services. The API's `vercel.json` keeps functions in `bom1` next to the
database. Free-tier Supabase projects pause after ~1 week of inactivity — restore from the
Supabase dashboard and the next API call re-seeds and recovers.

## Dataset-only gynecology chat

Medical answers use only an explicitly configured gynecology reference file. **No GYN
reference dataset is included or connected by default.** Separately, explicit questions
about the locally connected FedCycle research dataset return descriptive aggregate counts. The synthetic questionnaire
and personal cycle logs are not medical reference sources. With no valid file or no
matching record, Mira returns the requested unavailable message; unrelated questions
are refused. Recognized emergencies bypass this restriction for urgent guidance,
but the keyword detector is incomplete and must not be relied on to detect all
emergencies. Neither chat endpoint calls an external model in this mode, even if
OpenAI or Anthropic keys are configured. `/api/health` reports both configured
`llm_engine` and the actual `chat_mode: gyn_extractive`.

To connect a dataset, an administrator must obtain suitable gynecology source
material, ensure they are licensed to use it, and have a qualified clinician review
its accuracy, currency and clinical suitability. The app **does not validate medical
accuracy**, so do not use unreviewed content as medical evidence. Convert it to a
UTF-8 JSON file with this schema (this is a structure example, not clinical data):

```json
{
  "records": [{
    "id": "record-id-from-source",
    "source": "source document title and reference",
    "topic": "condition name",
    "keywords": ["exact condition phrase", "alternate condition name"],
    "overview": "verbatim source text or reviewed extract",
    "symptoms": "optional supported text",
    "causes": "optional supported text",
    "diagnosis": "optional supported text",
    "treatment": "optional supported text",
    "considerations": "optional supported text"
  }]
}
```

Each record needs a unique ID, source, topic, at least one literal topic keyword,
and at least one section. Up to 10,000 records and 2 MB total are supported.
Optional missing sections are identified as limitations, not filled in. Place the
file somewhere the backend can read, configure `GYN_DATASET_PATH` server-side in
`backend/.env`, and restart the API. The authenticated `GET /api/datasets/gyn/status`
reports whether a structurally valid file is available; it does **not** verify
clinical accuracy. Files are read on requests, so edits take effect without restart.
Do not use personal medical records, the fictional questionnaire, or unreviewed
Kaggle data as the reference. The demo has no medical-record upload or automatic
conversion from CSV/Supabase to this format.

The lookup uses exact configured keyword phrases and reproduces matching sections
with the source and record ID. It is not semantic search, does not paraphrase,
and cannot guarantee an answer to every relevant question or reliably classify
all out-of-domain questions. A narrow follow-up can use a topic from the same
account's recent dataset-policy chat. Answers are not diagnoses or prescriptions.
For safety, earlier general-model chat history is hidden from this new chat mode
(but not deleted from the database). Chat messages are still saved in the shared
demo account; do not enter private health information.

The web interface uses `POST /api/chat/stream` SSE (`status` and final `done`);
`POST /api/chat` returns the same extractive reply. The legacy LLM provider settings
remain in the configuration for future development but do not power this mode.
Run `cd backend && .venv/bin/python -m pytest -q tests` for offline tests.

## API surface

All routes are prefixed with `/api` and (except auth + health) require a bearer token.
Interactive docs live at `/docs` on either the local or deployed API.

- **Auth** — `POST /auth/register` · `POST /auth/login` · `GET /auth/me`
- **Cycle** — `GET|POST /cycle/logs` · `DELETE /cycle/logs/{id}` · `GET /cycle/predictions` · `GET /cycle/context`
- **Chat** — `POST /chat` · `POST /chat/stream` (SSE) · `GET /chat/history`
- **Clinics** — `GET /clinics?lat=&lng=&radius_km=` (haversine-sorted demo listings; not verified)
- **SOS** — `POST /sos` · `GET /sos/alerts` · `PATCH /sos/alerts/{id}/resolve` · `GET|POST|DELETE /sos/contacts` (demo records only; no notifications)
- **Telehealth** — `GET /reels` · `GET|POST /consultations` (demo records, not real video or bookings)
- **Health** — `GET /health` (liveness) · `GET /ready` (checks configured database connection and reports its dialect, not its host)

## Production tech stack (from the blueprint)

| Layer | Technologies |
|-------|-------------|
| Mobile frontend | React Native (Expo), NativeWind, Rive / Ready Player Me, Mux |
| AI & empathy engine | GPT-4o / Claude (HIPAA/BAA), LangGraph, pgvector, ElevenLabs |
| Backend & telehealth | Python (FastAPI), PostgreSQL, Redis, 100ms / Agora, Razorpay / Stripe |
| Maps & SOS hub | Google Maps Platform, PostGIS, Socket.io, Twilio SMS / WhatsApp |
| Security & privacy | AES-256 & TLS 1.3, Clerk / Auth0 (biometric lock), AWS region-locked |

These are roadmap targets, not implemented or verified controls. This demo has no field-level encryption, biometric lock, or verified compliance with DPDP, HIPAA, or GDPR.

## Phased rollout roadmap

- **Phase 1 — prototype**: RN app, FastAPI + SQLite/PostgreSQL, cycle tracker,
  rule-based or configured LLM chat, and demo-only SOS records.
- **Phase 2 — Monetization & Directory**: gynecologist verification portal, Mux reel feed,
  100ms telehealth video, Razorpay/Stripe payouts, clinic map directory.
- **Phase 3 — Scale & Community**: real-time voice/lip-sync avatar, predictive
  menopause/cycle analytics, peer-to-peer + rapid-commerce SOS Pad network.

### Importing period history

In the web demo's **You** tab, choose a CSV and review the preview before confirming.
**The demo account is shared and is not private.** Don't import personal health data
into it unless all demo users are allowed to see it. This demo does not provide
field-level encryption or claim medical compliance. Use a properly secured,
individual account and database for real health data. The local preview uses SQLite;
it does not automatically upload to Supabase. The deployed backend uses whichever
`DATABASE_URL` is configured there; no deployment is changed by importing locally.

The importer accepts the supplied `Start Date`, `End Date`, `Cycle Length (Days)`,
`Period Duration (Days)` and `Predicted Next Start Date` CSV format, or the cleaned
CSV produced by `backend/scripts/prepare_cycle_data.py`. It sorts records and flags
missing end dates, unusual gaps, overlaps and mismatches. It never infers missing
end dates: it imports only the known start date. It refuses invalid rows and
conflicting overlaps, retains existing daily logs, and ignores predicted dates.
Repeat imports of the same days are idempotent. The dataset-only chat does not use
these logs as medical evidence. Predictions
are suppressed when the latest start is over 45 days old. Cycle estimates are not
contraception or medical advice. Warnings are data-quality flags, not diagnoses.

To reproduce the local cleaned data, run:

```bash
backend/.venv/bin/python backend/scripts/prepare_cycle_data.py INPUT.csv private-data
```

This writes a cleaned CSV, aggregate report, and a **separate, fictional** simulated
CSV generated from fixed example ranges and a fixed seed. The simulated data is not
fitted to your file or clinically validated; the importer rejects rows marked
`simulated`. Neither dataset trains an AI model or supplies the GYN reference chat. `private-data/` is gitignored because uploaded data can be sensitive.

### Synthetic questionnaire demo

The synthetic questionnaire is kept in the separate `synthetic_questionnaire_datasets`
table, never in a user's cycle logs or used by the GYN reference chat. Its aggregate
tracking-comfort counts are shown in **Learn → Synthetic questionnaire demo**. They describe fictional
examples only; they are not medical evidence, population statistics, a recommendation,
or training data. The API exposes aggregate counts, not individual answers.

To connect the supplied original 35-column CSV to the configured database and prepare
an export, run from `backend/`:

```bash
.venv/bin/python scripts/connect_synthetic_questionnaire.py INPUT.csv ../private-data --confirm-synthetic
```

Only use this command for confirmed fictional records: it replaces the demo dataset
at a fixed key. It validates the headers and dates, reports missing answers and
chronology issues without guessing values, writes a normalized CSV and report to
`private-data/`, and saves all 500 rows in the dedicated database table. The default
database is local SQLite; setting `DATABASE_URL` targets that database instead. On
Postgres the dataset table has row-level security enabled without public policies;
the backend database owner can read it, but anon/authenticated REST roles cannot.
This command does not deploy code or automatically upload anything to Supabase.

### Supabase health-data access

`backend/migrations/001_protect_health_data.sql` enables RLS without public policies
on user, cycle, chat, emergency, and consultation tables. It was applied to the Mira
Supabase project. Direct `anon` and `authenticated` REST clients cannot see those
rows; the PostgreSQL table owner bypasses RLS so the API can continue using its
trusted database connection. Apply this migration **after tables exist** in any new
Supabase database; it is not run automatically by the backend. Never expose the
trusted database connection to clients. Direct client access would need carefully
reviewed per-user policies and compatible authentication.

This does not make the shared demo account private or prove regulatory compliance.
The local preview uses SQLite unless separately configured, and a configured Vercel
`DATABASE_URL` alone does not verify the live API can connect to Supabase. The
`/api/ready` endpoint checks the backend's configured database and returns its SQL
dialect without exposing credentials; a successful Postgres check alone does not
identify which Postgres project is in use.

### FedCycle research-data summary

`FedCycleData071012.csv` is an observational cycle dataset, not a source of diagnoses,
medical guidance or treatment protocols. The local connector reads the CSV once and
writes **only aggregate counts and the cycle-row mean** to a gitignored local file.
It does not save or expose participant IDs, individual records, demographics, free
text, or medications; it does not add them to personal logs or train a model. The
mean weights cycle rows rather than people. Duplicate client/cycle keys are counted,
not removed, so this is a descriptive calculation, not an estimate of a normal cycle
or an individual prediction. These statistics cannot establish causes, diagnose
conditions, or guide contraception. Missing and invalid values are reported, not
imputed.

To regenerate the local aggregate from the supplied file:

```bash
backend/.venv/bin/python backend/scripts/connect_fedcycle.py /path/to/FedCycleData071012.csv
```

By default this creates `private-data/fedcycle_summary.json` with restrictive file
permissions; `FEDCYCLE_SUMMARY_PATH` can select a different local output path.
The authenticated endpoint `GET /api/datasets/fedcycle-summary` exposes only this
aggregate. **Learn → FedCycle research data** displays it, and chat answers an
explicit **“What is the FedCycle dataset?”** with a descriptive summary; all other
medical questions remain restricted to the separate reviewed GYN reference dataset.
No participant-level data is transmitted to a model provider. This local setup does
not upload or connect the data to Supabase or Vercel.

A possible source is Fehring's [Menstrual Cycle Data (2012)](https://epublications.marquette.edu/data_nfp/7/):
it has a corresponding filename and schema, but the uploaded copy has not been
verified against the original. That source states CC BY-NC-ND 4.0 terms. Confirm
provenance and reuse permissions before any commercial use, publication, sharing,
or deployment; the code does not verify licensing or clinical accuracy.

### PCOS observational file: local data quality only

The attached PCOS/infertility CSV includes patient identifiers and lab data. It is
not a validated clinical reference, and its provenance and reuse permissions have
not been verified. Do not upload the raw rows into a shared database or use them
for diagnosis or predictions. An optional local-only aggregate of missing/invalid
values can be prepared without saving identifiers or measurements:

```bash
backend/.venv/bin/python backend/scripts/connect_pcos_summary.py /path/to/PCOS_infertility.csv
```

It writes `private-data/pcos_infertility_summary.json` (gitignored), or the path
configured by `PCOS_SUMMARY_PATH`. The authenticated `/api/datasets/pcos-research-summary`
endpoint and explicit chat request “What is the PCOS dataset?” return only this
summary; if the file isn't present, they report it unavailable. Local private files
are not automatically deployed to Vercel. Review permissions and data protection
before sharing even aggregated data.

#### Embedded preview authentication

Some embedded preview gateways strip authorization headers and cookies. For a
local, trusted demo only, start the API with `PREVIEW_BODY_AUTH_ENABLED=true`.
After two rejected header/cookie requests the same-origin web client can send the
signed token in a JSON POST to an allowlisted internal relay; normal endpoint
identity and ownership checks still apply. The relay is disabled by default, does
not accept arbitrary URLs, and should not be enabled with request-body logging.
It buffers the current extractive SSE response rather than streaming live model
tokens. This shared demo account must not be used for private health records.
