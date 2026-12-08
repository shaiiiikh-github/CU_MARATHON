# CodeTrust AI

Comprehensive codebase audit and prioritized remediation plan. **No source code was modified during this audit**; all findings below are backed by direct inspection and live command execution.

---

## 1. Overview

### What It Does
CodeTrust AI is a full-stack AI code security auditing platform designed to scan source code line-by-line for security vulnerabilities and LLM-generated "hallucinated" security wrappers, store scan histories per user, generate remediation patches using a local LLM, and export PDF forensic reports.

### Architecture & Tech Stack
- **Frontend & API Gateway (`src/`)**: Next.js `16.1.6` (App Router, Turbopack, React `19.2.3`, React Compiler enabled), TypeScript `5`, Tailwind CSS `v4`, Framer Motion `12.34.0`, Lucide Icons, `next-themes`.
- **Authentication**: NextAuth v5 (`next-auth@5.0.0-beta.30`) with `@auth/prisma-adapter@2.11.1`, JWT session strategy, Google OAuth, GitHub OAuth, and Credentials (`bcryptjs`), plus password reset via `nodemailer@7.0.13`.
- **Database & ORM (`prisma/`)**: PostgreSQL (Neon) via Prisma `6.19.2` (`@prisma/adapter-pg@7.5.0` + `pg@8.20.0`).
- **ML & Remediation Backend (`backend/`)**: Python `3.10` Flask `3.x` API (`app.py`, `line_level_detect.py`) running a fine-tuned RoBERTa/GraphCodeBERT model (`backend/securecode_model_v5_final/model.safetensors`, ~498 MB) for `/scan`, and calling local Ollama (`qwen2.5-coder:1.5b` at `http://127.0.0.1:11434/api/generate`) for `/fix`.
- **PDF Reporting**: `pdf-lib@1.17.1` in `src/app/api/history/export/route.ts`.

### Entry Points & Connection Flow
1. **Browser -> Next.js (`src/app/**`)**: Public landing (`/`), auth pages (`/login`, `/signup`, `/forgot-password`, `/reset-password`), and app pages (`/dashboard`, `/analyze`, `/history`, `/reports`, `/settings`, `/support`). Route gating runs in `src/proxy.ts`.
2. **Next.js API Routes (`src/app/api/**`) -> PostgreSQL**: Authenticated routes call `auth()` (`src/auth.ts`) and query Neon PostgreSQL via `prisma` (`src/lib/prisma.ts`).
3. **Next.js `/api/scan` & `/api/fix` -> Flask ML Backend (`backend/app.py`)**: Proxies requests to `process.env.NEXT_PUBLIC_API_URL || "https://shaiiiikh1305-backend.hf.space"`.
4. **Flask `/fix` -> Ollama**: Sends vulnerable lines to `http://127.0.0.1:11434/api/generate`.

### How to Run Locally (Current State)
1. **Frontend**:
   - `npm ci` (requires network for `postinstall` `prisma generate`, or run `npx prisma generate` separately with network access)
   - `npm run dev` (serves on `http://localhost:3000`; note production `npm run build && npm run start` currently fails auth — see `CRIT-02`)
2. **ML Backend**:
   - Must be started **from inside `backend/`** (`cd backend && python app.py`) on port `7860` (starting from repo root crashes on `MODEL_PATH`; see `CRIT-08`).
   - Requires `ollama serve` running locally with `qwen2.5-coder:1.5b` pulled for `/fix` to work, and `.env` must define `NEXT_PUBLIC_API_URL=http://127.0.0.1:7860` (currently unset, so it defaults to the failing HF Space URL).

---

## 2. Current State Summary

### What Works (Verified)
- **Prisma Client & Neon DB connectivity**: Once `npx prisma generate` completes (with network access), `tsc --noEmit` exits `0`, and `prisma.user.count()` successfully queries Neon PostgreSQL (`USER_COUNT: 10`).
- **Next.js production build (with network)**: `npm run build` compiles all 23 routes cleanly when `fonts.googleapis.com` is reachable (`next/font/google` `Inter`).
- **Flask `/scan` inference (when run from `backend/`)**: Loads `securecode_model_v5_final` on CPU and returns `200` JSON line-level scan results via `app.test_client()`.
- **Development Auth API endpoints (`next dev`)**: `/api/auth/providers` and `/api/auth/session` return `200`, and `/api/history` and `/api/keys` correctly return `401` when unauthenticated.

### What Is Broken (Verified)
- **Production server (`npm run start`) auth & middleware**: Completely broken due to NextAuth v5 `UntrustedHost` error, returning `500` on `/api/auth/*` and **inverting** `src/proxy.ts` redirects so unauthenticated visitors on `/` and `/login` get `307 -> /dashboard`, while `/dashboard` serves `200 OK`.
- **Route protection**: `/analyze`, `/history`, `/reports`, `/settings`, and `/support` are completely unprotected in `src/proxy.ts` (`200 OK` unauthenticated even in `next dev`).
- **ESLint**: `npm run lint` fails with **6 errors** (`react-hooks/immutability`, `react-hooks/set-state-in-effect`).
- **Remote ML backend fallback**: `https://shaiiiikh1305-backend.hf.space/scan` drops connections (`connection was closed`), and local `/fix` returns `500` because Ollama is not running / fails to start locally.
- **Password reset email**: `EMAIL_USER` and `EMAIL_PASS` are absent from `.env`, causing `POST /api/auth/forgot-password` to crash with `500` for existing users (also leaking user existence).
- **Profile update API leak**: `PATCH /api/user/profile` returns the full `User` record including the `password` bcrypt hash.
- **Database migrations**: `prisma/migrations` does not exist (`prisma migrate status` reports database is unmanaged by Prisma Migrate), and `package.json` mixes `@prisma/client@6.19.2` with `@prisma/adapter-pg@7.5.0`.
- **Automated tests**: Zero unit, integration, or E2E tests exist anywhere in the repo.
- **UI/UX integrity**: Large portions of `/reports`, `/settings`, `/support`, `/history`, `Sidebar`, and `Navbar` contain hardcoded fake metrics, dead buttons, and non-persisted toggles.

### Overall Health Score: **3.5 / 10**
Core happy-path primitives (Prisma schema, NextAuth wiring in `dev`, GraphCodeBERT `/scan` model) exist, but production auth is critically broken, secrets/API leaks exist, lint fails, the ML fallback & Ollama fix pipeline fail out of the box, and half the dashboard UI is non-functional mockup code.

---

## 3. Critical Issues

- **ID:** `CRIT-01`
- **Severity:** Critical
- **Location:** `.env:12-19`, `.gitignore:34`, repository root (missing `.env.example`)
- **Problem:** Live credentials (Neon PostgreSQL password, Google OAuth secret, GitHub OAuth secret, `AUTH_SECRET`) are stored in `.env` on disk without an `.env.example` template, while required variables (`EMAIL_USER`, `EMAIL_PASS`, `NEXT_PUBLIC_API_URL` / `ML_BACKEND_URL`, `AUTH_TRUST_HOST`) are missing entirely. (While `.env` is currently ignored by `.gitignore`, rotating exposed secrets and providing `.env.example` is mandatory before collaboration/deployment.)
- **Evidence:** `.env` lines 12–19 contain live `DATABASE_URL`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_SECRET`, and `AUTH_SECRET`; `git ls-files .env` is empty, and `Test-Path .env.example` is `False`.
- **Fix:** Rotate the Neon DB password, Google/GitHub OAuth secrets, and `AUTH_SECRET`. Create `.env.example` documenting all required keys (`DATABASE_URL`, `AUTH_SECRET`, `AUTH_TRUST_HOST`, `NEXTAUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `EMAIL_USER`, `EMAIL_PASS`, `ML_BACKEND_URL`).
- **Effort:** Small

---

- **ID:** `CRIT-02`
- **Severity:** Critical
- **Location:** `src/auth.config.ts:3-39`, `src/proxy.ts:8-32`
- **Problem:** NextAuth v5 requires `trustHost: true` (or `AUTH_TRUST_HOST=true`) in production (`next start`). Without it, `req.auth` in `src/proxy.ts` fails with `UntrustedHost` and resolves to an error object instead of `null`. Because `src/proxy.ts:9` checks `const isLoggedIn = !!req.auth;`, `isLoggedIn` becomes `true` for every unauthenticated request, redirecting `/` and `/login` to `/dashboard` while allowing `/dashboard` to render (`200 OK`) and breaking `/api/auth/*` with `500`.
- **Evidence:** Running `npm run start` (`next start -p 3000`) and probing with `curl.exe -s -i`:
  - `GET /` -> `HTTP/1.1 307 Temporary Redirect`, `location: /dashboard`
  - `GET /login` -> `HTTP/1.1 307 Temporary Redirect`, `location: /dashboard`
  - `GET /dashboard` -> `HTTP/1.1 200 OK`
  - `GET /api/auth/providers` -> `HTTP/1.1 500 Internal Server Error`
  - Server stderr: `[auth][error] UntrustedHost: Host must be trusted. URL was: http://localhost:3000/api/auth/session.`
