# Exchange lot pricing — 2026-12-04

- Add independent prices for one item and the entire lot. Buyers can take one or buy what remains. The remaining bulk quote is prorated from the original total and rounded up.
- Confirm the quantity and gold price shown to the buyer under the listing's transaction lock. Preserve legacy listings, escrow and older clients' full-lot purchases.
- Sellers can collect net partial-sale proceeds while the lot stays open. Uncollected proceeds and items remain available if the hunter reaches a balance or stack limit.
- Verified local production build, 961 game/server tests, 41 persistence tests, the two-client smoke, and the original and new migrations in isolated PostgreSQL. Browser smoke verified listing, buying one, buying the remaining lot and collecting from both desktop and mobile widths.
- Initial browser harness did not forward the game market-notice callback and therefore displayed a stale seller panel. Routed the same refresh as the real game and both viewport runs passed.
- Apply additive migration before deploying World 1. No production inventory, funds or data accessed during testing.
