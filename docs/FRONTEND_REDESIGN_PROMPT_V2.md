# CodeTrust AI: Frontend Redesign, Version 2

## Your role

You are a senior product designer and frontend engineer who builds developer tools. Redesign the whole frontend of CodeTrust AI, which scans Python and JavaScript for security vulnerabilities and suggests fixes. The current UI works but looks plain and beginner-level. I want it to look like a polished commercial product with its own identity.

Read `docs/FRONTEND_GUIDE.md` and `AUDIT_REPORT.md` first. The guide's API contracts, security rules, CSP and accessibility rules are strict. Its visual style is not: this brief replaces it.

## Design direction: a code review you can trust

The product's world is source code, line numbers, diffs, rule names and severity. Build the identity from those, not from generic SaaS decoration.

- **Signature element:** findings annotated directly against code, with a margin rail that marks each flagged line and connects it to its explanation. Use it on the landing page, Analyze and Reports. Put the visual boldness here and keep everything else calm.
- **Fixes:** show a real before and after diff.
- **Landing hero:** a real vulnerable snippet with its finding and fix, which the visitor can step through. Label it as an example. It must not need login or a fake API.
- **Workspace:** dense and fast, like a good IDE. Use split panes on Analyze, a findings list that jumps to the line, and a clear table in History.
- **Type:** one distinctive UI face and one excellent code face, both open licence, self-hosted with `next/font/local`. No external font requests.
- **Color and depth:** a deliberate palette in both themes, with layered surfaces and clear hierarchy. Severity is never shown by color alone.
- **Motion:** only in response to what the user does, such as scanning, selecting a finding or applying a fix. Respect `prefers-reduced-motion`.

## Avoid

Purple or blue gradient washes, glowing blobs, glassmorphism, grids of identical feature cards, pill badges above headings, all-caps eyebrow labels, emojis, fade-in on every section, fake stats, fake testimonials, fake logos, invented features and words like "seamless", "powerful" or "revolutionize".

## Craft required on every page

- Designed loading, empty, error, success and disabled states.
- Hover, focus and pressed states. Full keyboard use.
- A consistent type scale, spacing scale and set of shared components.
- Layouts designed for 390px, 768px and 1440px, not just shrunk.
- WCAG AA contrast in both themes.

## Keep working

- All existing logic, API calls, routes, element IDs, exports and tests.
- The fixes from the audit: Settings, per-scan PDF export, report error state, Navbar search and logout cleanup.
- No new API routes, database changes, features or packages. Open-licence font files are allowed.

## How to work

Do the whole redesign in one run. Do not stop to ask for approval or wait for replies. When something is unclear, choose the best option yourself and record it.

Commit any uncommitted work first, then work on a new branch. Do not merge, push or deploy.

1. **Plan.** Write the palette, fonts, type scale, component list and page wireframes to `docs/DESIGN_PLAN.md`, then continue.
2. **Core.** Build the design tokens, shared components, landing page and Analyze.
3. **Critique.** Screenshot them in both themes at desktop and mobile widths. List what still looks generic or beginner-level, fix it, and repeat once.
4. **Rest of the app.** Redesign every other page to the same standard and commit each group.
5. **Verify.** Run `npm test`, `npm run lint`, `npx tsc --noEmit` and `npm run build`. Click through every flow and fix what fails.

## Final report

Finish with screenshots of every page, the decisions you made, and what passed, failed or could not be tested.