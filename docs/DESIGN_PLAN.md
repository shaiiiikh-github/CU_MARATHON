# CodeTrust AI — Design Plan (V2)

**Design Direction:** *A code review you can trust.*  
**Visual Language:** Grounded in source code, line numbers, margin-rail annotations, unified/split diffs, rule attributions, and non-color-only severity markers. No glassmorphism, no glowing orbs, no gradient washes, no all-caps pill eyebrows, no emojis, no unbacked SaaS marketing claims.

---

## 1. Typography (`next/font/local`, SIL OFL, self-hosted)

| Role | Font Family | File (`src/app/fonts/`) | CSS Variable | Usage |
| :--- | :--- | :--- | :--- | :--- |
| UI Sans | Plus Jakarta Sans (Variable 200–800) | `PlusJakartaSans-Variable.woff2` | `--font-sans` | Headings, navigation, forms, body prose, tables |
| Code Mono | JetBrains Mono (Variable 100–800) | `JetBrainsMono-Variable.woff2` | `--font-mono` | Source code editors, line numbers, margin rails, diffs, rule IDs, scan IDs, API keys |

### Type Scale
- **Display Hero (`h1` on `/`):** `text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.15]`
- **Workspace Page Title (`h1` on `(app)`):** `text-xl sm:text-2xl font-semibold tracking-tight`
- **Section Heading (`h2`):** `text-base sm:text-lg font-semibold tracking-tight`
- **Card / Panel Heading (`h3`):** `text-sm font-semibold`
- **Body Copy:** `text-sm leading-relaxed` (`14px`) and `text-base` (`16px`) on landing intro
- **Metadata / Timestamps / Rule Labels:** `text-xs font-medium` (`12px`) — sentence/title case (never uppercase-widest eyebrows)
- **Code & Diffs:** `font-mono text-[13px] leading-[1.6]` with `tabular-nums` for line numbers

---

## 2. Color Palette & Layered Surfaces

Every semantic token is verified for **WCAG AA (`>= 4.5:1`)** against both panel surfaces and tinted severity backgrounds.

### Dark Theme (`:root`, default)
| Token | Hex | Purpose |
| :--- | :--- | :--- |
| `--background` | `#0B0E14` | Primary canvas |
| `--surface-code` | `#07090D` | Recessed code wells, gutters, diff backgrounds |
| `--card` | `#121721` | Elevated cards, sidebars, forms, top bar |
| `--card-elevated` | `#181F2C` | Hover/selected rows, dropdowns, active tabs |
| `--card-border` | `#232B3A` | Crisp 1px structural dividers |
| `--card-border-strong` | `#364258` | Focused controls & active panel borders |
| `--foreground` | `#E6EDF3` | Primary text |
| `--secondary` | `#94A3B8` | Muted labels, timestamps, line numbers |
| `--primary` | `#58A6FF` | Links, active focus rings, primary action fills |
| `--primary-foreground` | `#090C10` | Text on `--primary` buttons (`7.6:1`) |
| `--accent-vulnerable` | `#F87171` | Vulnerable / Critical severity |
| `--accent-hallucinated` | `#FBBF24` | Hallucinated / Warning severity |
| `--accent-safe` | `#4ADE80` | Safe / Clean / Added diff lines |

### Light Theme (`.light`)
| Token | Hex | Purpose |
| :--- | :--- | :--- |
| `--background` | `#F6F8FA` | Primary warm-neutral canvas |
| `--surface-code` | `#EFF3F8` | Recessed code paper wells & gutters |
| `--card` | `#FFFFFF` | Crisp elevated panels, sidebars, forms |
| `--card-elevated` | `#F1F5F9` | Hover rows & selected tabs |
| `--card-border` | `#D8DEE6` | Structural hairline borders |
| `--card-border-strong` | `#B8C3D1` | Focus & active borders |
| `--foreground` | `#111827` | Primary ink text |
| `--secondary` | `#475569` | Secondary ink labels |
| `--primary` | `#1D4ED8` | Links, active accents, primary action fills |
| `--primary-foreground` | `#FFFFFF` | Text on `--primary` buttons (`6.7:1`) |
| `--accent-vulnerable` | `#B91C1C` | Vulnerable / Critical severity |
| `--accent-hallucinated` | `#92400E` | Hallucinated / Warning severity |
| `--accent-safe` | `#14532D` | Safe / Clean severity |

---

## 3. Spacing Scale & Shared Components

- **Spacing Scale:** Strict `4px` base (`gap-2` / `8px` dense toolbar, `p-3`/`p-4` IDE panels, `p-5`/`p-6` standard containers, `gap-6`/`24px` workspace sections).
- **Border Radius:** Consistent crisp tool radius (`rounded-md` / `6px` panels, `rounded` / `4px` inline badges and code chips).

### Shared Components (`src/components/`)
1. **`SeverityBadge.tsx`:** Renders severity/risk with icon (`ShieldAlert`, `AlertTriangle`, `ShieldCheck`) + text label (`VULNERABLE`, `HALLUCINATED`, `SAFE`, `CRITICAL`, `HIGH`) — never color alone.
2. **`AnnotatedCodeViewer.tsx` (Signature Element):**
   - Renders numbered code lines inside `--surface-code` with a dedicated **margin rail** (`gutter severity bar` + marker icon on flagged lines).
   - Clicking or keyboard-activating any flagged line selects its finding; an inline callout/rail connector links the flagged line to its rule/model explanation (`Rule name` or `Model confidence`, never fake %).
   - Supports scroll-into-view (`selectedLine`) when a finding is clicked in an adjacent Findings pane.