- **Fix:** Add `trustHost: true` to `authConfig` in `src/auth.config.ts` (and set `AUTH_TRUST_HOST=true` / `AUTH_URL` in `.env` for local runs), and validate `isLoggedIn` via `Boolean(req.auth?.user?.id)` in `src/proxy.ts:9`.
- **Effort:** Small

---

- **ID:** `CRIT-03`
- **Severity:** Critical
- **Location:** `src/proxy.ts:18-29`
- **Problem:** Route protection only checks `pathname.startsWith("/dashboard")`, leaving `/analyze`, `/history`, `/reports`, `/settings`, and `/support` completely accessible without authentication. Additionally, `isPublicRoute` checks `pathname === "/register"` (a route that does not exist; the app uses `/signup`), and omits `/forgot-password` and `/reset-password`.
- **Evidence:** Probing `next dev` unauthenticated returned `GET /dashboard -> 307 /login`, but `GET /analyze -> 200 OK`. `src/proxy.ts:18`: `const isPublicRoute = pathname === "/login" || pathname === "/register" || pathname === "/";`
- **Fix:** Replace the whitelist check in `src/proxy.ts:18-24` with explicit protected prefixes (`["/dashboard", "/analyze", "/history", "/reports", "/settings", "/support"]`) and update `authRoutes` to `["/login", "/signup", "/forgot-password", "/reset-password"]` (keeping `/` accessible without forcing redirect or explicitly deciding landing behavior).
- **Effort:** Small

---

- **ID:** `CRIT-04`
- **Severity:** Critical
- **Location:** `src/app/api/user/profile/route.ts:20-25`
- **Problem:** `PATCH /api/user/profile` returns the entire Prisma `User` record directly via `NextResponse.json(updatedUser)`, exposing the user's `password` bcrypt hash in the HTTP response. It also allows changing `email` without validation, uniqueness error handling, or resetting `emailVerified`.
- **Evidence:** `src/app/api/user/profile/route.ts:20-25`:
  ```ts
  const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: { name, email, bio }
  });
  return NextResponse.json(updatedUser);
  ```
- **Fix:** Add Zod/manual validation for `name` (non-empty string, max length) and `bio` (optional string, max length); disallow arbitrary unverified email replacement (or require re-verification and handle Prisma `P2002` conflict as `409`); and add explicit `select: { id: true, name: true, email: true, bio: true, image: true }` to `prisma.user.update`.
- **Effort:** Small

---

- **ID:** `CRIT-05`
- **Severity:** Critical
- **Location:** `src/app/api/scan/route.ts:32-41`, `src/app/api/fix/route.ts:64-75`, `backend/app.py:113-150`, `.env`
- **Problem:** `NEXT_PUBLIC_API_URL` is not set in `.env`, so both `/api/scan` and `/api/fix` fall back to `https://shaiiiikh1305-backend.hf.space`, which closes `/scan` connections. Even when pointed at a local `backend/app.py`, `/fix` fails with `500` whenever Ollama (`127.0.0.1:11434`) is not running or `qwen2.5-coder:1.5b` is not pulled.
- **Evidence:**
  - Probing `POST https://shaiiiikh1305-backend.hf.space/scan`: `HF_SCAN_ERR: The underlying connection was closed: A connection that was expected to be kept alive was closed by the server.`
  - Probing `POST /fix` via Flask `test_client()`: `FIX_RES: 500 {'error': 'Cannot connect to Ollama. Is the server running?'}`
  - Running `ollama list`: `Error: timed out waiting for server to start`
- **Fix:** Use a server-only env var `ML_BACKEND_URL` (defaulting to `http://127.0.0.1:7860` in development and requiring explicit production config), configure an HTTP timeout on Next.js and Flask requests, add a `/health` endpoint in `backend/app.py` that checks model + Ollama readiness, and surface clear `503 Service Unavailable` messages to the UI instead of swallowing errors.
- **Effort:** Medium

---

- **ID:** `CRIT-06`
- **Severity:** Critical
- **Location:** `backend/app.py:26-30`
- **Problem:** `MODEL_PATH` is resolved using `os.getcwd()`, so starting the Flask backend from the repository root (`python backend/app.py`) crashes immediately during `AutoTokenizer.from_pretrained(MODEL_PATH)`.
- **Evidence:** Running `python -c "import sys; sys.path.insert(0, 'backend'); import app"` from `D:\PROJECTS\Projectfinal` raised:
  `huggingface_hub.errors.HFValidationError: Repo id must use alphanumeric chars, '-', '_' or '.'. ... 'D:\PROJECTS\Projectfinal\securecode_model_v5_final'.`
- **Fix:** Change `backend/app.py:26` to:
  ```python
  BASE_DIR = os.path.dirname(os.path.abspath(__file__))
  MODEL_PATH = os.path.join(BASE_DIR, "securecode_model_v5_final")
  ```
- **Effort:** Small

---

- **ID:** `CRIT-07`
- **Severity:** Critical
- **Location:** `src/lib/mail.ts:3-38`, `src/app/api/auth/forgot-password/route.ts:14-65`, `.env`
- **Problem:** `EMAIL_USER` and `EMAIL_PASS` are missing from `.env`. When an existing user requests a password reset, `transporter.sendMail` throws and the endpoint returns `500`, whereas non-existent emails return `200` (`"If an account with that email exists..."`), creating both a broken password-reset feature and a user-enumeration oracle.
- **Evidence:** `.env` has no `EMAIL_USER` or `EMAIL_PASS`; `src/app/api/auth/forgot-password/route.ts:19-21` returns `200` if `!user`, while line 60 calls `await sendPasswordResetEmail(email, token)` inside the outer `try/catch` that returns `500` on line 65.
- **Fix:** Validate `EMAIL_USER` and `EMAIL_PASS` at startup/send time (failing fast with clear configuration logging without returning different HTTP statuses for existing vs non-existent emails), or switch to a transactional email provider API; wrap `sendPasswordResetEmail` error handling so the client response remains uniform (`202`/`200`) while logging delivery failures server-side.
- **Effort:** Small

---

- **ID:** `CRIT-08`
- **Severity:** Critical
- **Location:** `prisma/schema.prisma:89-96`, `src/app/api/keys/route.ts:14-53`
- **Problem:** User API keys (`ct_live_...`) are stored in plaintext in PostgreSQL (`ApiKey.key`), returned in full by `GET /api/keys`, cannot be revoked (no `DELETE` handler), and are never actually checked by any API endpoint.
- **Evidence:** `src/app/api/keys/route.ts:14-19` returns `prisma.apiKey.findMany(...)` unfiltered; line 39-45 saves `key: rawKey` unhashed.
- **Fix:** Store `keyHash = sha256(rawKey)` and `keyPrefix = rawKey.slice(0, 12)` in `ApiKey`; return `rawKey` only once in `POST /api/keys`; omit `keyHash` in `GET /api/keys`; add `DELETE /api/keys/[id]` scoped by `userId`; and either implement API-key bearer verification in `/api/scan` & `/api/fix` or remove the unused feature.
- **Effort:** Medium

---

## 4. Backend Issues

- **ID:** `BE-01`
- **Severity:** High
- **Location:** `package.json:14-15,27`, `prisma/schema.prisma:1-8`, `src/lib/prisma.ts:29-38`
- **Problem:** `package.json` mixes `@prisma/adapter-pg@^7.5.0` with `@prisma/client@^6.19.2` and `prisma@^6.19.2` (introduced in commit `75d9ce7`), requiring an unsafe `as unknown as ConstructorParameters<typeof PrismaPg>[0]` cast in `src/lib/prisma.ts:31`. Additionally, `prisma/migrations/` does not exist, and `postinstall: "prisma generate"` blocks offline `npm ci` by attempting to download binaries from `binaries.prisma.sh`.
- **Evidence:**
  - `prisma migrate status`: `No migration found in prisma/migrations. The current database is not managed by Prisma Migrate.`
  - `npm ci` in offline sandbox: `Error: request to https://binaries.prisma.sh/... failed, reason: getaddrinfo ENOTFOUND binaries.prisma.sh`
- **Fix:** Align all Prisma packages to the same major version (either `@prisma/client@^6.19.2` + `@prisma/adapter-pg@^6.19.x` with `previewFeatures = ["driverAdapters"]` if keeping v6, or upgrade all three to v7 cleanly) so the cast in `src/lib/prisma.ts:31` can be removed, and create an initial baseline migration (`prisma migrate dev --init` / `prisma migrate resolve`).
- **Effort:** Medium

