# Task handoff template

- Task ID / branch: D23 landing portal / `cursor/landing-portal-1dc7`
- Iteration (1–6): 1
- Designer spec and acceptance criteria:
  - Giant interactive Monster Gate portal on the landing/title hero.
  - Hover/pointer/touch react; click/tap burst then focus existing CTA (Play / Gate Pass / sign-in) without changing where it leads.
  - Canvas 2D + SVG fallback; DPR/particle caps on mobile; pause when hidden/offscreen; reduced-motion static glow; keyboard + aria-label; no layout shift; no new heavy deps.
  - Zero effect on saves, inventory, auth, Gate Pass, storage keys. No server/mmo/PROTOCOL/Supabase.
- Implementer changes: `src/landing/portal.js` + `portal.css`, markup in `index.html`, mount from `src/main.js`.
- Tester commands, results and evidence:
  - `npm test` 1628/1628 (6 new in `tests/landing-portal.test.js`)
  - `npm run build` ok
  - `node server/scripts/smoke.mjs` ok
- Failures and retry reason: none this iteration after tightening the source grep (comment said "inventory").
- Risk classification: visual-only title screen. Do not merge until Brandon reviews.
- Human approval / decision: pending
- Deployment status: not published
