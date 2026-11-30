# DICHO — Voice-First Warehouse Receiving Platform

> **"Speak. Document. Done."**  
> *A premium, voice-first warehouse receiving and documentation platform for Indian businesses.*

---

## 📦 Product Overview

Warehouse intake workers physically unload dozens of trucks daily and are frequently forced to stop handling cargo to manually fill out paper registers, complicated ERP forms, or spreadsheets. This creates delays, transcription errors, and inventory discrepancies—especially for workers who are far more comfortable speaking their native languages (Telugu, Hindi, English) than typing on small touchscreens.

**DICHO** enables workers to describe incoming consignments naturally through speech. It transcribes audio, deterministically extracts shipment data, automatically computes discrepancies, provides intelligent conversational feedback in the speaker's language, and prepares structured receiving records ready for supervisor verification, Goods Received Note (GRN) generation, and Excel/CSV export.

---

## 🎙️ Dual Voice Engine & Zero-Cost Architecture Guarantee

DICHO features a dual-layer voice engine designed for maximum fidelity and strict cost protection:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        AUDIO INPUT (Microphone)                        │
│                 MediaRecorder + Web Audio API Analyser                 │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
           ┌────────────────────────┴────────────────────────┐
           ▼                                                 ▼
┌───────────────────────────┐                     ┌───────────────────────┐
│      SARVAM AI ENGINE     │ (API key provided)  │   BROWSER FALLBACK    │ (No key needed / ₹0)
│   • STT: Saaras v4        │                     │   • STT: Web Speech   │
│   • TTS: Bulbul v4 Flash  │                     │   • TTS: Synthesis    │
│   • SHA-256 Audio Cache   │                     │   • ₹0 Budget Guard   │
└──────────┬────────────────┘                     └──────────┬────────────┘
           │                                                 │
           └────────────────────────┬────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│             MULTILINGUAL DETERMINISTIC EXTRACTION ENGINE               │