---

- **ID:** `BE-02`
- **Severity:** High
- **Location:** `backend/requirements.txt:1-7`, `backend/securecode_model_v5_final/config.json:36`
- **Problem:** `backend/requirements.txt` pins `transformers==4.38.2`, `torch==2.2.1`, and `numpy==1.26.4`, whereas `securecode_model_v5_final` was saved with `transformers==5.1.0` and local Python runs `transformers==5.3.0` / `torch==2.13.0` / `numpy==2.2.6` (with `gunicorn` missing). Building the Docker image with `transformers==4.38.2` risks incompatible `config.json`/`safetensors` loading.
- **Evidence:** `backend/securecode_model_v5_final/config.json:36` shows `"transformers_version": "5.1.0"`; local package check printed `{'flask': '3.1.2', 'flask-cors': '6.0.1', 'requests': '2.32.5', 'transformers': '5.3.0', 'torch': '2.13.0', 'gunicorn': 'MISSING', 'numpy': '2.2.6'}`.
- **Fix:** Verify and pin `backend/requirements.txt` to the tested `transformers`/`torch`/`numpy` versions that load `securecode_model_v5_final` cleanly in Docker, and add `safetensors` explicitly.
- **Effort:** Small

---

- **ID:** `BE-03`
- **Severity:** High
- **Location:** `backend/line_level_detect.py:40,79-112`, `backend/securecode_model_v5_final/config.json:15-27`
- **Problem:** `securecode_model_v5_final` is a **3-class** model (`0: vulnerable`, `1: safe`, `2: hallucinated`), but `detect_lines` treats it as a 2-class model. If the model directly predicts `label == 2`, line 84 skips the confidence threshold check, line 92 assigns `label_name = "SAFE" if label == 1 else "VULNERABLE"` (mislabeling class 2 as `"VULNERABLE"`), and line 110 hardcodes `probs["hallucinated"]` to `0.0`. Conversely, when `FAKE_GUARDS` matches, `confidence` and `probs["hallucinated"]` are hardcoded to `0.99`.
- **Evidence:** `backend/securecode_model_v5_final/config.json:15-19`: `"id2label": { "0": "vulnerable", "1": "safe", "2": "hallucinated" }`. `backend/line_level_detect.py:92-110`.
- **Fix:** Update `detect_lines` to handle all 3 probabilities (`probs[0]`, `probs[1]`, `probs[2]` when `len(probs) > 2`), map `0 -> "VULNERABLE"`, `1 -> "SAFE"`, `2 -> "HALLUCINATED"`, apply confidence thresholding consistently, and report actual `probs[2]` alongside any `FAKE_GUARDS` override.
- **Effort:** Small

---

- **ID:** `BE-04`
- **Severity:** High
- **Location:** `backend/line_level_detect.py:19-25,88-89,106`
- **Problem:** `SKIP_PATTERNS` includes `"def"` without a trailing space (matching any identifier starting with `def`, e.g., `default_val`), as well as `"return "`, `"{"`, and `"}"`. Any matching line is forced to `label = 1` (`SAFE`), yet line 106 still reports `round(probs[1], 4)` as `confidence`—producing `"SAFE"` with `confidence: 0.0591` when the model predicted `0.9158` vulnerable.
- **Evidence:** Running `/scan` with `default_val = 1\ndefault_func()` returned:
  `[{'code': 'default_val = 1', 'confidence': 0.0591, 'label': 1, 'label_name': 'SAFE', 'line_number': 1, 'probs': {'hallucinated': 0.0, 'safe': 0.0591, 'vulnerable': 0.9158}}, ...]`
- **Fix:** Change `"def"` to `"def "`, remove `"return "` (return statements frequently contain SQLi/XSS sinks), match `"{"`/`"}"` only when the entire stripped line is a brace (`stripped in {"{", "}"}`), and skip `predict_window` before inference (or set `confidence: 1.0`) for true boilerplate lines.
- **Effort:** Small

---

- **ID:** `BE-05`
- **Severity:** High
- **Location:** `backend/app.py:16,50-63,75-154`, `backend/start.sh:4-10`
- **Problem:**
  1. `CORS(app)` (`backend/app.py:16`) allows unrestricted cross-origin requests to unauthenticated `/scan` and `/fix` endpoints.
  2. `requests.post("http://127.0.0.1:11434/api/generate", ...)` (`backend/app.py:113`) has no `timeout`, allowing hung Ollama requests to block workers indefinitely.
  3. Markdown fence stripping regex (`backend/app.py:131`) only matches `python`/`py`, leaving ```` ```javascript ```` / ```` ```js ```` fences in `fixed_code`.
  4. `backend/start.sh:10` uses `ollama pull qwen2.5-coder:1.5b || true` after a blind `sleep 10`, silently booting a broken `/fix` service if Ollama isn't ready or pull fails.
  5. No `GET /health` endpoint exists.
- **Evidence:** `backend/app.py:16,113-136` and `backend/start.sh:4-13`.
- **Fix:** Restrict CORS origins via env var (or internal shared secret header between Next.js and Flask), add `timeout=60` to `requests.post`, broaden code-fence regex to `r"```[a-zA-Z0-9_+-]*\s*(.*?)\s*```"`, replace `sleep 10` in `start.sh` with a readiness poll loop on `http://127.0.0.1:11434/api/tags`, fail on model pull error, and add `GET /health`.
- **Effort:** Small

---

- **ID:** `BE-06`
- **Severity:** High
- **Location:** `src/auth.config.ts:32-36`
- **Problem:** The `redirect` callback calls `new URL(url)` without a `try/catch` when `url` doesn't start with `/`. Any malformed callback URL throws an unhandled `TypeError: Invalid URL`.
- **Evidence:** `src/auth.config.ts:34`: `if (new URL(url).origin === baseUrl) return url;`
- **Fix:** Wrap `new URL(url)` in `try/catch` and fall back to `${baseUrl}/dashboard`.
- **Effort:** Small

---

- **ID:** `BE-07`
- **Severity:** High
- **Location:** `src/app/api/auth/signup/route.ts:7-35`, `src/app/api/auth/forgot-password/route.ts:8-58`, `src/app/api/auth/reset-password/route.ts:8-60`
- **Problem:**
  1. `signup` and `forgot-password` do not normalize emails (`trim().toLowerCase()`), allowing duplicate accounts with different casing (`User@x.com` vs `user@x.com`).
  2. `signup` and `reset-password` do not enforce minimum password length (`>= 6` or `>= 8`) on the server.
  3. `forgot-password` runs `upsert` with a newly generated random `token` in the `where` clause (so it never updates/replaces old tokens) and uses `.catch()` to run `deleteMany` + `create` as dead fallback logic; multiple valid reset tokens remain active simultaneously.
- **Evidence:** `src/app/api/auth/signup/route.ts:9-27`, `src/app/api/auth/forgot-password/route.ts:27-58`, `src/app/api/auth/reset-password/route.ts:10-15`.
- **Fix:** Normalize `email = String(rawEmail).trim().toLowerCase()` across signup, login (`authorize`), forgot-password, and profile routes; enforce `password.length >= 8` server-side; and replace the broken `upsert().catch(...)` in `forgot-password` with a single `prisma.$transaction` that deletes old tokens for `email` and creates the new token.
- **Effort:** Small

---

- **ID:** `BE-08`
- **Severity:** Medium
- **Location:** `src/app/api/scan/route.ts:24-70`, `src/app/api/fix/route.ts:27-89`
- **Problem:**
  1. Both routes read `process.env.NEXT_PUBLIC_API_URL` on the server (exposing backend URL intent via `NEXT_PUBLIC_` convention) and call `fetch(...)` without `AbortSignal.timeout`.
  2. `/api/scan` does not validate `typeof code === "string"`, whitespace-only code, or max size, and crashes with `500` if `mlData.scan_results` is missing/not an array.
  3. `/api/fix` does not verify `scanId` ownership in Prisma before calling the ML `/fix` endpoint when `code` and `scan_results` are provided in the request body (wasting compute on fake/unowned `scanId`s), and collapses all Flask errors into generic `"Internal Error"` `500`.
- **Evidence:** `src/app/api/scan/route.ts:25-49`; `src/app/api/fix/route.ts:39-75`.
- **Fix:** Validate input types and size limits (`code.trim().length > 0`, e.g., `<= 50_000` chars); verify `prisma.scanResult.findFirst({ where: { id: scanId, userId: session.user.id } })` unconditionally in `/api/fix`; add `signal: AbortSignal.timeout(30000)` (or higher for LLM fix); and propagate upstream `502`/`503` error messages safely.
- **Effort:** Medium

