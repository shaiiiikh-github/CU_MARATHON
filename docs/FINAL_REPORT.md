# CodeTrust AI — Final Remediation & Verification Report

**Date:** 2026-12-25  
**Scope:** Phases 1–4 (Detection rules, Fix-generation guardrails, Dependency & secret security, Live verification). Local source and tests updated; **not yet pushed or deployed** to GitHub, Vercel, Hugging Face Spaces, or production Neon PostgreSQL.

---

## 1. What Was Fixed

### Phase 1 — Hybrid Rule + ML Detection
- **Deterministic Python & JavaScript security rules** ([`backend/line_level_detect.py`](../backend/line_level_detect.py)):
  - Added `check_rules` covering:
    1. `Code Injection (eval/exec)` — `eval(...)` / `exec(...)` / `window.eval(...)` on variables or dynamic expressions (ignores comments, function definitions, regex `.exec()`, and static literals such as `eval("1 + 2")`).
    2. `Command Injection (python -c / sh -c)` — list-form `["sh", "-c", var]` / `["python3", "-c", var]` and interpolated shell strings with `-c` (ignores static list literals).
    3. `Command Injection (os.system)` — `os.system(...)`.
    4. `Command Injection (shell=True)` — Python `shell=True` and JavaScript/Node `shell: true`.
    5. `Insecure Deserialization (pickle.loads)` — `pickle.loads(...)` and `pickle.load(...)`.
    6. `DOM XSS (innerHTML)` — `.innerHTML =` / `+=` with non-static / user data (ignores static literals such as `el.innerHTML = ""`).
    7. `SQL Injection (string-built query)` — SQL (`SELECT ... FROM`, `INSERT INTO`, `UPDATE ... SET`, `DELETE FROM`) built via Python f-strings, JS `` `${...}` `` templates, `.format(...)`, `%` formatting, or dynamic `+` concatenation (leaves parameterized tuple/array queries and static literal joins untouched).
  - Updated `detect_lines` so rule matches run before `is_boilerplate` and ML inference and always return `label: 0` (`VULNERABLE`), `rule_name`, `detection_source: "rule"`, `confidence: null`, and `probs: null` regardless of ML confidence or `FAKE_GUARDS`.
- **Rule attribution without fake confidence** ([`src/lib/scan-utils.ts`](../src/lib/scan-utils.ts), [`src/app/api/scan/route.ts`](../src/app/api/scan/route.ts), [`src/app/api/reports/[scanId]/route.ts`](../src/app/api/reports/%5BscanId%5D/route.ts), [`src/app/api/fix/route.ts`](../src/app/api/fix/route.ts)):
  - Stored rule metadata without altering the Prisma DB schema (`"VULNERABLE: <ruleName>"` + sentinel `-1` in `Vulnerability`) and normalized responses so rule findings return `ruleName` and `confidence: null` (eliminating synthetic `-100%` or `0.9` values).
- **UI copy & rule display** ([`src/app/(app)/analyze/page.tsx`](../src/app/(app)/analyze/page.tsx), [`src/app/(app)/reports/page.tsx`](../src/app/(app)/reports/page.tsx)):
  - Replaced `"Zero vulnerabilities detected!"` with `"No issues found. This does not guarantee the code is safe."`
  - Displayed `Rule: <rule_name>` on rule-matched cards instead of a percentage, and updated Reports to display `"Deterministic rules"` when findings are rule-detected.

### Phase 2 — Fix Generation Guardrails
- **Hardened fix prompt** ([`backend/app.py`](../backend/app.py)):
  - Updated `/fix` prompt rules to explicitly forbid `eval()`/`exec()` on dynamic inputs, `python -c`/`sh -c` with variables, `os.system()`, `shell=True`/`shell: true`, `pickle.loads()`/`pickle.load()`, dynamic `.innerHTML`, and string-built SQL queries.
- **Post-generation verification gate** ([`backend/line_level_detect.py`](../backend/line_level_detect.py), [`backend/app.py`](../backend/app.py)):
  - Added `find_rule_violations(code)` reusing `check_rules` and rejected any empty or unsafe LLM output with HTTP `422` (`Generated fix rejected because it contains unsafe patterns: line <N> (<rule_name>).`) without returning `fixed_code` or overwriting saved fixes in Prisma.
- **20+20 snippet corpus tests** ([`backend/tests/test_backend.py`](../backend/tests/test_backend.py)):
  - Added 22 safe and 23 unsafe Python/JavaScript snippet tests verifying rule accuracy, prompt rules, `200` acceptance of safe fixes, and `422` rejection of unsafe fixes.

