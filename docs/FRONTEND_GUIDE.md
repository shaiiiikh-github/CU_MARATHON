# CodeTrust AI — Frontend Redesign & Replacement Guide

Give this file to any AI coding assistant when redesigning or rebuilding the entire **CodeTrust AI** frontend while keeping all backend APIs, database models, ML detection/fix pipelines, security headers, authentication, and unit tests working.

---

## 1. Tech Stack & Build Constraints

- **Framework:** Next.js `16.5.3` App Router (`reactCompiler: true` enabled in [`next.config.ts`](../next.config.ts))
- **UI & Styling:** React `19.2.3`, Tailwind CSS v4 (`@import "tailwindcss";` + `@theme` in [`src/app/globals.css`](../src/app/globals.css)), `lucide-react`, `framer-motion`, `next-themes` (`attribute="class"`, default `dark`, `.light` override)
- **Authentication:** `next-auth` `5.0.0-beta.32` (`SessionProvider`, `useSession`, `signIn`, `signOut`)
- **Strict CSP Constraints (`next.config.ts`):**
  - `font-src 'self' data:` — **do NOT load external fonts** (no Google Fonts CDN links or `next/font/google` external fetches). Use local/system font stacks.
  - `img-src 'self' data: blob: https://lh3.googleusercontent.com https://avatars.githubusercontent.com`
  - `script-src 'self' 'unsafe-inline'` — no `eval()` or external script tags in production.
- **No Hydration Mismatches:** Use `useSyncExternalStore` (see [`ThemeToggle.tsx`](../src/components/ThemeToggle.tsx) and [`analyze/page.tsx`](../src/app/(app)/analyze/page.tsx)) before reading `window`, `sessionStorage`, or `resolvedTheme`.
- **Lint Rule Note:** Next.js 16 ESLint enforces React Compiler rules (`react-hooks/set-state-in-effect`). Derive state or update via event handlers rather than synchronous `setState` inside `useEffect`.

---

## 2. Complete Frontend File Inventory

### A. Core App Shell, Global Styles & Providers (`4` files)
| File | Purpose |
| :--- | :--- |
| [`src/app/layout.tsx`](../src/app/layout.tsx) | Root `<html>` (`suppressHydrationWarning`), metadata, wraps children in `<Providers>`. |
| [`src/app/providers.tsx`](../src/app/providers.tsx) | Client wrapper providing NextAuth `<SessionProvider>` and `<ThemeProvider>`. |
| [`src/app/globals.css`](../src/app/globals.css) | Tailwind v4 `@theme` design tokens (`:root` dark & `.light` light variables), glassmorphism helpers, animations, WCAG AA contrast tokens. |
| [`src/app/favicon.ico`](../src/app/favicon.ico) | Browser favicon. |

### B. Route Group Layouts (`2` files)
| File | Routes Wrapped | Purpose |
| :--- | :--- | :--- |
| [`src/app/(auth)/layout.tsx`](../src/app/(auth)/layout.tsx) | `/login`, `/signup`, `/forgot-password`, `/reset-password` | Centered authentication layout with brand header and footer. |
| [`src/app/(app)/layout.tsx`](../src/app/(app)/layout.tsx) | `/dashboard`, `/analyze`, `/history`, `/reports`, `/settings`, `/support` | Authenticated workspace shell (`Sidebar`, `Navbar`, `<main>`, mobile drawer backdrop). |

