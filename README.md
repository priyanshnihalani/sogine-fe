# Soigné Frontend Dashboard (`git_heal_fe`) 💻

> **High-Performance React 18 Developer Dashboard for Autonomous Self-Healing CI/CD**  
> Features real-time Server-Sent Events (SSE) telemetry, live streaming execution terminal, interactive diff viewer, token governance, and repository settings.

[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5+-646CFF?style=flat&logo=vite&logoColor=white)](https://vitejs.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Lucide Icons](https://img.shields.io/badge/Icons-Lucide-F05032?style=flat)](https://lucide.dev/)

---

## ⚡ Key Components & Capabilities

### 1. 🖥️ `TerminalStream.tsx` (Live Execution Console)
* Real-time dark console (`#0d1117`) streaming agent thought processes, tool invocations, and container outputs directly over SSE.
* Auto-scrolling toggle and one-click full console output clipboard copy.
* Color-coded category tags (`[DETECT]`, `[INVESTIGATE]`, `[WORKSPACE]`, `[AI_ENGINE]`, `[TOOL]`, `[DOCKER]`, `[VERIFY]`, `[DELIVERY]`).

### 2. 🩺 `PipelineTimeline.tsx` (Visual State Machine)
* Sticky vertical timeline displaying each stage (`Detect`, `Investigate`, `Patch`, `Verify`, `Open_PR`).
* Shows exact execution durations and AI token consumption per stage.
* Bottom total metric displaying wall-clock elapsed time and cumulative tokens (e.g., `Total: 42s · 1.6K tokens`).

### 3. 🔍 `DiffCard.tsx` (Unified AST Diff Inspector)
* GitHub-grade code diff viewer highlighting context, additions (`+`), and deletions (`-`).
* Direct navigation link to the opened GitHub Pull Request.

### 4. 🎛️ `RepoSettingsPage.tsx` (Autonomous Strategy & Model Config)
* **Fix Automation Mode:** Select between Autonomous PR, Draft PR Only, and Triage Comment Only.
* **Sandbox Test Command Override:** Define custom container verification commands (e.g. `npm test -- --bail`, `pytest -x`, `go test ./...`, `mvn test`).
* **Gemini BYOK Engine Selector:** Dynamically queries available models from user's Google API key.
* **Sandbox Environment Secrets:** Injected safely into verification containers.

### 5. 📊 `TokenMeter.tsx` & `UsagePage.tsx` (Token Governance)
* Real-time token consumption meter tracking against daily quota (500K tokens).
* 30-day historical chart and breakdown between log investigation and code patch generation.

---

## 📡 Real-Time Telemetry (`useRunSSE.ts`)

The frontend uses native browser `EventSource` connections (`/api/runs/:id/events`) to stream updates with zero polling latency:
* `terminal_log`: Appends new log lines to the live terminal in real time.
* `step_progress`: Advances pipeline stages with durations and summaries immediately as backend steps resolve.

---

## 🚀 Running the Frontend Locally

```bash
# 1. Install dependencies
npm install

# 2. Start Vite dev server
npm run dev

# 3. Run unit tests
npm test -- --run

# 4. Build for production
npm run build
```

Dashboard starts at **http://localhost:5173**.
