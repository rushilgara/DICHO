# DICHO — Voice-First Warehouse Receiving & Documentation Platform

> **"Speak. Document. Done."**  
> *A voice-first warehouse receiving and discrepancy documentation platform tailored for Indian warehouses, logistics hubs, and MSMEs.*

---

## 1. Project Overview

**DICHO** is an automated, voice-driven warehouse documentation platform. It eliminates manual paper registers and complex ERP typing by allowing warehouse intake staff to simply describe incoming consignments in natural speech. 

DICHO transcribes the spoken intake, deterministically extracts structured shipment fields (product name, expected quantity, received quantity, damaged items, supplier, consignment ID), computes short/damaged discrepancies automatically, holds natural multi-turn conversations in the operator's native language, and prepares verified receiving records with Goods Received Note (GRN) generation, discrepancy review workflows, and instant Excel/CSV exports.

---

## 2. Problem Statement

In Indian logistics hubs and warehouse receiving docks:
- **Operational Friction**: Workers physically unloading trucks must stop handling cargo to manually fill paper registers or navigate cumbersome ERP screens on small mobile devices.
- **Linguistic Barriers**: Frontline warehouse staff communicate fluently in regional Indian languages (Telugu, Hindi, etc.) with natural English code-mixing ("Tenglish", "Hinglish"), whereas traditional logistics software forces rigid English text entry.
- **Documentation Errors**: Transcribing physical counts by hand causes tally mismatches, delayed discrepancy reporting, and unverified supplier disputes.

---

## 3. Solution

DICHO provides a **hands-free, voice-first receiving experience**:
- **Speak Naturally**: Operators describe shipments in Telugu, Hindi, English, or mixed vernacular.
- **Intelligent Context Retention**: DICHO maintains multi-turn session state. If an operator reports *"500 T-shirts రావాలి. 400 వచ్చాయి"*, DICHO calculates 100 missing, asks to confirm the discrepancy report, and understands follow-ups like *"అవును, తయారు చేయి"* and *"ఇప్పుడు save చేయి"*.
- **Instant Documentation**: Eliminates manual data entry, guarantees zero hallucination through deterministic validation rules, and saves records directly to a persistent SQLite ledger with printable GRNs and supervisor sign-offs.

---

## 4. Target Users

- **Warehouse Intake Operators & Unloading Staff**: Physically counting cartons and pallets on loading docks.
- **Warehouse Supervisors & Floor Incharges**: Reviewing flagged discrepancies, adding investigation notes, and signing off.
- **Inventory & Logistics Managers**: Tracking daily receipts, monitoring vendor dispute trends, and exporting master Excel reports for accounting.
- **Indian MSMEs & 3PL Operators**: Needing an enterprise-grade receiving platform with a ₹0 API budget entry point.

---

## 5. Core Capabilities

1. **Multi-Turn Conversational Receiving**: Maintains state across voice turns; never asks for information already provided.
2. **Deterministic Multilingual Extraction**: Extracts product names, quantities, and suppliers from Indic scripts (తెలుగు, हिन्दी) and Latin text without LLM hallucinations.
3. **Automated Discrepancy Reconciliation**: Evaluates received vs. expected vs. damaged quantities according to logistics business logic:
   $$\text{Missing Quantity} = \max(0, \text{Expected} - \text{Received} - \text{Damaged})$$
4. **Supervisor Discrepancy Sign-Off**: Specialized workflow for approving, investigating, or resolving short and damaged shipments.
5. **Printable Goods Received Notes (GRN)**: Clean, printable consignment documentation with itemized audit logs.
6. **Live Data Export**: One-click master Excel workbook (`.xlsx`) and spreadsheet (`.csv`) generation directly from the persistent database.
7. **Apple-Inspired Monochromatic Glassmorphism UI**: Floating translucent glass sidebar (`backdrop-blur-xl`), high-contrast data tables, interactive Web Audio API waveform, and responsive layout.

---

## 6. Voice-First Workflow

```
[ Worker Speaks into Mic ]
            │
            ▼
[ Sarvam Saaras v4 STT / Browser Fallback ] ──► Returns Transcript + Spoken Language
            │
            ▼
[ Multi-Turn Context Retention Engine ] ────► Merges with active shipment draft
            │
            ▼
[ Deterministic Extraction & Validator ] ───► Calculates Missing / Damaged / Status
            │
            ▼
[ Sarvam Bulbul v4 Flash TTS ] ─────────────► Speaks back in Native Script / Persona
            │
            ▼
[ Worker Confirms / Instructs Save ] ───────► Persists to SQLite + Updates Dashboard
```