---

- **ID:** `BE-09`
- **Severity:** Medium
- **Location:** `src/app/api/history/export/route.ts:60-96`
- **Problem:** `pdf-lib`'s `StandardFonts.Helvetica` only supports WinAnsi characters; non-Latin characters or long strings crash `page.drawText` with an encoding error (`500`), and fixed column offsets clip/overlap long values. `Content-Disposition` filename is also unquoted.
- **Evidence:** `src/app/api/history/export/route.ts:60-94,103`.
- **Fix:** Sanitize/strip non-WinAnsi characters before `drawText`, quote `filename="codetrust-forensic-report-..."`, and add text truncation/wrapping helpers.
- **Effort:** Small

---

- **ID:** `BE-10`
- **Severity:** Medium
- **Location:** `src/app/api/keys/route.ts:34-49`, `src/app/api/history/route.ts:22-33`
- **Problem:**
  1. `POST /api/keys` passes unvalidated `name` directly to Prisma (non-string `name` throws `500`).
  2. `GET /api/history` calculates `score` with an arbitrary formula `10 - (vulnCnt * 1.5)` clamped to `0.1`, while `vulnerabilities` rows include `SAFE` lines (`label === 1`), meaning `history` fetches all lines of every scan unnecessarily instead of aggregating or filtering in DB.
- **Evidence:** `src/app/api/keys/route.ts:34-46`; `src/app/api/history/route.ts:14-34`.
- **Fix:** Validate `name` as a trimmed string (`1..64` chars) in `POST /api/keys`; filter `vulnerabilities: { where: { label: { not: 1 } } }` (or store `vulnCount` / add pagination `take`/`skip`) in `/api/history`.
- **Effort:** Small

---

- **ID:** `BE-11`
- **Severity:** Medium
- **Location:** Repository-wide (no test files or test scripts)
- **Problem:** There are zero automated tests for API routes, auth callbacks, Prisma queries, frontend components, or the Python ML/Flask backend. `backend/line_level_detect.py:124` even hardcodes downloading `microsoft/graphcodebert-base` from Hugging Face in its `__main__` smoke block instead of using local `MODEL_PATH`.
- **Evidence:** `package.json:5-11` has no `test` script; `Get-ChildItem` across the entire repo found zero `*.test.*`, `*.spec.*`, or `test_*.py` files.
- **Fix:** Add `pytest` tests for `backend/line_level_detect.py` and `backend/app.py` (mocking Ollama & testing `/scan` / `/fix` contracts), and add Vitest + Playwright tests for Next.js API routes and auth/scan flows.
- **Effort:** Large

---

## 5. Frontend Issues

- **ID:** `FE-01`
- **Severity:** High
- **Location:** `src/app/(app)/reports/page.tsx:77,84,119`, `src/app/(app)/settings/page.tsx:60,71`, `src/app/(auth)/reset-password/page.tsx:25`
- **Problem:** `npm run lint` fails with **6 ESLint errors** due to `react-hooks/immutability` (`triggerToast` referenced inside `useCallback` before declaration) and `react-hooks/set-state-in-effect` (calling `setState` synchronously inside `useEffect`).
- **Evidence:** `npm run lint` output:
  - `src/app/(app)/reports/page.tsx:77:13`: `` `triggerToast` is accessed before it is declared ``
  - `src/app/(app)/reports/page.tsx:84:9` & `119:9`: `react-hooks/set-state-in-effect`
  - `src/app/(app)/settings/page.tsx:60:13` & `71:13`: `react-hooks/set-state-in-effect`
  - `src/app/(auth)/reset-password/page.tsx:25:13`: `react-hooks/set-state-in-effect`
- **Fix:**
  - In `reports/page.tsx`: move `triggerToast` (memoized with `useCallback` and timer cleanup) above `loadReport`; derive `effectiveScanId = scanId ?? autoScanId` instead of mirroring `scanId` via `setResolvedScanId(scanId)` in `useEffect`.
  - In `settings/page.tsx`: derive initial tab or initialize state cleanly, and move session-sync/tab-sync logic out of synchronous `useEffect` `setState` (or use controlled form defaults/event handlers).
  - In `reset-password/page.tsx`: derive missing-token state directly from `!token` instead of calling `setError(...)` inside `useEffect`.
- **Effort:** Small

---

- **ID:** `FE-02`
- **Severity:** High
- **Location:** `src/app/layout.tsx:2,6`
- **Problem:** Importing `Inter` from `next/font/google` requires outbound network access to `fonts.googleapis.com` during `next build`. In offline CI/sandboxed environments, `npm run build` hangs indefinitely during the compile stage.
- **Evidence:** `npm run build` hung >90s in the offline sandbox (`buildStage: "compile"`), whereas running with network access (`BypassSandbox: true`) completed in `10.4s`.
- **Fix:** Bundle `Inter` locally via `next/font/local` (or `@fontsource/inter`) or add a clean system font fallback configuration so builds are deterministic offline.
- **Effort:** Small

---

- **ID:** `FE-03`
- **Severity:** High
- **Location:** `src/app/(app)/analyze/page.tsx:66-134,289-294,321-327`
- **Problem:**
  1. `handleAnalyze` never checks `res.ok`. When `/api/scan` returns `401` or `500` (plain text `"Unauthorized"` / `"Internal Error"`), `res.json()` throws `SyntaxError`, `catch` only logs to console, and `finally` sets `setAnalyzed(true)` with `scanResults = []`—displaying **"Zero vulnerabilities detected!"** on a failed scan.
  2. `handleGenerateFix` also ignores `!res.ok`, and if it sets `fixedCode = "Error connecting to the local backend."`, the **"Apply Fix Locally"** button replaces the user's code in the editor with that error message!
  3. `"Analyze Code"` button (`line 196`) is missing `text-white` (in light mode `--foreground` is `#0F172A`, reducing legibility on `bg-primary`).
- **Evidence:** `src/app/(app)/analyze/page.tsx:72-99,112-133,322-327`.
- **Fix:** Add an explicit `scanError` and `fixError` state; check `if (!res.ok)` before parsing JSON; only set `analyzed(true)` on successful `200` scan responses; render an error banner with retry; and disable `Apply Fix Locally` whenever `fixError` is present or `!fixedCode`.
- **Effort:** Small

---

- **ID:** `FE-04`
- **Severity:** Medium
- **Location:** `src/app/(app)/analyze/page.tsx:203-239`
- **Problem:** The custom overlaid editor (`<textarea>` stacked over `<pre>`) does not sync scroll positions (`scrollTop` / `scrollLeft`), uses `whitespace-pre` in `<pre>` while `<textarea>` wraps long lines (causing line numbers and vulnerability highlights to misalign vertically), and uses a naive word tokenizer that ignores JavaScript keywords (`const`, `let`, `function`, `=>`).
- **Evidence:** `src/app/(app)/analyze/page.tsx:204-238`.
- **Fix:** Add `wrap="off"` / `whitespace-pre` to `<textarea>`, attach `onScroll` to synchronize `preRef.current.scrollTop` and `scrollLeft` with `textAreaRef.current`, match padding (`pl-14 sm:pl-[4.5rem]`) identically between both layers, or replace with a lightweight editor such as CodeMirror (`@uiw/react-codemirror`).
- **Effort:** Medium

---

- **ID:** `FE-05`
- **Severity:** High
- **Location:** `src/app/(app)/reports/page.tsx:131-134,175-178,199-200,217-222,229-232,357`
- **Problem:**
  1. Stats summary renders fabricated numbers: `Neural Findings: findings.length + 22`, `Critical Path: '03'`, `High Alert: '09'`.
  2. Subtitle hardcodes `Legacy-API-Gateway` and `AI engine confidence: 98.4%`.
  3. Risk Mapping hardcodes `['Data Integrity', 'Privilege Escalation', 'Remote Execution']` with red dots for every finding.
  4. `ignoreFinding` only removes the item from client state (reappears on refresh).
  5. `Export` button (`line 218`) only shows a toast telling the user to use Dashboard instead.
  6. `triggerToast` creates an uncleaned `setTimeout`.
- **Evidence:** `src/app/(app)/reports/page.tsx:199-233,357`.
- **Fix:** Compute summary cards strictly from `findings` (`findings.length`, count of `CRITICAL`, count of `HIGH`/`HALLUCINATED`, `fixedIds.length`), compute average confidence from `findings` (`confidence`), wire `Export` to `/api/history/export` (or `/api/reports/[scanId]/export`), persist ignored findings in DB (or remove button until backed), and clear toast timeouts via `useRef`.
- **Effort:** Medium

---