### Phase 3 — Package Updates & Shared-Secret Endpoint Protection
- **npm updates** ([`package.json`](../package.json), `package-lock.json`):
  - Upgraded `next` (`16.1.6` → `16.5.3`), `eslint-config-next` (`16.1.6` → `16.5.3`), `next-auth` (`5.0.0-beta.30` → `5.0.0-beta.32`), `@auth/prisma-adapter` (`2.11.1` → `2.11.3`), `nodemailer` (`7.0.13` → `8.0.11`), plus transitive `npm audit fix` updates.
  - Reduced `npm audit` from **28 (`5` critical, `13` high, `9` moderate, `1` low)** to **8 (`0` critical, `8` high, `0` moderate, `0` low)**.
- **Python updates** ([`backend/requirements.txt`](../backend/requirements.txt)):
  - Upgraded `Flask` (`3.1.2` → `3.1.3`), `Werkzeug` (`3.1.3` → `3.1.9`), `requests` (`2.32.5` → `2.34.2`), `urllib3` (`2.5.0` → `2.8.1`), `transformers` (`5.3.0` → `5.20.2`), and `tokenizers` (`0.22.2` → `0.23.3`).
  - Added `gunicorn>=27.0.1` and Python `>=3.11` environment markers (`transformers>=5.27.1,<6.0.0`, `filelock>=4.3.0`).
- **Shared secret (`ML_API_SECRET`)** ([`backend/app.py`](../backend/app.py), [`src/lib/ml-client.ts`](../src/lib/ml-client.ts), [`src/app/api/scan/route.ts`](../src/app/api/scan/route.ts), [`src/app/api/fix/route.ts`](../src/app/api/fix/route.ts), [`.env.example`](../.env.example)):
  - Protected Flask `/scan` and `/fix` with constant-time `hmac.compare_digest` on `X-ML-Secret` (returning `401` on missing/wrong secret and failing closed with `503` if `SPACE_ID` or `REQUIRE_ML_SECRET=true` is set without `ML_API_SECRET`). Kept `/health` public.
  - Attached `X-ML-Secret` server-side from `process.env.ML_API_SECRET` in Next.js.

---

## 2. What Was Tested

### Automated Tests & Static Checks
| Check | Command / Scope | Result |
| :--- | :--- | :--- |
| Backend unit & API suite | `python -m pytest backend\tests\test_backend.py -v` | **Pass** — `11/11` passed (`45.13s`) |
| Frontend unit tests | `npm test` | **Pass** — `12/12` passed across `5` suites |
| Linter | `npm run lint` | **Pass** — `0` errors (`3` pre-existing unused-var warnings in `qa-audit/*.spec.mjs`) |
| Typecheck & Production Build | `npx prisma generate`, `tsc --noEmit`, `npm run build` | **Pass** — Next.js `16.5.3` compiled & generated all `23` routes |
| Live GraphCodeBERT + Rules | `detect_lines` on Python + JS rules & parameterized SQL / `add` | **Pass** — All 7 rule classes returned `label=0`, `rule_name`, `confidence=None`; parameterized SQL `SAFE` (`0.9444`) |

### Phase 4 Live End-to-End Verification (`qa-audit/phase4-live-check.mjs`)
Executed against local ephemeral PostgreSQL `codetrust_qa` (`127.0.0.1:55432`, production Neon untouched), Flask `backend/app.py` (`7860`, `ML_API_SECRET` enabled), and Next.js `16.5.3` production server (`http://localhost:3000`) in headless Chrome (`1440x900`). Temporary test account cleaned up after run.