---

## 7. Example Receiving & Discrepancy Scenario

### Scenario (Telugu Code-Mixed Intake):
- **Turn 1 (Operator)**:  
  *"500 T-shirts రావాలి. Physical count లో 400 మాత్రమే వచ్చాయి. 100 missing ఉన్నాయి. Discrepancy report లో add చేయి."*
- **Turn 1 (DICHO Response)**:  
  *"500 T-Shirts రావాల్సి ఉండగా, 400 మాత్రమే వచ్చాయి. 100 పీసులు తక్కువగా ఉన్నట్లు గుర్తించాను. ఈ డిస్క్రెపెన్సీ రిపోర్ట్ తయారు చేయనా?"*
- **Turn 2 (Operator)**:  
  *"అవును, తయారు చేయి."*
- **Turn 2 (DICHO Response)**:  
  *"డిస్క్రెపెన్సీ రిపోర్ట్ సిద్ధంగా ఉంది. 500 ఆర్డర్ చేయగా, 400 వచ్చాయి (100 మిస్సింగ్). ఇప్పుడు రికార్డును సేవ్ చేయనా?"*
- **Turn 3 (Operator)**:  
  *"ఇప్పుడు save చేయి."*
- **Turn 3 (DICHO Response)**:  
  *"రిసీవింగ్ రికార్డు [REC-2026-XXXX] విజయవంతంగా సేవ్ చేయబడింది. Discrepancies మరియు రికార్డుల జాబితాలో భద్రపరచబడింది."*
- **Result**: Record saved in SQLite, flagged in Discrepancies view, reflected in dashboard stats, and exportable to Excel.

---

## 8. Technology Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS, Lucide Icons, Vite
- **Backend**: Node.js (ESM), Express 5, Multer (in-memory audio processing), CORS, Dotenv
- **Database**: SQLite 3 with Write-Ahead Logging (`WAL` mode) via `better-sqlite3`
- **Voice Infrastructure**: 
  - **Speech-to-Text**: Sarvam AI **Saaras v4** (`model: saaras:v4`, `mode: codemix`, auto-detection `language_code: unknown`)
  - **Text-to-Speech**: Sarvam AI **Bulbul v4 Flash** (`model: bulbul:v4-flash`, native Indic scripts)
  - **₹0 Fallback**: Browser native Web Speech API & SpeechSynthesis API
- **Reporting**: SheetJS (`xlsx`) for Excel reports, native CSV formatting
- **Containerization**: Multi-stage Dockerfile (`node:22-bookworm-slim`), Docker Compose

---

## 9. Architecture Overview

DICHO is structured as a unified fullstack application. In production, the Node.js Express server hosts both the backend `/api` endpoints and serves the compiled static Single Page Application (SPA) from `/client/dist`.

```
┌────────────────────────────────────────────────────────┐
│                   BROWSER / CLIENT                     │
│  React 19 + TypeScript + Tailwind + Web Audio Analyser │
└───────────────────────────┬────────────────────────────┘
                            │ HTTP / REST
                            ▼
┌────────────────────────────────────────────────────────┐
│                 EXPRESS 5 BACKEND                      │
│  • /api/health          • /api/voice/transcribe        │
│  • /api/voice/status    • /api/voice/speak             │
│  • /api/extract         • /api/conversation/*          │
│  • /api/records         • /api/reports/export/*        │
└─────────────┬───────────────────────────┬──────────────┘
              │                           │
              ▼                           ▼
┌───────────────────────────┐   ┌────────────────────────┐
│     SARVAM AI CLOUD       │   │  PERSISTENT STORAGE    │
│  • Saaras v4 (STT)        │   │  • SQLite3 (WAL mode)  │
│  • Bulbul v4 Flash (TTS)  │   │  • /app/server/data    │
└───────────────────────────┘   └────────────────────────┘
```

---

## 10. Project Structure