- **ID:** `FE-06`
- **Severity:** High
- **Location:** `src/app/(app)/settings/page.tsx:58-83,107-128,217-219,240-250,288-421`
- **Problem:**
  1. `bio` is never initialized from `session.user.bio` and `update({ name, email })` omits `bio`, so saved bios never appear on reload.
  2. `Terminate Session` (`line 217`) is a `<Link href="/login">` that does not call `signOut()`, keeping the user logged in (which immediately bounces them back to `/dashboard`).
  3. `fetch('/api/keys')` (`line 78`) lacks `res.ok` checking; an error response breaks `apiKeys.map`.
  4. `Configure` (2FA), `Request Access`, avatar edit button (`line 240`), and all toggles in `Security`, `Alerts`, `Network`, and `Advanced` tabs are non-persistent local UI state that reset on navigation and do nothing on `Save Changes`.
- **Evidence:** `src/app/(app)/settings/page.tsx:58-63,78-82,117,217-219`.
- **Fix:** Sync `bio` via `session.user.bio` and pass `bio` to `update({ name, email, bio })`; replace `<Link href="/login">` with `<button onClick={() => signOut({ callbackUrl: "/login" })}>`; validate `res.ok` on `/api/keys`; and remove or clearly mark unimplemented settings tabs until backed by Prisma fields.
- **Effort:** Medium

---

- **ID:** `FE-07`
- **Severity:** Medium
- **Location:** `src/app/(app)/history/page.tsx:40-55,101,137-139,193-201`, `src/app/(app)/dashboard/page.tsx:30-44,70,138`
- **Problem:**
  1. Neither `Dashboard` nor `HistoryPage` displays an error state when `GET /api/history` fails (`!res.ok`), silently showing `"No scan archives found"`.
  2. `HistoryPage` `Filter` button (`line 137`) and severity legend pills (`lines 193-201`) have no `onClick` handlers.
  3. Both pages use blocking `window.alert()` on PDF export errors (`dashboard/page.tsx:70`, `history/page.tsx:101`).
  4. `Dashboard` `"New Audit"` CTA (`dashboard/page.tsx:138`) uses `bg-primary text-background`, which renders dark `#0F172A` text on `#3B82F6` blue in dark mode (poor contrast).
- **Evidence:** `src/app/(app)/dashboard/page.tsx:33-38,70,138`; `src/app/(app)/history/page.tsx:43-49,101,137-139,193-201`.
- **Fix:** Add explicit `error` states and inline toast banners instead of `alert()`; wire `Filter` and severity pills to filter `filteredHistory` by `risk`; change `text-background` on `Dashboard` primary CTA to `text-white`.
- **Effort:** Small

---

- **ID:** `FE-08`
- **Severity:** Medium
- **Location:** `src/app/(auth)/forgot-password/page.tsx:13-28`, `src/app/(auth)/reset-password/page.tsx:184`, `src/app/(auth)/login/page.tsx:18-39`, `src/app/(auth)/signup/page.tsx:21-56`
- **Problem:**
  1. `ForgotPasswordPage` (`line 28`) and `ResetPasswordPage` (`line 184`) wrap themselves in `min-h-screen` containers inside `(auth)/layout.tsx`, which already renders `min-h-screen` and `max-w-md`, causing vertical overflow and nested layouts.
  2. `ForgotPasswordPage` uses `button onClick` instead of `<form onSubmit>` and sets `setIsSubmitted(true)` unconditionally without checking `res.ok` or catching network errors.
  3. `LoginPage` and `SignupPage` lack `try/catch/finally` around `signIn`/`fetch`, leaving `isLoading` stuck `true` on network errors (`SignupPage` also crashes on non-JSON responses).
- **Evidence:** `src/app/(auth)/layout.tsx:13-38` vs `forgot-password/page.tsx:13-28` and `reset-password/page.tsx:184`; `login/page.tsx:18-38`; `signup/page.tsx:21-55`.
- **Fix:** Remove outer `min-h-screen` wrappers from `forgot-password/page.tsx` and `reset-password/page.tsx`; wrap `ForgotPasswordPage` inputs in `<form onSubmit>` and check `res.ok`; add `try/catch/finally` with safe JSON parsing in `LoginPage` and `SignupPage`.
- **Effort:** Small

---

- **ID:** `FE-09`
- **Severity:** Medium
- **Location:** `src/components/Navbar.tsx:33-133`, `src/components/Sidebar.tsx:45-50,113-136`, `src/app/(app)/support/page.tsx:8,20-27,53-82,133-168`, `src/app/(public)/page.tsx:132-137,220-252,405-411`
- **Problem:**
  1. `Navbar` search input (`line 44`) has no state/handler; profile dropdown does not close on Escape, outside click, or route click (`<Link href="/settings">`).
  2. `Sidebar` "Neural Quota" (`1,240 / 2,000 units`) is hardcoded and "Upgrade Tier" button has no handler.
  3. `SupportPage` FAQ search (`searchTerm`) never filters `faqs`, "Access Portal" cards are non-clickable `motion.div`s, and the contact form only runs `setTimeout(..., 2000)` without sending data anywhere.
  4. Landing page (`(public)/page.tsx`) "View Demo" links to `/signup`, Chrome/VS Code extension cards link to store homepages rather than actual extensions, and footer links all point to `href="#"`.
- **Evidence:** Direct inspection of `Navbar.tsx:44-116`, `Sidebar.tsx:113-136`, `support/page.tsx:8-82,133-168`, `(public)/page.tsx:132-137,405-410`.
- **Fix:** Wire `Navbar` search to `/history?q=...` (or remove until implemented) and add outside-click/`Escape` handling + `onClick={() => setShowProfile(false)}` on `<Link href="/settings">`; filter `faqs` by `searchTerm` in `SupportPage` and wire the support form to a real `/api/support` endpoint (or `mailto:`); replace placeholder links/quota cards with real data or remove them.
- **Effort:** Medium

---

- **ID:** `FE-10`
- **Severity:** Medium
- **Location:** `src/components/Navbar.tsx:33,60`, `src/components/Sidebar.tsx:45`, `src/app/(app)/settings/page.tsx:18,240`, `src/app/(app)/reports/page.tsx:291`, `src/app/(auth)/login/page.tsx:65-102`, `src/app/(auth)/signup/page.tsx:84-135`, `src/app/(app)/analyze/page.tsx:193,307`, `src/app/(auth)/reset-password/page.tsx:130`
- **Problem:** Widespread accessibility (WCAG) issues:
  - Icon-only `<button>` elements without `aria-label` (`Navbar` menu toggle, `Sidebar` close button, `AnalyzePage` reset & modal close, `ResetPasswordPage` password visibility toggle, `SettingsPage` avatar button).
  - Interactive `<div onClick>` elements without `role`, `tabIndex`, or keyboard handlers (`Navbar` profile trigger, `SettingsPage` toggle switches, `ReportsPage` accordion header).
  - Form `<label>` elements lacking `htmlFor` / `id` associations in `login`, `signup`, `forgot-password`, `reset-password`, `settings`, and `support`.
- **Evidence:** Direct JSX inspection across listed files.
- **Fix:** Replace clickable `<div>`s with native `<button type="button">` (and `role="switch"` + `aria-checked` for toggles), add `aria-label` to all icon-only buttons, and link every `<label htmlFor="...">` to its `<input id="...">`.
- **Effort:** Medium

---

## 6. Frontend-Backend Integration Issues

- **ID:** `INT-01`
- **Severity:** High
- **Location:** `prisma/schema.prisma:69`, `src/app/api/reports/[scanId]/route.ts:34-61`, `src/app/(app)/reports/page.tsx:70-74,144-166,399`
- **Problem:** Data model vs UI contract mismatch: `ScanResult` stores only a single file-level `fixedCode` string, yet `ReportsPage` renders per-finding `safeCode` diffs and per-finding **"Implement Security Patch"** buttons. Because `/api/reports/[scanId]` assigns `safeCode: scan.fixedCode` to every finding, clicking fix on one finding patches the entire snippet and flips *all* findings to `"Secured"` after reload.
- **Evidence:** `src/app/api/reports/[scanId]/route.ts:55`: `safeCode: scan.fixedCode || "Secure patch not generated yet."`; `src/app/(app)/reports/page.tsx:70-72`: `if (data.scan.fixedCode) { setFixedIds(data.findings.map((f) => f.id)); }`.
- **Fix:** Either move "Generate / Apply Security Patch" to the scan-level header (comparing `originalCode` vs `fixedCode` once per scan, matching the DB schema) OR store per-vulnerability remediations in `Vulnerability`.
- **Effort:** Medium

---