│   • Telugu (తెలుగు script & transliteration)                           │
│   • Hindi (हिन्दी Devanagari script & transliteration)                 │
│   • English & Indian English logistics terminology                     │
│   • Quantity validation & discrepancy formula reconciliation            │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│            LOCAL CONVERSATIONAL ASSISTANT & SQLite LEDGER              │
│   • Localized spoken response in the speaker's language                │
│   • Zero fabricated data — clean workspace ready for intake            │
│   • Supervisor sign-offs, GRN generation, Excel (.xlsx) & CSV export   │
└────────────────────────────────────────────────────────────────────────┘
```

### 1. High-Fidelity Sarvam AI Integration (Optional)
- **Speech-to-Text**: Sarvam AI **Saaras v4** (`model: saaras:v4`, `mode: codemix`, `language_code: unknown`) automatically detects and transcribes regional Indian languages (Telugu, Hindi, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Odia, English) while preserving code-mixed warehouse terms.
- **Text-to-Speech**: Sarvam AI **Bulbul v4 Flash** (`model: bulbul:v4-flash`) provides natural, low-latency Indian conversational responses in the detected language.
- **Quota & Cost Protection**:
  - Responses are cached in-memory using `SHA-256(speaker + model + language + text)` to prevent redundant API charges.
  - Sarvam AI calls are strictly triggered by explicit user voice actions—never during background polling, page reloads, or automated loops.

### 2. Browser Native Fallback (Strict ₹0 Budget Mode)
If `SARVAM_API_KEY` is omitted or unconfigured:
- The backend automatically signals `{ fallback: true }`.
- The frontend seamlessly switches to the browser's native **Web Speech API** for transcription and **SpeechSynthesis API** for voice output.
- **The application remains 100% functional with a ₹0 API budget and zero external dependencies.**

---

## 🎨 Visual Design System

DICHO implements an Apple-inspired monochrome glassmorphism visual language:

- **Floating Glassmorphic Sidebar**: Translucent charcoal (`rgba(18, 18, 20, 0.75)`) surface with multi-layer backdrop blur (`backdrop-blur-xl`), ultra-thin white borders (`border-white/10`), top-edge ambient reflection, soundwave brand emblem, and the `Warehouse Intelligence` sub-label.
- **Clean Main Workspace**: High-contrast, readable pure white and warm off-white workspace. No unnecessary transparency on functional data tables.
- **Restrained Monochromatic Palette**: Black, charcoal, white, and subtle neutral greys as dominant colors. Red is never used for branding—it is strictly reserved for operational discrepancies and alerts.
- **Zero Fabricated Records**: The application boots with a clean, ready workspace. Live Preview and Recent Activity show polished empty states until the user speaks or explicitly clicks **"Load Sample Data"**.
- **Interactive Voice Center**: Concentric pulsating rings, real-time Web Audio API visualizer waveform, recording duration stopwatch, and instant audio replay bubble.

---

## 🚀 Quick Start Instructions

### Option 1: Docker Compose (Single Command)

Ensure Docker is running and execute:

```bash
docker compose up --build
```

Open your browser at:
👉 **[http://localhost:3000](http://localhost:3000)**

### Option 2: Local Node.js Development

Prerequisites: Node.js 20+ installed.

1. **Install root & client dependencies**:
   ```bash
   npm install
   cd client && npm install && cd ..
   ```

2. **Configure Environment (Optional)**:
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   *(Optional)* Add your `SARVAM_API_KEY`. If left blank, DICHO automatically runs in ₹0 browser fallback mode.

3. **Build Client & Start Server**:
   ```bash
   npm run build:client
   npm start
   ```

4. Open **[http://localhost:3000](http://localhost:3000)** in Google Chrome or Microsoft Edge.

---

## 🎬 3-Minute Evaluator Demo Flow

1. **Clean Workspace Verification**:
   - Open [http://localhost:3000](http://localhost:3000).
   - Observe the floating dark glassmorphic sidebar and empty **Live Preview** ("Your workspace is ready") with no fabricated draft records.
2. **Multilingual Voice Intake**:
   - Select your language in the dropdown (**Telugu**, **Hindi**, or **English**).
   - Click the central **Mic** button (or click any of the 1-click test scenarios).
   - **Telugu Scenario**:
     > *"మొత్తం 600 వాఫిల్ టీషర్టులు రావాలి కానీ 500 మాత్రమే వచ్చాయి. 100 మిస్సింగ్."*
   - **Hindi Scenario**:
     > *"600 वॉफल टी-शर्ट आने थे लेकिन 500 ही मिले। 100 कम हैं।"*
   - **English Scenario**:
     > *"We expected 600 waffle t-shirts from Vardhman Textiles, but physically counted only 500. 100 pieces are missing."*
3. **Conversational Feedback**:
   - DICHO speaks back in the **same language spoken by the user**:
     - *Telugu*: "600 Waffle T-Shirts రావాల్సి ఉండగా 500 మాత్రమే వచ్చాయి. 100 పీసులు తక్కువగా ఉన్నట్లు గుర్తించాను. డిస్క్రెపెన్సీ రిపోర్ట్ తయారు చేయనా?"
     - *Hindi*: "600 Waffle T-Shirts आने थे, लेकिन 500 ही मिले। 100 पीस कम हैं। क्या मैं डिस्क्रेपेंसी रिपोर्ट तैयार करूँ?"
     - *English*: "I understood that 600 Waffle T-Shirts were expected and 500 were received. That means 100 pieces are missing. Shall I prepare the discrepancy report?"
4. **Instant Structured Preview**:
   - Live Preview updates with Product (`Waffle T-Shirts`), Expected (`600`), Received (`500`), Missing (`100`), and a discrepancy badge (`Short Shipment`).
5. **Confirm & Persist**:
   - Click **"Confirm & Save"**. The shipment is saved to SQLite, and DICHO gives spoken confirmation.
6. **Supervisor Discrepancy Sign-Off**:
   - Click **Discrepancies** in the sidebar.
   - Open the flagged shipment, enter supervisor notes (e.g. *"Supplier contacted for credit note"*), and sign off.
7. **Export Reports**:
   - Click **Reports** in the sidebar. Download the **Master Excel Workbook (.xlsx)** or **CSV** file.
8. **Sample Data Toggle**:
   - In Settings or the top header, click **"Load Sample Data"** to explore 5 realistic multi-category Indian warehouse records, or click **"Reset Workspace"** to clear back to zero records.

---

## 🧠 Deterministic Extraction Engine

The core extractor (`server/src/extractor.js`) uses deterministic multilingual rule parsing to guarantee accuracy and zero hallucination:

- **Indic & Romanized Script Parsing**: Supports native Telugu (`రావాలి`, `వచ్చాయి`, `మిస్సింగ్`), Devanagari Hindi (`आने थे`, `मिले`, `कम हैं`), and English / Hinglish / Tenglish phrasing.
- **Numeral Normalization**: Automatically converts Eastern Arabic, Devanagari, and Telugu digits to standard Arabic integers.
- **Discrepancy Formula**:
  $$\text{Missing} = \max(0, \text{Expected} - \text{Received} - \text{Damaged})$$
- **Discrepancy Taxonomy**:
  - `none`: Expected == Received and Damaged == 0 (Status: Complete)
  - `short_shipment`: Received < Expected and Damaged == 0 (Status: Discrepancy)
  - `damaged_goods`: Received == Expected and Damaged > 0 (Status: Discrepancy)
  - `short_and_damaged`: Received < Expected and Damaged > 0 (Status: Discrepancy)
  - `excess_shipment`: Received > Expected (Status: Discrepancy)

---

## 📡 REST API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check & voice engine configuration status |
| `GET` | `/api/voice/status` | Reports STT/TTS provider, models, and cache size |
| `POST` | `/api/voice/transcribe` | Transcribes multipart audio via ElevenLabs Scribe v3 (with fallback) |
| `POST` | `/api/voice/speak` | Synthesizes speech via ElevenLabs Multilingual v2 (with SHA-256 cache) |
| `POST` | `/api/extract` | Deterministic multilingual NLP parsing with localized assistant response |
| `GET` | `/api/records` | Lists records with search, filter, sort, and pagination |
| `POST` | `/api/records` | Creates validated receiving record with audit logging |
| `GET` | `/api/records/:id` | Retrieves single record with GRN details |
| `PUT` | `/api/records/:id` | Updates receiving record quantities with auto-recalculation |
| `DELETE` | `/api/records/:id` | Deletes record with activity log entry |
| `GET` | `/api/discrepancies` | Lists flagged discrepancies for supervisor review |
| `POST` | `/api/discrepancies/:id/review` | Supervisor discrepancy sign-off |
| `GET` | `/api/reports/export/excel` | Generates and streams `.xlsx` Excel workbook |
| `GET` | `/api/reports/export/csv` | Generates and streams `.csv` spreadsheet |
| `GET` | `/api/stats` | Dashboard metrics computed live from SQLite |
| `GET` | `/api/activity` | Recent warehouse audit log |
| `POST` | `/api/seed` | Seeds 5 realistic sample shipments on demand |
| `POST` | `/api/reset` | Resets database to clean zero-record state |

---

## 🧪 Automated Test Suite

Run the automated test suite verifying both unit logic and API integration:

```bash
npm test
```

All 17 tests verify:
- Indic numeral and spoken word normalization
- English, native Telugu script, and native Hindi script extraction
- Damaged goods and complete delivery reconciliation
- Clarification prompts for missing fields
- Validation constraints (rejects negative quantities and missing products)
- REST API health, voice status, record lifecycle, discrepancy sign-offs, and Excel/CSV exports

---

## 📁 Repository Structure

```
d:\DICHO\
├── Dockerfile                   # Multi-stage production container build
├── docker-compose.yml           # Single-command Docker Compose orchestration
├── package.json                 # Monorepo scripts & dependencies
├── README.md                    # Project documentation & architecture
├── .env.example                 # Environment configuration template
├── .gitignore                   # Git ignore rules
│
├── server/                      # Express & SQLite Backend
│   ├── data/                    # Persistent SQLite storage directory (dicho.sqlite)
│   ├── src/
│   │   ├── server.js            # Express server & static SPA serving
│   │   ├── routes.js            # REST API endpoints & upload handlers
│   │   ├── db.js                # SQLite schema, WAL mode, queries, sample seeder
│   │   ├── extractor.js         # Multilingual deterministic NLP engine (Telugu, Hindi, English)
│   │   ├── conversationService.js # Localized conversational response generator
│   │   ├── elevenLabsService.js # ElevenLabs Scribe v3 STT & Multilingual v2 TTS with cache
│   │   ├── validator.js         # Quantity calculation & input validation rules
│   │   └── exportService.js     # Excel XLSX and CSV generation
│   └── test/
│       ├── extractor.test.js    # NLP parsing & multilingual scenario tests
│       ├── validator.test.js    # Quantity constraints & calculation tests
│       └── api.test.js          # REST API & voice engine integration tests
│
└── client/                      # React + TypeScript + Vite Frontend
    ├── src/
    │   ├── api/client.ts        # Typed API client
    │   ├── hooks/
    │   │   └── useVoiceRecorder.ts # Dual ElevenLabs & Web Speech recorder with AudioContext visualizer
    │   ├── components/
    │   │   ├── Sidebar.tsx      # Apple-style monochrome floating glassmorphic navigation
    │   │   ├── Header.tsx       # Search bar, system status, sample data controls
    │   │   ├── VoiceHeroCard.tsx# Live ripple mic, real-time waveform, localized assistant speech bubble
    │   │   ├── LivePreviewCard.tsx # Clean empty state & structured receiving report preview
    │   │   ├── RecentActivityCard.tsx # Clean activity feed with relative timestamps
    │   │   ├── RecordDetailModal.tsx # Printable Goods Received Note (GRN)
    │   │   ├── RecordEditModal.tsx   # Quantity editor & auto-recalculator
    │   │   └── DiscrepancyReviewModal.tsx # Supervisor sign-off modal
    │   ├── pages/
    │   │   ├── HomePage.tsx     # Primary dashboard from reference design
    │   │   ├── RecordsPage.tsx  # All Records data table
    │   │   ├── DiscrepanciesPage.tsx # Discrepancy audit workbench
    │   │   ├── ReportsPage.tsx  # GRN & Discrepancy reports center
    │   │   └── SettingsPage.tsx # Warehouse profile, voice engine status & demo data controls
    │   ├── types/index.ts       # TypeScript schemas
    │   └── App.tsx              # Main application shell & router
    ├── tailwind.config.js       # Design system styling & custom animations
    └── vite.config.ts           # Bundler configuration with backend proxy
```

---

## 🏆 Key Architectural Principles Achieved

1. **Speak Naturally. DICHO Structures. Supervisors Verify**: Real voice interaction without requiring warehouse workers to type.
2. **Strict ₹0 Budget Protection**: Fully functional out of the box with zero external keys, plus high-accuracy optional ElevenLabs support with quota protection caching.
3. **Zero Fabricated Records**: The workspace boots clean. No fake default draft cards or imaginary activity items.
4. **Authentic Multilingual Support**: True Telugu, Hindi, and English recognition, extraction, and spoken conversational responses.
5. **Production Quality**: Monochrome Apple-style glassmorphism UI, 100% persistent SQLite storage, printable Goods Received Notes, and instant Excel exports.
