<div align="center">

<img src="./public/favicon.svg" width="84" height="84" alt="QELVARA Logo" />

# QELVARA

**Ask a question, get an answer like a boon.**

Real-time AI assistant web application featuring **WebSocket streaming with Google Gemini**, **hands-free voice conversation**, an **HR/IT Helpdesk with live ticket dashboard updates**, **structured step-by-step problem analysis**, and a **confirmation-gated MCP plugin system** for **Gmail**, **WhatsApp**, and **Instagram**.

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-06B6D4?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-38BDF8?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![React](https://img.shields.io/badge/React-19-22D3EE?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![MCP](https://img.shields.io/badge/MCP-2025--03--26-F59E0B?style=flat-square)](https://modelcontextprotocol.io)
[![Gemini](https://img.shields.io/badge/Google%20Gemini-%40google%2Fgenai-8B5CF6?style=flat-square)](https://ai.google.dev)

</div>

---

## ✨ Features

### 1. Real-Time Streaming Chat & Voice Conversation
- **Multiplexed WebSocket (`/ws`)**: Token-by-token streaming replies with instant abort/stop support, `ping`/`pong`, and automatic reconnection.
- **Google Gemini Integration (`@google/genai`)**: Supports `gemini-2.5-flash`, `gemini-3-flash-preview`, `gemini-3.8-flash`, `gemini-2.5-pro`, and `gemini-3.1-pro-preview` with live function calling and a real **Test Connection** endpoint (`POST /api/config/test`).
- **Dual-Mode Voice Studio**:
  - **Gemini Live API (`/ws/live`)**: Native bidirectional PCM audio proxy (16 kHz Int16 input → 24 kHz Int16 output) using `gemini-3.8-live` — strictly waits for `setupComplete` before forwarding mic audio, uses a zero-gain node to prevent audio feedback, surfaces live tickets/drafts, and supports barge-in interruption.
  - **Browser Voice Mode**: Instant Web Speech API (`SpeechRecognition` + `speechSynthesis`) streaming over `/ws` with real-time mic FFT orb visualization (never re-speaks stale history).
- **Zero Fake AI**: Without `GEMINI_API_KEY`, QELVARA never fabricates canned AI replies — open-ended chat/analysis clearly prompts for your real key, while deterministic HR/IT policy lookups, ticket CRUD, and Gmail/WhatsApp/Instagram draft composing still run live.

### 2. HR / IT Helpdesk Mode & Live Ticket Dashboard
- Instant knowledge-base answers for **Leave policy**, **Salary / payroll / payslips / tax**, **WiFi (`QELVARA-CORP` & guest access)**, **Password reset / MFA / SSO lockouts**, **VPN**, **Hardware**, and **Benefits**.
- Natural-language ticket creation from Chat or Voice (e.g., *"Create an urgent IT ticket — conference room 3B WiFi keeps dropping"*).
- **Real-time WebSocket broadcasts**: Tickets created, updated, or deleted anywhere instantly update KPI counters, filters, and rows across every connected browser tab with a visual pulse highlight.

### 3. Problem Analysis Mode
- Give QELVARA any coding challenge, debugging scenario, system design prompt, or general question.
- Produces an interactive **Structured Problem Analysis Card** alongside the streamed explanation:
  - *Understanding & Key Constraints*
  - *Expandable Step-by-Step Solution* (with optional code snippets and takeaways)
  - *Alternative Approaches & Trade-offs Table*
  - *Complexity & Risk Check*
  - *Verification Checklist & Final Answer*

### 4. Confirmation-Gated MCP Plugin System (Gmail · WhatsApp · Instagram)
- Built around an **MCP JSON-RPC 2.0 Host** (`/api/mcp/rpc`) supporting `initialize`, `tools/list`, `resources/list`, and `tools/call`.
- **Human-in-the-Loop Safety Gate** enforced server-side:
  1. Ask QELVARA to message someone by name (e.g., *"Send a WhatsApp message to Priya saying I'll be 10 minutes late"*, *"Email Arjun about Friday's sprint review"*, *"DM Rohan on Instagram congrats"*).
  2. The plugin resolves the contact from the editable **Contacts Directory** and creates a `pending_confirmation` draft.
  3. **Gemini is never given an auto-send tool**, and `/api/mcp/drafts/:id/confirm` requires explicit `confirmed: true` (or a one-time server `confirmToken` over MCP RPC). Unconfirmed send attempts are blocked and recorded in the **MCP Audit Log**.
  4. Review, **Edit** recipient/subject/body inline, **Cancel**, or click **Confirm & Send**.
- **Real Live API Delivery vs. Honest Deep-Link Handoff**: No fake `sandbox` sent receipts! Configure **Gmail SMTP (`GMAIL_USER` + `GMAIL_APP_PASSWORD`) or OAuth2**, **WhatsApp Business Cloud API**, or **Instagram Messaging API (IGSID)** directly in **MCP Hub → Configure** (with live **Test Connection** verification) to dispatch real messages from the server. When API credentials aren't configured yet, confirming a draft generates a real deep link (`mail.google.com/mail/?view=cm...`, `wa.me/<phone>?text=...`, or `instagram.com/<handle>/` with clipboard copy) to send directly from your real account.

### 5. Premium Dark UI & QELVARA Branding
- Deep obsidian glass aesthetic (`#07090F`) paired with aurora cyan (`#22D3EE`) and boon amber-gold (`#F59E0B`) accents, custom geometric QELVARA prism emblem, and `Space Grotesk` + `Inter` + `JetBrains Mono` typography.
- Responsive sidebar navigation, inline tool execution trace badges, toast notifications, and runtime Engine Settings modal.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    UI["React 19 + Tailwind v4 UI\n(Chat · Voice · Helpdesk · Analysis · MCP Hub)"]
    WS["WebSocket Hub\n/ws & /ws/live"]
    API["Express REST + MCP RPC\n/api/* & /api/mcp/rpc"]
    GEM["Gemini Orchestrator\n(@google/genai + Local Fallback)"]
    HD["HR/IT Helpdesk Engine\n(KB + Ticket Broadcast)"]
    MCP["MCP Host & Safety Gate\n(Draft -> Confirm -> Send)"]
    G["Gmail Plugin"]
    W["WhatsApp Plugin"]
    I["Instagram Plugin"]
    ST["Persistent Store\n(data/state.json)"]

    UI <--> WS
    UI <--> API
    WS <--> GEM
    WS <--> HD
    API <--> HD
    API <--> MCP
    GEM --> HD
    GEM -->|"compose_draft ONLY"| MCP
    MCP --> G
    MCP --> W
    MCP --> I
    HD --> ST
    MCP --> ST
```

---

## 🚀 Quick Start

### Prerequisites
- **Node.js 20+** (`npm install`)
- Optional: A [Google AI Studio](https://aistudio.google.com/) `GEMINI_API_KEY` for live Gemini streaming and Gemini Live bidirectional voice.

### Setup & Run

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Configure environment variables
cp .env.example .env
# Edit .env to add GEMINI_API_KEY and/or live Gmail/WhatsApp/Instagram tokens

# 3. Start both backend (:8787) and Vite frontend (:5173)
npm run dev
```

Open **http://localhost:5173** in your browser.

> You can also enter your `GEMINI_API_KEY` directly at runtime via the **Settings** (gear) icon inside the app — it stays strictly in server memory and is never written to Git.

### Production Build

```bash
npm run typecheck
npm run build
npm start
# Serves API, WebSockets, and compiled SPA on http://localhost:8787
```

---

## ⚙️ Environment Variables

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `PORT` | No | `8787` | Express & WebSocket server port |
| `GEMINI_API_KEY` | No* | — | Live Gemini streaming & Gemini Live voice (*runs Local Engine if empty*) |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Default Gemini model for streaming chat |
| `GEMINI_LIVE_MODEL` | No | `gemini-3.8-live` | Gemini Live WebSocket audio model |
| `GMAIL_USER` | No | — | Gmail address for real SMTP sending via App Password |
| `GMAIL_APP_PASSWORD` | No | — | 16-char Google App Password for live Gmail SMTP delivery |
| `GMAIL_ACCESS_TOKEN` | No | — | OAuth2 token with `gmail.send` scope (alternative to SMTP) |
| `GMAIL_FROM_EMAIL` | No | — | Optional sender email address for Gmail MIME header |
| `WHATSAPP_ACCESS_TOKEN` | No | — | Meta WhatsApp Business Cloud API access token |
| `WHATSAPP_PHONE_NUMBER_ID` | No | — | Meta WhatsApp sender Phone Number ID |
| `INSTAGRAM_ACCESS_TOKEN` | No | — | Meta Graph API token for Instagram Messaging |
| `INSTAGRAM_IG_USER_ID` | No | — | Instagram Professional Account ID |

---

## 🔌 MCP JSON-RPC 2.0 API

QELVARA exposes a live MCP-compatible JSON-RPC endpoint at `POST /api/mcp/rpc`:

```bash
# List all enabled MCP tools
curl -X POST http://localhost:8787/api/mcp/rpc \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'

# Compose a WhatsApp draft (always lands in pending_confirmation)
curl -X POST http://localhost:8787/api/mcp/rpc \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc":"2.0",
    "id":2,
    "method":"tools/call",
    "params":{
      "name":"whatsapp_compose_draft",
      "arguments":{"recipientName":"Priya","body":"Joining standup in 5 minutes!"}
    }
  }'
```

Attempting to invoke `*_send_confirmed_draft` without a valid user-issued `confirmToken` is automatically blocked and logged under **MCP Audit Log**.

---

## 📁 Project Structure

```text
qelvara/
├── server/
│   ├── index.ts                # Express REST, /ws chat & broadcast, /ws/live Gemini proxy
│   ├── config.ts               # Env & runtime configuration management
│   ├── store.ts                # Persistent JSON store (conversations, tickets, drafts, audit)
│   ├── gemini.ts               # @google/genai streaming, function calling & Live WS proxy
│   ├── demoEngine.ts           # Zero-key local streaming fallback engine
│   ├── helpdesk.ts             # HR/IT knowledge base & ticket metadata inference
│   ├── analyzer.ts             # Structured step-by-step problem analysis builder
│   └── mcp/
│       ├── types.ts            # MCP manifest, tool schema, draft & audit types
│       ├── contacts.ts         # Contacts directory & fuzzy name resolver
│       ├── registry.ts         # MCP host, confirmation safety gate & JSON-RPC 2.0 router
│       └── plugins/
│           ├── gmail.ts        # Gmail MCP plugin (REST API + Sandbox)
│           ├── whatsapp.ts     # WhatsApp MCP plugin (Cloud API + Sandbox)
│           └── instagram.ts    # Instagram MCP plugin (Graph API + Sandbox)
├── src/
│   ├── App.tsx                 # App shell, WebSocket client & real-time event sync
│   ├── api.ts                  # Typed REST client
│   ├── audio/voiceEngine.ts    # PCM16/24kHz audio codec & Web Speech adapter
│   ├── utils/markdown.tsx      # Safe React Markdown renderer & speech sanitizer
│   └── components/
│       ├── BrandLogo.tsx       # Custom QELVARA emblem & wordmark
│       ├── Sidebar.tsx         # Navigation, threads, live badges & MCP status
│       ├── TopBar.tsx          # Engine pill, WS status, Voice & Settings triggers
│       ├── ChatView.tsx        # Real-time streaming chat & inline cards
│       ├── VoiceOverlay.tsx    # Interactive voice studio with audio-reactive orb
│       ├── HelpdeskDashboard.tsx # Live HR/IT ticket dashboard & KB cards
│       ├── AnalysisCard.tsx    # Collapsible step-by-step analysis view
│       ├── DraftConfirmCard.tsx # Editable draft approval / cancel gate
│       ├── McpHubView.tsx      # Plugin manager, compose, contacts & audit log
│       └── SettingsModal.tsx   # Runtime Gemini key & model settings
└── public/favicon.svg
```

---

## 🔒 Security Notes

- `.env` and `data/state.json` are excluded in `.gitignore`.
- Never commit API keys, OAuth tokens, or real contact secrets.
- Runtime API keys entered in the UI Settings modal stay strictly in server RAM.
- External messages are blocked server-side until explicitly confirmed by the user.

---

## 📄 License

MIT License — see [LICENSE](./LICENSE).