```
d:\DICHO\
├── Dockerfile                   # Multi-stage production container build
├── docker-compose.yml           # Single-command Docker Compose orchestration
├── package.json                 # Unified monorepo scripts & dependencies
├── README.md                    # Project documentation & release guide
├── .env.example                 # Safe environment template with placeholders
├── .gitignore                   # Excludes secrets, node_modules, and databases
├── .dockerignore                # Optimizes Docker build context
│
├── server/                      # Express & SQLite Backend
│   ├── data/                    # Persistent SQLite data directory (dicho.sqlite)
│   ├── src/
│   │   ├── server.js            # Express server, static SPA serving, error handlers
│   │   ├── routes.js            # REST API endpoints & upload handlers
│   │   ├── db.js                # SQLite schema, WAL mode, migrations, seeder
│   │   ├── extractor.js         # Deterministic multilingual extraction engine
│   │   ├── conversationService.js # Multi-turn session manager & localized assistant
│   │   ├── sarvamService.js     # Sarvam Saaras v4 STT & Bulbul v4 Flash TTS client
│   │   ├── validator.js         # Input validation & quantity constraint checks
│   │   └── exportService.js     # Excel (.xlsx) workbook and CSV generation
│   └── test/                    # Node test runner suite (44 tests)
│       ├── conversation.test.js # Multi-turn conversational session tests
│       ├── extractor.test.js    # Rule-based NLP extraction tests
│       ├── language.test.js     # Multilingual detection & script tests
│       ├── sarvam.test.js       # Voice engine fallback & keyterm tests
│       ├── validator.test.js    # Quantity constraints & validation tests
│       └── api.test.js          # REST API integration tests
│
└── client/                      # React + TypeScript + Vite Frontend
    ├── package.json             # Frontend dependencies
    ├── src/
    │   ├── api/client.ts        # Typed API client
    │   ├── hooks/
    │   │   └── useVoiceRecorder.ts # Dual Sarvam & Web Speech recorder with visualizer
    │   ├── components/
    │   │   ├── Sidebar.tsx      # Apple-style monochrome floating glassmorphic nav
    │   │   ├── Header.tsx       # Search bar, system status, sample data toggle
    │   │   ├── VoiceHeroCard.tsx# Live ripple mic, waveform, assistant speech bubble
    │   │   ├── LivePreviewCard.tsx # Clean empty state & structured receiving report
    │   │   ├── RecentActivityCard.tsx # Audit activity feed with relative timestamps
    │   │   ├── RecordDetailModal.tsx # Printable Goods Received Note (GRN)
    │   │   ├── RecordEditModal.tsx   # Quantity editor & auto-recalculator
    │   │   └── DiscrepancyReviewModal.tsx # Supervisor sign-off modal
    │   ├── pages/
    │   │   ├── HomePage.tsx     # Primary intake dashboard
    │   │   ├── RecordsPage.tsx  # All Records data table
    │   │   ├── DiscrepanciesPage.tsx # Discrepancy audit workbench
    │   │   ├── ReportsPage.tsx  # GRN & Discrepancy reports center
    │   │   └── SettingsPage.tsx # Warehouse profile, voice status & controls
    │   ├── types/index.ts       # TypeScript schemas
    │   └── App.tsx              # Main application shell & router
    ├── tailwind.config.js       # Design system styling & custom animations
    └── vite.config.ts           # Vite bundler configuration
```

---

## 11. Local Installation Instructions

### Prerequisites
- Node.js 20+ (tested on Node.js 22 & 24)
- npm 10+

### Steps
1. **Clone the repository**:
   ```bash
   git clone https://github.com/<your-username>/DICHO.git
   cd DICHO
   ```

2. **Install dependencies**:
   ```bash
   npm install
   cd client && npm install && cd ..
   ```

3. **Configure Environment Variables**:
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   *(Optional)* Add your `SARVAM_API_KEY`. If left empty, DICHO automatically runs in ₹0 browser fallback mode.

4. **Build Frontend**:
   ```bash
   npm run build:client
   ```

5. **Start Production Server**:
   ```bash
   npm start
   ```