- **ID:** `INT-02`
- **Severity:** High
- **Location:** `src/app/api/scan/route.ts:5-15,58-65`, `src/app/api/reports/[scanId]/route.ts:49-57`, `prisma/schema.prisma:77-87`, `backend/line_level_detect.py:107-111`
- **Problem:** The Flask `/scan` response includes `probs: { vulnerable, safe, hallucinated }`, which `/api/scan` discards without saving. Meanwhile `Vulnerability` has no CWE, OWASP, or rationale fields, so `/api/reports/[scanId]` fabricates identical metadata (`CWE-89`/`A03:2021` for all `label === 0`, `CWE-20`/`A04:2021` for all `label === 2`) regardless of the actual code issue (e.g., command injection, XSS, path traversal).
- **Evidence:** `src/app/api/reports/[scanId]/route.ts:49-50,57`.
- **Fix:** Derive or return accurate CWE/OWASP metadata from the backend (or rule-based classifier / LLM analysis) and persist `cwe`, `owasp`, and `rationale` on `Vulnerability` instead of hardcoding `CWE-89` / `CWE-20`.
- **Effort:** Medium

---

- **ID:** `INT-03`
- **Severity:** Medium
- **Location:** `src/app/api/fix/route.ts:77-88`, `backend/app.py:85-89,146-153`
- **Problem:** When Flask `/fix` returns `200` with `"No issues to fix!"` (`fixed_code: original_code`), `/api/fix` overwrites `ScanResult.fixedCode` in Prisma with the unpatched code. When Flask `/fix` returns `500` (`Cannot connect to Ollama`), `/api/fix` throws and returns generic `"Internal Error"` `500`, hiding the actionable cause from `AnalyzePage` and `ReportsPage`.
- **Evidence:** `backend/app.py:85-89,146-150`; `src/app/api/fix/route.ts:73-88`.
- **Fix:** Parse JSON error details from `flaskResponse`, return structured `{ error }` JSON with `502`/`503` when the ML/Ollama backend is unreachable, and pass `mlData.message` through so the client displays meaningful feedback.
- **Effort:** Small

---

- **ID:** `INT-04`
- **Severity:** Medium
- **Location:** `src/app/(app)/settings/page.tsx:58-63,117`, `src/auth.config.ts:17-22`
- **Problem:** `bio` is configured in Prisma and `auth.config.ts`, and accepted by `PATCH /api/user/profile`, but `SettingsPage` never populates `bio` from `session.user.bio` and never passes `bio` to NextAuth's `update({ name, email })`.
- **Evidence:** `src/app/(app)/settings/page.tsx:58-63,117`.
- **Fix:** Add `setBio(session.user.bio || "")` (or fetch `/api/user/profile` GET) and call `await update({ name, email, bio })`.
- **Effort:** Small

---

- **ID:** `INT-05`
- **Severity:** Medium
- **Location:** `src/app/api/history/route.ts:38-48`, `src/app/api/scan/route.ts:24-56`, `prisma/schema.prisma:63-75`
- **Problem:** `AnalyzePage` lets users pick `Python` or `JavaScript`, yet `POST /api/scan` does not accept `language` or `projectName`, and `ScanResult` lacks those columns—causing `/api/history` to hardcode `project: 'CodeTrust Scan'`, `branch: 'main'`, and `language: 'Auto'` for every scan.
- **Evidence:** `src/app/api/history/route.ts:38-48`.
- **Fix:** Add optional `language` and `title`/`projectName` columns to `ScanResult` (via Prisma migration) and pass `selectedLang` from `AnalyzePage` to `POST /api/scan`.
- **Effort:** Small

---

- **ID:** `INT-06`
- **Severity:** Medium
- **Location:** `src/app/(app)/settings/page.tsx:328`, `src/app/api/keys/route.ts`, `src/app/api/scan/route.ts`, `src/app/api/fix/route.ts`
- **Problem:** `SettingsPage` states *"Create one to authenticate external neural scans"*, but neither `/api/scan` nor `/api/fix` accepts `ApiKey` authentication (`Authorization: Bearer ct_live_...`), making generated keys completely unusable.
- **Evidence:** `src/app/api/scan/route.ts:19-22` only checks `await auth()`.
- **Fix:** Add a shared `authenticateRequest(req)` helper checking session first, then `Authorization: Bearer <token>` hashed against `ApiKey.keyHash`, returning the owning `userId`.
- **Effort:** Medium

---

## 7. Frontend Optimization Plan

- **ID:** `OPT-01`
- **Severity:** High
- **Location:** `src/app/(app)/layout.tsx:14,29-76`
- **Problem:** `AppLayout` tracks `mousemove` in React state (`setMousePos({ x: e.clientX, y: e.clientY })`), forcing a full React re-render of the entire authenticated shell (`AppLayout`, `Sidebar`, `Navbar`, and page `children`) on every mouse move event (60–120+ times/sec), alongside 20 infinitely animating `motion.div` particles and `blur-[120px]` layers.
- **Evidence:** `src/app/(app)/layout.tsx:14,29-36,44-48`.
- **Fix:** Replace `useState` + `mousemove` with Framer Motion `useMotionValue` / `useSpring` (updates transform directly without React re-renders), disable on touch/reduced-motion devices (`matchMedia('(pointer: fine)')`), and replace the 20 JS-animated particle `motion.div`s with lightweight CSS or remove them.
- **Effort:** Small

---

- **ID:** `OPT-02`
- **Severity:** Medium
- **Location:** `src/app/(app)/analyze/page.tsx:213-236`
- **Problem:** On every keystroke in the editor, `code.split('\n').map(...)` and regex word splitting execute inline during render across the entire document.
- **Evidence:** `src/app/(app)/analyze/page.tsx:213-232`.
- **Fix:** Memoize the tokenized lines with `useMemo` keyed on `[code, scanResults, analyzed]` (or replace with CodeMirror).
- **Effort:** Small

---

- **ID:** `OPT-03`
- **Severity:** Medium
- **Location:** `src/app/(app)/history/page.tsx:225-230`, `src/app/api/history/route.ts:14-18`, `src/app/(app)/reports/page.tsx:281-288`
- **Problem:** `/api/history` fetches all `ScanResult` + all `Vulnerability` rows (including safe lines) unbounded, and `HistoryPage` renders every row with staggered Framer Motion delays (`delay: i * 0.05` -> 5 seconds for 100 rows). `ReportsPage` also uses `layout` on every finding card, triggering expensive FLIP measurements when toggling accordions.
- **Evidence:** `src/app/(app)/history/page.tsx:226-230`; `src/app/(app)/reports/page.tsx:282-288`; `src/app/api/history/route.ts:14-18`.
- **Fix:** Add server-side pagination (`?page=1&limit=20`) or cursor pagination to `/api/history` and `HistoryPage`, cap/remove per-row `delay`, and remove unnecessary `layout` prop on `ReportsPage` cards.
- **Effort:** Medium

---

- **ID:** `OPT-04`
- **Severity:** Low
- **Location:** `src/app/(app)/dashboard/page.tsx:46-74`, `src/app/(app)/history/page.tsx:77-105`, `src/app/globals.css:78-83,143-151,179-181`, `public/*.svg`
- **Problem:** Duplicated 28-line PDF blob download logic across `dashboard` and `history`, unused CSS classes/broken `animate-drift`, `.glass-hover` dropping opacity to `0.8` on hover, and 5 unused starter SVGs in `public/`.
- **Evidence:** `Select-String` confirmed `animate-drift` has no `.animate-drift` class in `globals.css` (only `@keyframes drift`), `.perspective-text` is unused, and `public/{file,globe,next,vercel,window}.svg` are unreferenced.
- **Fix:** Extract `downloadForensicReport()` into `src/lib/export.ts`, share `ScanHistoryItem` in `src/types/scan.ts`, remove unused CSS and unused `public/*.svg` files, and remove unused `clsx` & `tailwind-merge` dependencies from `package.json`.
- **Effort:** Small

---

## 8. AI Slop Cleanup List

- **ID:** `SLOP-01`
- **Severity:** Medium
- **Location:** `src/app/(app)/analyze/project.txt`, `backend/__pycache__/line_level_detect.cpython-310.pyc`, `backend/__pycache__/line_level_detect.cpython-312.pyc`, `Codeunnati_Marathonrnppt.pptx`, `public/file.svg`, `public/globe.svg`, `public/next.svg`, `public/vercel.svg`, `public/window.svg`
- **Problem:** Scratch files, compiled Python bytecode (`__pycache__/*.pyc`), a 1.7 MB PowerPoint deck, and unused Next.js starter SVGs are committed to git.
- **Evidence:** `git ls-files` listed all of the above files; `src/app/(app)/analyze/project.txt` contains only `hello codetrust`.
- **Fix:** `git rm` `project.txt`, `__pycache__/*.pyc`, unused `public/*.svg`, and move/remove the `.pptx` deck; add `__pycache__/` and `*.pyc` to `.gitignore`.
- **Effort:** Small

