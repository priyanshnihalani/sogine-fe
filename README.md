# Soigné 🩺✨

> **The Autonomous Self-Healing CI/CD Engine for GitHub**  
> When your GitHub Actions pipeline fails, Soigné intercepts the build, isolates the regression, synthesizes a surgical fix with Google Gemini BYOK, verifies the patch inside an isolated sandbox, and delivers a verified Pull Request—in under 45 seconds.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?style=flat&logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react&logoColor=black)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+-4169E1?style=flat&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-7.0+-2D3748?style=flat&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Docker](https://img.shields.io/badge/Docker-Sandbox-2496ED?style=flat&logo=docker&logoColor=white)](https://www.docker.com/)
[![Gemini](https://img.shields.io/badge/Google%20Gemini-BYOK-8E75C2?style=flat&logo=google-gemini&logoColor=white)](https://ai.google.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

## 📖 The Story of Soigné

In French, **soigné** describes something crafted with meticulous attention to detail, elegance, and thoroughness.

In modern software development, Continuous Integration was meant to give teams velocity and confidence. Instead, developers spend hours every week dealing with **CI fatigue**:
* A missing bracket or dangling semicolon breaks a 15-minute test run.
* A subtle type mismatch prevents a pull request from merging late in the sprint.
* Developers context-switch away from high-leverage feature work just to wade through thousands of lines of raw terminal logs.

We asked a simple question:  
**What if your CI pipeline didn't just notify you when a build broke, but actively diagnosed the failure, tested a surgical fix in isolation, and prepared the solution for you?**

That is **Soigné**. It acts as an autonomous on-call engineer sitting between GitHub Actions and your repository: always vigilant, never guessing, and never submitting code that hasn't passed local compiler and test validation first.

---

## 🛑 The Problem Soigné Solves

Traditional CI/CD systems are entirely **passive**:

```
Developer pushes code ➔ GitHub Actions runs ➔ Build fails (❌) ➔ Developer context-switches 
➔ Digs through 2,000 lines of logs ➔ Finds typo on line 42 ➔ Fixes manually ➔ Pushes again
```

This passive feedback loop leads to:
1. **Wasted Engineering Hours:** Engineers spending 20–30% of their time babysitting broken builds.
2. **Context Switching Costs:** Losing flow state to fix trivial syntax, import, or assertion errors.
3. **Flaky & Blind AI Commits:** Existing "AI fix" tools often push unverified code straight to branches, causing secondary pipeline breaks.

---

## 💡 The Solution: How Soigné Works

Soigné introduces a closed-loop, deterministic healing pipeline that takes a broken workflow run and delivers a verified fix in under 45 seconds:

```
                  [ GitHub Actions Build Fails ]
                                │
                                ▼ (Webhook)
                  [ 1. Guardrails & Staleness ]
                     ├── Stale commit? ──► Skip (0 tokens wasted)
                     └── Self-branch?  ──► Stop (No recursive loops)
                                │
                                ▼
                  [ 2. Matrix Log Scraper ]
                     └── Extracts failure type, target file, & stack trace
                                │
                                ▼
                  [ 3. Ephemeral Workspace ]
                     └── Clones clean repository commit into isolation
                                │
                                ▼
                  [ 4. Gemini BYOK Agent ]
                     └── Surgical patch generation (reads & edits code)
                     └── Dynamic failover on 429 / 503 / 404
                                │
                                ▼
                  [ 5. Sandbox Verification ]
                     └── Runs `testCommand` / language compiler
                     ├── Fails? ──► Feed compiler error back (Up to 3 retries)
                     └── Passes! 
                                │
                                ▼
                  [ 6. Autonomous Delivery ]
                     └── Opens GitHub Pull Request (or Draft PR)
                                │
                                ▼
                  [ 7. Live SSE Stream ]
                     └── Real-time terminal log displayed on dashboard
```

---

## 🌐 Supported Tech Stacks & Languages

Soigné is built to be language-agnostic. Out of the box, it inspects your repository, extracts failure diagnostics from test runners, and verifies patches before pushing code.

### Supported Language Matrix

| Language / Stack | File Extensions | Default Sandbox Verification | Recommended `testCommand` Override | Popular Frameworks Supported |
| :--- | :--- | :--- | :--- | :--- |
| **JavaScript / TypeScript** | `.js`, `.jsx`, `.ts`, `.tsx`, `.mjs` | `node --check`, AST integrity | `npm test -- --bail` or `pnpm test` | Vitest, Jest, Mocha, Bun, Node Test Runner |
| **Python** | `.py` | `python -m py_compile "<file>"` | `pytest -x` or `python -m unittest` | Pytest, Unittest, Poetry, Pipenv, Flake8 |
| **Java** | `.java` | `javac "<file>"` | `mvn test -DfailIfNoTests=false` | JUnit 5, TestNG, Maven, Gradle |
| **Go** | `.go` | `go vet "<file>"` | `go test ./... -v -failfast` | Go Test, Ginkgo, Testify |
| **Rust** | `.rs` | `cargo check` | `cargo test` | Cargo Test, Tokio, Rust standard tests |

### How the Sandbox Test Command Override Works
Under **Repo Settings $\rightarrow$ Sandbox Test Command Override**, developers can define the exact command executed inside the isolated workspace container:
* Enter `npm test -- --bail` for fast-failing Node.js projects.
* Enter `pytest -x` for Python projects to stop immediately upon first error.
* Enter `go test ./...` for Go modules.

If the command exits with code `0`, Soigné considers the repair verified and raises the Pull Request.

---

## 🧠 Google Gemini BYOK (Bring Your Own Key)

Soigné relies on **Google Gemini** for high-speed, deep-reasoning code repair:

### 1. Zero Vendor Lock-in (BYOK)
You bring your own Google AI Studio API key. Your key is encrypted with **AES-256-GCM** before being stored in your local PostgreSQL database.

### 2. Live Model Discovery
Soigné dynamically queries `GET /v1beta/models` using your key to discover which models are active and available in your tier (e.g. `gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-1.5-flash`).

### 3. Automatic Zero-Downtime Failover
If Google returns:
* `429 (Resource Exhausted / Rate Quota)`
* `503 (Model Overloaded)`
* `404 (Model Not Found / Deprecated)`

Soigné dynamically fails over to the next best available model in real time without failing the run.

### 4. Transparent Token Tracking
Token counts are extracted directly from API response metadata (`usage_metadata`) and recorded in PostgreSQL. You can view your exact prompt, candidate, and total token usage in the **Token Analytics** dashboard.

---

## 🚀 How to Use Soigné (Developer Walkthrough)

### Step 1: Clone and Install Dependencies

```bash
git clone https://github.com/priyanshnihalani/soigne.git
cd soigne

# Install backend dependencies
cd git_heal_be
npm install

# Install frontend dependencies
cd ../git_heal_fe
npm install
```

### Step 2: Configure Environment Variables

Create `.env` in `git_heal_be`:
```env
PORT=3001
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/soigne_db?schema=public"
ENCRYPTION_KEY="0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
GITHUB_APP_ID="your-github-app-id"
GITHUB_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\n..."
GITHUB_WEBHOOK_SECRET="your-webhook-secret"
GEMINI_API_KEY="AIzaSy..."
```

Create `.env` in `git_heal_fe`:
```env
VITE_API_BASE_URL="http://localhost:3001/api"
```

### Step 3: Run Database Migrations

```bash
cd git_heal_be
npx prisma db push
```

### Step 4: Start the Platform

In terminal 1 (Backend):
```bash
cd git_heal_be
npm run dev
# Server running at http://localhost:3001
```

In terminal 2 (Frontend):
```bash
cd git_heal_fe
npm run dev
# Dashboard running at http://localhost:5173
```

### Step 5: Connect GitHub Webhooks

To forward GitHub Actions failure events to your local instance, use a webhook forwarder such as [Smee.io](https://smee.io/):

```bash
npx smee-client --url https://smee.io/YOUR_SMEE_CHANNEL --target http://localhost:3001/api/webhooks/github
```

In your GitHub repository:
1. Navigate to **Settings $\rightarrow$ Webhooks $\rightarrow$ Add webhook**.
2. **Payload URL:** Your Smee channel URL.
3. **Content type:** `application/json`.
4. **Events:** Check **Workflow runs** (`workflow_run`).

### Step 6: Experience Autonomous Self-Healing

1. Make a typo or break a test assertion on your repository branch and push to GitHub.
2. GitHub Actions runs and fails.
3. Open `http://localhost:5173`:
   - Watch the **Live Streaming Terminal** output the log scrape, reasoning phase, and sandbox verification.
   - Within seconds, Soigné opens a verified Pull Request on GitHub with the exact diff and diagnostic explanation.

---

## 🖥️ Live Streaming Terminal & Dashboard

The frontend dashboard provides full transparency into the autonomous agent:
* **Live Terminal Stream:** Color-coded Server-Sent Events (SSE) streaming every file read, edit, compiler output, and git operation live.
* **Root Cause Tab:** Displays extracted error lines with code highlights and actionable recommendations.
* **Proposed Patch Tab:** Unified color-coded git diff (`+` additions, `-` deletions).
* **Sandbox Results Tab:** Execution times, compiler status, and verified test suites.
* **Agent Reasoning Tab:** Step-by-step breakdown of agent hypotheses and repair decisions.

---

## 🛡️ Guardrails & Safety Architecture

* **Loop Prevention Guard:** Rejects any runs triggered on branches prefixed with `soigne/fix-*` or authored by bots, preventing infinite CI loops.
* **Staleness Gatekeeper:** Inspects the current branch `HEAD` SHA. If the commit is superseded by a newer push, healing is safely aborted to save tokens and prevent merge conflicts.
* **Isolated Ephemeral Workspaces:** All patch experiments are conducted in isolated directories (`.workspaces/${runId}`) and cleaned up immediately after verification.
* **Protected Branch Security:** Soigné never pushes directly to protected branches; fixes are exclusively delivered as Pull Requests.

---

## 📄 License

This project is open-source software licensed under the MIT License. See [LICENSE](LICENSE) for terms.