3. **`DiffViewer.tsx` (`src/lib/line-diff.ts`):**
   - Pure LCS line-diff generator (`computeLineDiff(original, fixed)`) computing `context` (` `), `removed` (`-`), and `added` (`+`) lines with old/new gutter line numbers.
   - Used in **Landing hero step-through**, **Analyze fix preview modal**, and **Reports patch review**.
4. **`Navbar.tsx` / `Sidebar.tsx` / `ThemeToggle.tsx`:**
   - IDE-like compact workspace chrome (`h-14` top header with inline `/` search shortcut & user menu; `w-60` left rail with active border indicator and mobile drawer).

---

## 4. Page Wireframes (390px, 768px, 1440px)

### 1. Landing (`/`)
- **Top bar:** Brand mark + section links (`How it works`, `Security`) + `Sign in` + `Create account`.
- **Hero (Asymmetric 2-column on `lg+`, stacked cleanly on `390px`/`768px`):**
  - **Left:** Clear headline (`Code review for AI-generated Python and JavaScript`), concise explanation, `Open analyzer` + `Create account` CTAs.
  - **Right (Signature Hero):** Interactive **"Example — no sign-in required"** code review widget with 3 step tabs (`1. Inspect snippet`, `2. Flagged findings`, `3. Verified diff`), cycling/stepping across real Python SQLi/command-injection examples with margin-rail annotations and a live before/after diff.
- **Methodology & Architecture strip:** Compact two-column technical breakdown (hybrid deterministic rules + GraphCodeBERT + Ollama `/fix` rule gate + PostgreSQL history/keys) — no marketing fluff or fake tiers.

### 2. Auth Pages (`/login`, `/signup`, `/forgot-password`, `/reset-password`)
- Two-column desktop layout (`lg+`): concise left code-review trust panel showing sample annotated rule check; right clean form card (`border-card-border bg-card`). Single centered column on `390px`/`768px`. Preserves all element IDs (`#login-email`, `#login-password`, `#signup-*`, `#forgot-email`, `#reset-*`), validation alerts, loading states, and OAuth buttons.

### 3. Dashboard (`/dashboard`)
- **Header:** Workspace summary + `New scan` + `Export all PDF` actions.
- **KPI Strip (`grid-cols-2 lg:grid-cols-4`):** Valid semantic list (`Average score` showing `N/A` when empty, `High-risk scans`, `Safe scans`, `Total scans`) with explicit icons & labels.
- **Recent Scans Table / Mobile Cards:** Clean crisp rows (`ID`, `Snippet`, `Language`, `Risk badge`, `Score`, `Open report` action).

### 4. Analyze (`/analyze` — Flagship IDE Split Pane)
- **Top IDE Toolbar:** Language switcher (`Python` / `JavaScript`), Reset button (clears `sessionStorage`), `Analyze code` primary action, and status strip.
- **Desktop (`lg+`) 60/40 Split Workspace:**
  - **Left Pane (Editor + Margin Rail):** Numbered gutter with **margin severity markers** marking every flagged line (`Label 0` crimson rail, `Label 2` amber rail), synchronized scroll `<textarea>` overlay + WCAG AA syntax coloring (`text-primary` keywords, `text-hallucinated` calls), scrolling smoothly to `selectedLine` when clicked from findings!
  - **Right Pane (Findings Inspector):** Tabs/header (`Findings (N)`), summary count, clickable findings list showing `SeverityBadge`, line number, `Rule: <rule_name>` (or real model confidence), code snippet, and `"Jump to line"` behavior + inline rail highlight sync, plus `Generate secure fix` & `Open full report`. Empty clean state: `"No issues found. This does not guarantee the code is safe."`
- **Fix Diff Modal:** Shows real `DiffViewer` (before `-` vs after `+`) when Ollama returns a safe fix, `Apply fix locally` button (disabled on `422` rejected unsafe fix or `503` Ollama outage without touching editor).

### 5. History (`/history`)
- **Toolbar:** Search input synced with Navbar `?q=`, risk filter buttons (`All`, `Safe`, `Warning`, `Critical`), `Export all PDF`.
- **Summary Strip + Dense Table (`md+`) / Compact Cards (`390px`) + Pagination:** Clicking any row opens `/reports?scanId=...`.

### 6. Reports (`/reports`)
- **Header:** Report ID, scan timestamp, detection method (`Deterministic rules` or avg confidence), `Share` (copies URL + notes owner sign-in required), single-scan `Export PDF` (`/api/reports/[scanId]/export`).
- **Error State:** Persistent `role="alert"` (`Report not found or access denied. Shared report links require the scan owner to be signed in.`) when missing/404/cross-user — never shows `"No issues found"`.
- **Body:**
  - Interactive `AnnotatedCodeViewer` with margin rail synced to the clickable **Findings List**.
  - **Remediation Diff Section:** Real `DiffViewer` comparing `Original code` vs `Remediated code` (with `Generate patch` / `Regenerate patch` button).

### 7. Settings (`/settings`) & Support (`/support`)
- **Settings:** Tabbed layout (`Profile`, `API Keys`), preserving `#profile-name`, `#profile-email`, `#profile-bio`, `Save changes`, `Create key`, one-time reveal + `Copy API key`, `Revoke` buttons, and `Terminate session` (clearing `sessionStorage` before `signOut`).
- **Support:** Searchable FAQ + quick links matching the exact real backend pipeline.