---

- **ID:** `SLOP-02`
- **Severity:** High
- **Location:** `src/app/(app)/reports/page.tsx:199-200,229-231,357`, `src/components/Sidebar.tsx:113-136`, `src/app/(app)/settings/page.tsx:246-250,288-421`, `src/app/(app)/support/page.tsx:13-27,64-82,137-141,191-195`, `src/app/(public)/page.tsx:263-280,340-390,405-411`
- **Problem:** Extensive fake/hardcoded placeholder data and fabricated compliance/security claims presented as real live metrics:
  - `ReportsPage`: `Legacy-API-Gateway`, `98.4%`, `findings.length + 22`, `'03'`, `'09'`, hardcoded `['Data Integrity', 'Privilege Escalation', 'Remote Execution']`.
  - `Sidebar`: `Neural Quota` `1,240 / 2,000 units` (`62%`) + dead `Upgrade Tier` button.
  - `SettingsPage`: `Enterprise Security Administrator`, `VERIFIED NODE`, `PREMIUM TIER`, fake `Configure` 2FA, `Neural Optimizer v4.0` `Request Access`, fake VPN/Dedicated IP/TLS Inspection/Custom DNS/Hardware Acceleration toggles.
  - `SupportPage`: `setTimeout(..., 2000)` fake ticket submission, fake `Access Portal` cards, fake `Alex Rivera` / `infra@codetrust.ai` / `+1 (888) NEURAL-AI`.
  - `LandingPage` & `AuthLayout`: false claims (`SOC2 Type II Compliant Infrastructure`, `Zero-Knowledge Architecture`, `256-bit RSA encryption`), dead `#` footer links, `© 2024 CodeTrust AI`.
- **Evidence:** Direct inspection of the cited line ranges.
- **Fix:** Replace fake numbers with real computed DB metrics (`ReportsPage`, `Sidebar`), remove unimplemented fake toggles/claims, wire real links/endpoints, and update copyright/copy to accurately describe the project.
- **Effort:** Medium

---

- **ID:** `SLOP-03`
- **Severity:** Low
- **Location:** `package.json:17,18,30`, `src/app/globals.css:143-151,179-181`, `src/app/api/reports/[scanId]/route.ts:56-57`
- **Problem:** Dead dependencies and unused code/styles: `clsx` and `tailwind-merge` are installed in `package.json` but never imported anywhere in `src/`; `dotenv` is in `dependencies` though only needed by `prisma.config.ts`; `@keyframes drift` has no `.animate-drift` class; `.perspective-text` is unused; `aiRationale` is returned by `/api/reports/[scanId]` and typed in `Finding` (`reports/page.tsx:19`) but never rendered.
- **Evidence:** `Select-String` across `src/` returned zero matches for `clsx`, `tailwind-merge`, `twMerge`, or `perspective-text`.
- **Fix:** Uninstall `clsx` and `tailwind-merge` (or actually use a `cn` helper), remove dead CSS rules (or define `.animate-drift`), and either render `aiRationale` or drop it from the API payload.
- **Effort:** Small

---

- **ID:** `SLOP-04`
- **Severity:** Low
- **Location:** `src/app/(auth)/login/page.tsx:29`, `src/app/(auth)/signup/page.tsx:20,40`, `src/app/(app)/analyze/page.tsx:37,79,111`, `src/app/(app)/settings/page.tsx:38`, `src/app/api/auth/forgot-password/route.ts:31-33,46-47`, `src/app/api/scan/route.ts:31`, `src/app/api/fix/route.ts:63`, `src/lib/mail.ts:21`, `backend/line_level_detect.py:80,118-127`
- **Problem:** Debug logs, emoji comments, misleading/stream-of-consciousness comments, and invalid inline CSS:
  - `login/page.tsx:29`: `console.log("SIGNIN RESPONSE:", res);`
  - `signup/page.tsx:20,40`: `// ✅ Create account`, `// ✅ auto login after signup`
  - `analyze/page.tsx:37,79,111`: `// Keep your other languages here...`, `// 👇 Capture the database ID!`, `// 👇 Pointing to your local API...`
  - `settings/page.tsx:38`: `// --- API KEYS STATE (Moved inside the component!) ---`
  - `forgot-password/route.ts:31-33,46-47`: indecisive comments about why the `upsert` doesn't work followed by a `.catch()` fallback.
  - `api/scan/route.ts:31`: `// 1. Send code to local Flask ML Backend` (while defaulting to HF Space).
  - `src/lib/mail.ts:21`: invalid CSS property `rounded: 12px;` (Tailwind utility syntax inside an HTML `style` string instead of `border-radius: 12px;`).
  - `backend/line_level_detect.py:80,118-127`: claims 2-class model and `"vital for your RTX 3050"` on a 3-class CPU Docker model.
- **Evidence:** Direct inspection of the exact lines above.
- **Fix:** Remove `console.log`, clean up misleading/conversational comments, fix `border-radius: 12px;` in `src/lib/mail.ts:21`, and consolidate duplicated helpers (`getRisk`, `downloadReport`, `ScanHistoryItem`, `getMlBackendUrl`).
- **Effort:** Small

---

## 9. Prioritized Fix Roadmap

### P0 — Production Blockers & Security Vulnerabilities (Fix First)
- [x] **1. Rotate secrets & add `.env.example`** (`CRIT-01`) — rotate Neon DB, Google/GitHub OAuth, and `AUTH_SECRET`; create `.env.example`; add `ML_BACKEND_URL`, `AUTH_TRUST_HOST`, `EMAIL_USER`, `EMAIL_PASS`.
  - *Changed:* Added `.env.example` with placeholder values and updated `.gitignore` (`!.env.example`); secret rotation skipped per user instruction.
- [x] **2. Fix NextAuth `trustHost` & `redirect` callback** (`CRIT-02`, `BE-06`) — add `trustHost: true` and `try/catch` in `src/auth.config.ts`.
  - *Changed:* Added `trustHost: true` and wrapped `new URL(url)` in `try/catch` in `src/auth.config.ts`.
- [x] **3. Fix `src/proxy.ts` route protection** (`CRIT-02`, `CRIT-03`) — check `Boolean(req.auth?.user?.id)` and protect `/dashboard`, `/analyze`, `/history`, `/reports`, `/settings`, `/support`; fix `/signup` route name.
  - *Changed:* Checked `Boolean(req.auth?.user?.id)` and enforced login redirects across `/dashboard`, `/analyze`, `/history`, `/reports`, `/settings`, and `/support`, replacing `/register` with `/signup`.
- [x] **4. Fix `PATCH /api/user/profile` password-hash leak & validation** (`CRIT-04`) — add `select` excluding `password`, validate inputs, prevent unverified email overwrite.
  - *Changed:* Added `USER_PROFILE_SELECT` excluding `password`, validated `name`/`bio`, and blocked unverified email changes in `src/app/api/user/profile/route.ts`.
- [x] **5. Fix `ApiKey` hashing, masking, and revocation** (`CRIT-08`, `BE-10`, `INT-06`) — hash keys with SHA-256, return plaintext only on creation, add `DELETE /api/keys/[id]`, and wire bearer auth into `/api/scan` & `/api/fix` (or remove API key claims).
  - *Changed:* Added `src/lib/api-auth.ts` (SHA-256 hashing + `resolveAuthenticatedUserId` bearer auth), `DELETE /api/keys/[id]`, masked `GET /api/keys`, one-time key reveal + revoke UI in `settings/page.tsx`, and bearer auth support in `/api/scan` & `/api/fix`.
- [x] **6. Fix auth input normalization, password policy, & forgot-password flow** (`CRIT-07`, `BE-07`) — normalize emails, enforce server-side password length, fix `forgot-password` token transaction, handle missing SMTP config cleanly without user enumeration.
  - *Changed:* Normalized emails across `auth.ts`, `signup`, `forgot-password`; enforced 8-char password minimum; replaced broken `upsert` with `$transaction`; validated SMTP credentials in `mail.ts` and prevented user enumeration on `forgot-password`.
- [x] **7. Fix Python `MODEL_PATH` & ML backend URL routing** (`CRIT-05`, `CRIT-06`) — resolve `MODEL_PATH` relative to `__file__`, switch Next.js API routes to `ML_BACKEND_URL`, add `/health`, and handle Ollama outages gracefully.
  - *Changed:* Resolved `MODEL_PATH` relative to `__file__`, added `GET /health` and `503` Ollama outage handling in `backend/app.py`, and added `src/lib/ml-client.ts` (`ML_BACKEND_URL`) with timeouts and upstream error propagation in `/api/scan` and `/api/fix`.