| Area | What Was Exercised | Result |
| :--- | :--- | :--- |
| **Shared Secret (`ML_API_SECRET`)** | Direct `GET /health` (`200`); `POST /scan` missing/wrong secret (`401`); `POST /fix` missing secret (`401`); proxied `/api/scan` via Next.js (`200`) | **Pass** |
| **Login & Session** | User creation via `/api/auth/signup`, browser `/login` → `/dashboard`, full reload session persistence | **Pass** |
| **Scan (`/analyze`)** | Vulnerable multi-rule Python snippet rendered `Rule: SQL Injection (string-built query)`, `Rule: Command Injection (os.system)`, `Rule: Insecure Deserialization (pickle.loads)` without `-100%`; safe `add` function rendered `"No issues found. This does not guarantee the code is safe."` | **Pass** |
| **Reports (`/reports`)** | Loaded `/reports?scanId=...`; header displayed `Deterministic rules` and rule names with no negative confidence | **Pass** |
| **Fix (Outage Path)** | Clicked `Generate Secure Fix` with local Ollama unreachable; returned `503`, displayed error banner, disabled `Apply Fix Locally`, and preserved editor code | **Pass** |
| **History (`/history`)** | Verified `PY`, `CRITICAL`, `SAFE` rows matched `2` DB `ScanResult` records | **Pass** |
| **PDF Export** | Authenticated `/api/history/export` returned `200`, `application/pdf`, `1460` bytes (`%PDF-1.7`); unauthenticated returned `401` | **Pass** |
| **Settings (`/settings`)** | Updated display name & bio, confirmed `PATCH /api/user/profile` omitted `password`, verified persistence after reload | **Pass** |
| **API Keys & Bearer Scan** | Created `ct_live_*` key, verified masked `GET /api/keys`, scanned JS `el.innerHTML = req.body.html;` via `Authorization: Bearer <key>` (`200`, `DOM XSS (innerHTML)`, `confidence: null`), revoked key, verified reuse returned `401` | **Pass** |
| **Browser Console / Page Errors** | Captured runtime console/page errors (excluding intentional `503` network log during Ollama-down check) | **Pass** (`0` errors) |

### Marked Not Tested
- **Live Qwen LLM Fix Generation (`POST /api/fix` with Ollama running)**: **Not tested** — local Ollama service (`127.0.0.1:11434`) was unreachable (`ollama: "unreachable"`). Prompt hardening and post-fix `422` rule rejection across `22` safe / `23` unsafe snippets were verified in `pytest` using mocked Ollama responses.
- **Google & GitHub OAuth Interactive Sign-In**: **Not tested** in Phase 4.
- **Live Password-Reset Email Delivery via External SMTP**: **Not tested** in Phase 4 (`nodemailer` upgraded cleanly to `8.0.11`; `tsc` and `next build` pass).
- **Live Production Deployment Verification (Vercel + Hugging Face Spaces)**: **Not tested** (code has not been pushed or deployed yet).

---

## 3. What Is Still Open

1. **Pending Push, Environment Secret Rollout, and Redeploy**
   - Code changes are local only (`main`). To deploy safely without downtime:
     1. Add `ML_API_SECRET` (e.g. generated with `openssl rand -hex 32`) to **Vercel** Environment Variables.
     2. Push & deploy the updated Next.js app to **Vercel** first.
     3. Add the identical `ML_API_SECRET` as a **Secret** in **Hugging Face Space** (`shaiiiikh1305/backend` → Settings → Variables and secrets).
     4. Push the updated backend files (`app.py`, `line_level_detect.py`, `requirements.txt`) to **Hugging Face Space**.
     5. Re-verify live HF `/scan` returns `401` without `X-ML-Secret` and Vercel `/analyze` + `/api/fix` work end-to-end with Hugging Face's running Qwen model.
2. **Remaining `8` High npm Advisories (Intentional Constraints)**
   - **Prisma `6.19.2` CLI toolchain (`prisma`, `@prisma/config`, `deepmerge-ts`, `effect` — 4 high):** Clean resolution via `npm audit fix --force` requires Prisma `8.0.1` (breaking major version). Kept on Prisma v6 intentionally to preserve `prisma/schema.prisma` and Neon migration compatibility.
   - **`nodemailer@8.0.11` / `@auth/core` / `@auth/prisma-adapter` / `next-auth@5.0.0-beta.32` (4 high):** `nodemailer@11.1.0` triggers an `ERESOLVE` peer conflict with `next-auth@5.0.0-beta.32`'s `peerOptional nodemailer@"^7.0.7 || ^8.0.5"`. Re-evaluate when `next-auth` updates its peer range or moves out of beta.
3. **Remaining Python Advisories Gated by Python 3.10**
   - **`filelock@3.25.2` (36 OSV CVEs):** Fixed versions (`>=4.2.0`) require Python `>=3.11`, while local Windows Python (`3.10.0`) and `backend/Dockerfile` (`FROM python:3.10-slim`) run Python 3.10. `backend/requirements.txt` specifies `filelock>=4.3.0; python_version >= "3.11"` so upgrading `backend/Dockerfile` to `python:3.11-slim` in a future deploy resolves this automatically.
   - **`transformers@5.20.2` (1 remaining CVE `GHSA-p9cj-vqc4-6qf6`):** Affects `transformers serve` CLI (unused by this app); `transformers>=5.27.1` also requires Python `>=3.11` and is likewise gated in `backend/requirements.txt`.
4. **Credential Rotation**
   - Ensure local `.env` / previously exposed secrets are rotated manually by the repository owner outside Git.