6. Open your browser at **[http://localhost:3000](http://localhost:3000)**.

---

## 12. Docker Compose Setup

DICHO is packaged with a production-ready, multi-stage `Dockerfile` and `docker-compose.yml`.

### Start with Docker Compose
```bash
docker compose up --build -d
```

### Inspect Container Status & Logs
```bash
docker compose ps
docker compose logs -f
```

### Clean-Start Requirement
The application starts cleanly even when `SARVAM_API_KEY` is omitted. The backend reports `{ fallback: true }`, and the user can interact using the browser's speech synthesis or demo scenarios without error.

### Stop Container (Preserving SQLite Data)
```bash
docker compose down
```
*(Note: Do not pass `-v` unless you intentionally want to delete persistent database volumes).*

---

## 13. Environment Variables Reference

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `3000` | Port on which the application listens |
| `NODE_ENV` | No | `production` | Node runtime environment |
| `DATA_DIR` | No | `./server/data` | Directory where SQLite (`dicho.sqlite`) is stored |
| `SARVAM_API_KEY` | No | `""` (Empty) | Sarvam AI API subscription key |
| `SARVAM_STT_ENABLED` | No | `true` | Enables/disables Sarvam Speech-to-Text |
| `SARVAM_TTS_ENABLED` | No | `true` | Enables/disables Sarvam Text-to-Speech |
| `SARVAM_STT_MODEL` | No | `saaras:v4` | Sarvam STT model identifier |
| `SARVAM_STT_MODE` | No | `codemix` | STT mode (`codemix` preserves Indic-English mixing) |
| `SARVAM_TTS_MODEL` | No | `bulbul:v4-flash`| Sarvam TTS model identifier |
| `SARVAM_TTS_SPEAKER`| No | `shubh_enhi_ads`| Default voice persona |
| `SARVAM_TTS_PACE` | No | `1.0` | Playback speed multiplier |

---

## 14. Sarvam AI Voice Integration

When a valid `SARVAM_API_KEY` is provided in `.env`:
- **Saaras v4**: Audio is recorded in chunks, capped at 29s (to strictly comply with the 30s synchronous REST limit), and sent to `https://api.sarvam.ai/speech-to-text`. Keyterms are automatically sanitized ($\le 50$ terms, $\le 64$ characters).
- **Bulbul v4 Flash**: Natural Indic voice synthesis is requested via `https://api.sarvam.ai/text-to-speech` using native Indic script and cached in-memory with SHA-256 digests.
- **₹0 Browser Fallback**: If no key is configured, the backend returns `{ fallback: true }`, prompting the client to use the browser Web Speech API. The application never crashes due to missing keys.

---

## 15. Testing Instructions

Run the complete automated test suite:
```bash
npm test
```

The test runner executes 44 tests across 6 suites with zero external network dependencies:
- **`conversation.test.js`**: Multi-turn session persistence, intent detection (save, confirm, cancel), context retention, Telugu/Hindi/English language preservation, and the final acceptance scenario.
- **`extractor.test.js`**: Deterministic multilingual rule extraction, Telugu and Devanagari script parsing, and numeral word parsing.
- **`language.test.js`**: Native script detection, code-switching analysis, and localized response formatting.
- **`sarvam.test.js`**: Keyterm sanitization constraints, BCP-47 language mappings, and safe unconfigured fallback behavior.
- **`validator.test.js`**: Negative quantity rejection, discrepancy classification, and excess shipment logic.
- **`api.test.js`**: Express endpoint verification, database reset/seed lifecycle, and Excel/CSV streaming.

---

## 16. Database Persistence Explanation

- **Engine**: SQLite 3 using the high-performance `better-sqlite3` driver.
- **Concurrency**: Write-Ahead Logging (`WAL` mode) is enabled for non-blocking concurrent reads and fast atomic writes.
- **Storage Location**: Configurable via `DATA_DIR` (defaults to `./server/data/dicho.sqlite`). In Docker Compose and Railway, this path is mounted to a persistent volume (`/app/server/data`).
- **Persistence Verification**: Records remain intact across container restarts and application redeployments. Database initialization scripts run with `CREATE TABLE IF NOT EXISTS` and never overwrite existing data.

---

## 17. Deployment Architecture

### Primary Platform: Railway
- Deploys the unified multi-stage `Dockerfile`.
- Uses a Railway Persistent Volume mounted at `/app/server/data` to guarantee that SQLite records, reviews, and logs survive container restarts.
- Binds to `0.0.0.0` and respects dynamic `process.env.PORT`.

### Fallback Platform: Render
- Can be deployed as a Docker Web Service with a Render Persistent Disk attached at `/app/server/data`.
- Health check configured at `/api/health`.

---

## 18. Known Limitations

1. **Synchronous Voice Endpoint Limit**: Sarvam Saaras v4 synchronous REST API supports up to 30 seconds of audio per request. DICHO enforces a 29-second auto-stop guard to prevent gateway timeouts.
2. **Offline Mode**: If both Sarvam AI credentials are absent and the user is running an older browser without native Web Speech API support, speech-to-text falls back to manual text entry or 1-click test chips.
3. **Single-Node SQLite**: SQLite is designed for single-node deployments. If scaling horizontally to multiple replicas, a distributed database like PostgreSQL would be required.

---

## 19. License

This project is licensed under the MIT License.