### P1 — Broken Core Functionality, Build & Lint Failures
- [x] **8. Align Prisma versions & add migrations** (`BE-01`) — align `@prisma/client`, `prisma`, and `@prisma/adapter-pg` versions; remove unsafe `as unknown` cast; create baseline `prisma/migrations`.
  - *Changed:* Downgraded `@prisma/adapter-pg` to `^6.19.3` matching Prisma v6, removed `as unknown` cast in `src/lib/prisma.ts`, and generated local baseline migration `prisma/migrations/0001_init/migration.sql` without modifying the live DB.
- [x] **9. Fix ML 3-class detection & `SKIP_PATTERNS` bugs** (`BE-03`, `BE-04`, `BE-05`, `BE-02`) — handle class `2` directly in `line_level_detect.py`, fix `"def"`/`"return "`/`"{"` patterns, broaden code-fence regex, add `requests` timeout, fix `start.sh` readiness loop, align `requirements.txt` with `transformers==5.x`.
  - *Changed:* Updated `line_level_detect.py` for 3-class labels & fixed `SKIP_PREFIXES`/`EXACT_SKIP_LINES`, restricted CORS & broadened fence regex in `app.py`, added readiness poll in `start.sh`, and aligned `requirements.txt` to `transformers>=5.1.0,<6.0.0`.
- [x] **10. Fix all 6 ESLint errors** (`FE-01`) — refactor `reports/page.tsx`, `settings/page.tsx`, and `reset-password/page.tsx`.
  - *Changed:* Removed synchronous `setState` in `useEffect` and declared `triggerToast` before use in `reports/page.tsx`, `settings/page.tsx`, and `reset-password/page.tsx`.
- [x] **11. Fix offline Google Font build dependency** (`FE-02`) — switch `Inter` to local font loading or resilient fallback in `src/app/layout.tsx`.
  - *Changed:* Removed network-dependent `next/font/google` `Inter` import from `src/app/layout.tsx`, relying on the system/`Inter` CSS stack in `globals.css` so builds work deterministically offline.
- [x] **12. Fix `AnalyzePage` error handling, editor scroll sync, and fix-application guard** (`FE-03`, `FE-04`, `INT-03`).
  - *Changed:* Added `scanError`/`fixError` states and HTTP `!res.ok` checks in `AnalyzePage`, guarded `Apply Fix Locally`, synced editor scroll & `wrap="off"`, and validated input sizes and `scanId` ownership in `/api/scan` and `/api/fix`.
- [x] **13. Align `ReportsPage` / `/api/reports/[scanId]` / `/api/fix` contract & remove fake stats** (`INT-01`, `INT-02`, `FE-05`, `SLOP-02`).
  - *Changed:* Removed fabricated stats/CWE/OWASP/Risk Mapping in `ReportsPage` & `/api/reports/[scanId]`, moved remediation to scan-level `originalCode` vs `fixedCode`, added `src/lib/export.ts`, and wired PDF `Export`.
- [x] **14. Fix `SettingsPage` `bio` sync & `Terminate Session` signOut** (`FE-06`, `INT-04`).
  - *Changed:* Synced `bio` from `session.user.bio` and passed `bio` in `update()`, replaced `Terminate Session` link with `signOut({ callbackUrl: '/login' })`, surfaced save errors, and removed unbacked fake settings tabs/badges.
- [x] **15. Fix `HistoryPage`, `Dashboard`, and `(auth)` error states & layouts** (`FE-07`, `FE-08`, `BE-09`, `INT-05`).
  - *Changed:* Extracted shared `ScanHistoryItem` & `computeScanRisk`, sanitized WinAnsi PDF export text, wired `HistoryPage` risk filter & inline error states (removing `alert()`), fixed `Dashboard` CTA contrast, and removed nested `min-h-screen` + added error handling on `(auth)` pages.

### P2 — Optimizations, Cleanup, Accessibility & Tests
- [x] **16. Fix `AppLayout` mousemove re-renders & heavy animations** (`OPT-01`, `OPT-02`, `OPT-03`).
  - *Changed:* Replaced `AppLayout` `useState` mouse tracking with `useMotionValue`/`useSpring` and removed 20 infinite particle loops, memoized `AnalyzePage` code lines, and added `HistoryPage` pagination without per-row animation delays.
- [x] **17. Fix accessibility (labels, keyboard nav, `aria-label`, `role="switch"`)** (`FE-10`).
  - *Changed:* Converted `Navbar` profile trigger to a keyboard-accessible button with Escape/outside-click handling, added `aria-label` to all icon buttons, and linked `<label htmlFor>` to inputs across auth forms (`role="switch"` toggles removed with unbacked mock settings).
- [x] **18. Wire or remove mock UI (`Navbar` search, `Sidebar` quota, `SupportPage` form, landing page `#` links)** (`FE-09`, `SLOP-02`).
  - *Changed:* Wired `Navbar` search to `/history?q=...` and `SupportPage` search to filter FAQs, linked real app routes, removed fake `Sidebar` quota card, fake ticket form, false compliance claims, and `#` footer links, and updated copyright year.
- [x] **19. Clean up AI slop, dead CSS, unused deps, and tracked junk files** (`OPT-04`, `SLOP-01`, `SLOP-03`, `SLOP-04`).
  - *Changed:* Removed tracked `project.txt`, `__pycache__/*.pyc`, and unused `public/*.svg` assets; ignored `__pycache__/`; removed dead CSS rules (`@keyframes drift`, `.particle`, `.perspective-text`); uninstalled unused `clsx` & `tailwind-merge`.
- [x] **20. Add automated test suite (`pytest` + Vitest + Playwright)** (`BE-11`).
  - *Changed:* Added `backend/tests/test_backend.py` (`pytest`, 5 tests) and `tests/unit.test.ts` (`npm test` via Node 22 `--experimental-strip-types`, 9 tests), and enabled `allowImportingTsExtensions` in `tsconfig.json`.

---

## 10. Verification Checklist

Run these checks after implementing the fixes above to confirm each category is resolved:

1. **Static & Build Gates**
   - [x] `npm run lint` exits `0` with `0 errors` and `0 warnings`.
   - [x] `npx tsc --noEmit` exits `0`.
   - [x] `npm run build` exits `0` even in an offline environment (after `prisma generate`).
   - [ ] `npx prisma migrate status` reports database schema is up to date with `prisma/migrations` *(local baseline created in `prisma/migrations/0001_init`; not applied to live Neon DB per safety constraint)*.
2. **Production Server Auth & Access Control (`npm run start`)**
   - [x] `GET /` returns `200` (landing page), `GET /login` returns `200`, `GET /api/auth/providers` returns `200` (no `UntrustedHost` in stderr).
   - [x] Unauthenticated `GET` to `/dashboard`, `/analyze`, `/history`, `/reports`, `/settings`, `/support` all return `307` redirecting to `/login`.
   - [x] Unauthenticated requests to `/api/scan`, `/api/fix`, `/api/history`, `/api/history/export`, `/api/reports/[scanId]`, `/api/keys`, `/api/user/profile` all return `401`.
   - [ ] `PATCH /api/user/profile` response JSON does **not** contain `password` *(enforced by `USER_PROFILE_SELECT` in code; unverified against an authenticated live session)*.
   - [ ] `GET /api/keys` response JSON does **not** contain raw `ct_live_...` keys or `keyHash` *(enforced by `maskStoredApiKey` in code; unverified against an authenticated live session)*.
3. **ML Backend & Integration**
   - [x] Starting Flask from repo root (`python backend/app.py`) succeeds without `HFValidationError`.
   - [x] `GET http://127.0.0.1:7860/health` returns `200` reporting model + Ollama status.
   - [x] `POST /scan` on `default_val = 1` does not falsely skip the line as a `def` function; 3-class outputs (`0`, `1`, `2`) map to `VULNERABLE`, `SAFE`, `HALLUCINATED` with accurate confidence.
   - [ ] Triggering a scan failure (`backend` stopped) on `/analyze` shows an error banner instead of `"Zero vulnerabilities detected!"` *(implemented in code; interactive browser click-through not run)*.
   - [x] Triggering `/api/fix` with Ollama stopped returns `503` from backend *(and `AnalyzePage` disables `Apply Fix Locally` on `fixError`; interactive browser click-through not run)*.
   - [ ] Clicking `Terminate Session` in `/settings` clears the auth cookie and redirects to `/login` without bouncing back to `/dashboard` *(wired to `signOut({ callbackUrl: '/login' })`; interactive browser click-through not run)*.
4. **Tests & Clean Repo**
   - [x] `pytest` passes all backend unit/API tests (`backend/tests/test_backend.py`: 5 passed).
   - [x] Frontend/unit tests pass (`npm test`: 9 passed).
   - [x] `git ls-files` contains no `.env`, `*.pyc`, `project.txt`, or unused starter SVGs.
