# Gameplay audit handoff

- Branch `audit/gameplay-rewards-dec29`, iteration 2, based on d8efeea.
- Acceptance requires accurate quest and bounty credit, safe retries, a working purchase path from both named merchants and no wasted arena consumables.
- Implementation `da958015790a2b0a1b605d05dded2c2912979d85` changes five client files and adds nine regression cases.
- See [evidence and retry history](2026-12-29-gameplay-rewards.md) for the 207 targeted and 63 persistence tests, build, socket, catalog and browser checks. Track full-suite and touch outcomes on the PR.
- Critic recommendation is a browser test covering story prerequisites and unpinned shop purchases.
- Risk is limited to gathering, potion use and merchant interactions. No schema, authentication, payment or server changes. Review the branch and checks before release. No deployment in this pass.