### C. Pages (`11` route pages)
| Route | File | Role |
| :--- | :--- | :--- |
| `/` | [`src/app/(public)/page.tsx`](../src/app/(public)/page.tsx) | Public landing page (hero, features, security overview, pricing/plans, CTAs to `/login`, `/signup`, `/analyze`). |
| `/login` | [`src/app/(auth)/login/page.tsx`](../src/app/(auth)/login/page.tsx) | Email/password login + Google & GitHub OAuth sign-in + link to `/forgot-password` and `/signup`. |
| `/signup` | [`src/app/(auth)/signup/page.tsx`](../src/app/(auth)/signup/page.tsx) | User registration form + OAuth sign-up. |
| `/forgot-password` | [`src/app/(auth)/forgot-password/page.tsx`](../src/app/(auth)/forgot-password/page.tsx) | Password reset request form. |
| `/reset-password` | [`src/app/(auth)/reset-password/page.tsx`](../src/app/(auth)/reset-password/page.tsx) | Token-based password reset form (`?token=...`). |
| `/dashboard` | [`src/app/(app)/dashboard/page.tsx`](../src/app/(app)/dashboard/page.tsx) | Overview metrics computed from scan history + recent scans list linking to `/reports?scanId=...` and `/analyze`. |
| `/analyze` | [`src/app/(app)/analyze/page.tsx`](../src/app/(app)/analyze/page.tsx) | Code editor, language selector (`Python`/`JavaScript`), scan runner, line-level findings, rule badges, AI fix modal, `sessionStorage` persistence, and Reset. |
| `/history` | [`src/app/(app)/history/page.tsx`](../src/app/(app)/history/page.tsx) | Searchable/filterable scan history table (desktop) and cards (mobile), pagination, language badge, links to `/reports?scanId=...`. |
| `/reports` | [`src/app/(app)/reports/page.tsx`](../src/app/(app)/reports/page.tsx) | Detailed forensic report for `?scanId=...` (or latest scan), finding details, patch/fix trigger, link-share, and PDF export button. |
| `/settings` | [`src/app/(app)/settings/page.tsx`](../src/app/(app)/settings/page.tsx) | Profile editing (`name`, `bio`), API key creation/listing/revocation, and `Terminate Session` logout button. |
| `/support` | [`src/app/(app)/support/page.tsx`](../src/app/(app)/support/page.tsx) | Documentation/FAQ and guidance on Bearer API keys and platform usage. |

### D. Shared UI Components (`4` files)
| File | Purpose |
| :--- | :--- |
| [`src/components/Navbar.tsx`](../src/components/Navbar.tsx) | Fixed top bar with mobile menu button, search form (pushes `/history?q=...`), `<ThemeToggle />`, and account dropdown (`Settings`, `Logout`). |
| [`src/components/Sidebar.tsx`](../src/components/Sidebar.tsx) | Responsive left sidebar (`w-[85vw] max-w-64` drawer on mobile, fixed `w-64` on `md+`) with nav items and preferences links. |
| [`src/components/ThemeProvider.tsx`](../src/components/ThemeProvider.tsx) | `next-themes` provider (`attribute="class"`, `defaultTheme="dark"`, `enableSystem`). |
| [`src/components/ThemeToggle.tsx`](../src/components/ThemeToggle.tsx) | Accessible light/dark theme toggle button. |

### E. Frontend Helpers & Types (`4` files)
| File | Purpose | Important Contract Notes |
| :--- | :--- | :--- |
| [`src/lib/analyze-storage.ts`](../src/lib/analyze-storage.ts) | User-scoped `sessionStorage` persistence (`codetrust:analyze:<userId>`). | **Tested by `tests/unit.test.ts`**. Keep `loadAnalyzeState`, `saveAnalyzeState`, `clearAnalyzeState`, `clearAllAnalyzeStates`, `getAnalyzeStorageKey` signatures compatible. |
| [`src/lib/export.ts`](../src/lib/export.ts) | `downloadForensicReport()` client helper fetching `/api/history/export` and triggering browser PDF download. | Expects `application/pdf` binary response. |
| [`src/lib/scan-utils.ts`](../src/lib/scan-utils.ts) | Shared client/server helpers: `computeScanRisk`, `deriveScanLabel`, `RULE_LABEL_PREFIX`, `formatRuleLabelName`, `parseRuleName`, `normalizeConfidence`. | **Shared with backend API routes & `tests/unit.test.ts`**. Do not break exports or behavior. |
| [`src/types/scan.ts`](../src/types/scan.ts) | `ScanHistoryItem` TypeScript interface shared across `/dashboard`, `/history`, and `/api/history`. | Keep fields aligned with `/api/history`. |

---

## 3. Backend & Config Files (Do NOT Break These Contracts)

Do not modify backend/database/middleware files during a frontend redesign unless explicitly required, and preserve every route contract below:

- **Middleware / Auth Config:** [`src/proxy.ts`](../src/proxy.ts), [`src/auth.ts`](../src/auth.ts), [`src/auth.config.ts`](../src/auth.config.ts), [`src/types/next-auth.d.ts`](../src/types/next-auth.d.ts)
- **Server-Only Utilities:** [`src/lib/api-auth.ts`](../src/lib/api-auth.ts), [`src/lib/mail.ts`](../src/lib/mail.ts), [`src/lib/ml-client.ts`](../src/lib/ml-client.ts), [`src/lib/prisma.ts`](../src/lib/prisma.ts), [`src/lib/rate-limit.ts`](../src/lib/rate-limit.ts)
- **API Endpoints (`src/app/api/**`):**
  - `POST /api/auth/signup` — `{ name, email, password }`
  - `POST /api/auth/[...nextauth]` — NextAuth Credentials (`#login-email`, `#login-password`) & Google/GitHub OAuth
  - `POST /api/auth/forgot-password` — `{ email }` (uniform `200`, rate-limited `429`)
  - `POST /api/auth/reset-password` — `{ token, password }`
  - `POST /api/scan` — `{ code, language }` (`Python` | `JavaScript`) → returns `{ id, originalCode, language, isVulnerable, vulnerabilities: [{ lineNumber, codeSnippet, label, labelName, ruleName, confidence }] }`
  - `POST /api/fix` — `{ scanId, code?, scan_results? }` → returns `{ fixed_code, message? }`, or `422` (`{ error, violations }`) if generated fix fails security rules, or `503` if Ollama is unreachable
  - `GET /api/history` — returns `ScanHistoryItem[]`
  - `GET /api/history/export` — returns downloadable PDF (`application/pdf`)
  - `GET /api/reports/[scanId]` — returns `{ scan, findings }` (`findings` include `id`, `title`, `severity`, `description`, `file`, `line`, `unsafeCode`, `label`, `labelName`, `ruleName`, `confidence`)
  - `GET` / `PATCH /api/user/profile` — `{ name, bio, email? }` (never exposes `password`)
  - `GET` / `POST /api/keys` & `DELETE /api/keys/[id]` — masked API key list, one-time plain `ct_live_*` key creation, and revocation

---

## 4. Critical UI & Security Requirements Any Redesign Must Keep

1. **Detection Display (`/analyze` and `/reports`):**
   - Rule-based detections return `ruleName` (non-null) and `confidence: null`. Show `ruleName` clearly and **never show fake confidence percentages** (e.g. avoid `-100%` or `100%`).
   - Show ML model confidence only when `typeof confidence === "number" && confidence >= 0`.
   - When zero issues are found, display: `"No issues found. This does not guarantee the code is safe."` (never claim `"Zero vulnerabilities detected!"`).
2. **Fix Modal & Error Safety:**
   - Never overwrite the editor code on `/api/fix` errors (`422` rejected unsafe fix or `503` Ollama down). Keep `"Apply Fix Locally"` disabled until a valid `fixed_code` exists and `fixError` is null.
3. **Analyze Session Persistence (`/analyze`):**
   - Persist `code`, `selectedLang`, `scanResults`, `currentScanId`, and `analyzed` in `sessionStorage` keyed by the logged-in user via [`analyze-storage.ts`](../src/lib/analyze-storage.ts).
   - Clear stale results immediately when code is edited after a scan, clear storage on Reset, and call `clearAllAnalyzeStates()` before `signOut()` on **all** logout buttons (`Navbar` + `Settings`).
4. **Accessibility & Responsiveness:**
   - Preserve `<main>` landmark, one `<h1>` per page (`sr-only` if visually hidden on `/analyze`), valid heading order, accessible labels (`aria-label` on icon buttons/table action links, `sr-only` label on account menu trigger), and WCAG AA contrast across dark and light modes.
   - Zero horizontal overflow at `390px`, `768px`, and `1440px`.

---

## 5. Verification Commands After Redesigning

Run all four checks cleanly from the repository root (`package.json` scripts):

```powershell
npm test
npm run lint
npx tsc --noEmit
npm run build
```
