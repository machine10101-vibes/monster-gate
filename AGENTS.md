# Monster Gate Agent Rules

## Project
- Game: 3D pixel monster-hunting adventure at monstergate.online
- Repo: monster-gate
- Goal: ship playable features, fixes, and content that keep the game running and progressing

## Done criteria (required for every task)
- Project builds / runs without crash
- Relevant tests or smoke checks pass
- No regressions on core loop (move, attack, evade, quest progress, village)
- Changes are committed with clear message

## Enemy art direction
- Use the Orc Scout, Warrior and Warlock in `src/entities/orc.js` as the visual reference for every new enemy. Match their sculpted silhouettes, voxel density, material shading, layered equipment and articulated poses while preserving each species' anatomy.
- Reuse the warband rig and painters for compatible humanoids. Review the game models beside an orc under the same lighting at gameplay scale and check weapon placement in motion.
- Judge colours only under the game's own light: in the game itself, or in the studio (`agent-logs/darksycle-dragon/studio.mjs`), which has the same. It bleaches bright colours, so paint cloth and plate at a little over half the brightness you want, and coats a third darker

## Constraints
- Prefer small, reviewable changes
- Never delete core player progress systems or auth without explicit instruction
- Follow existing code style and architecture
- Log every failure and retry reason in `agent-logs/`
- Write each task's log entry as its own new file, `agent-logs/entries/<date>-<topic>.md`, with its progress, checks, failures and release status. Don't add to `progress.md` or `failures.md`; they stay as the archive of older entries
- When adding dens, monsters or gear, grep `tests/` in the same change for lists and counts that pin the existing content (den lists, landing ids, gear and trophy counts) and update them
- Every visual upgrade, and every new monster, mount, material, icon, weapon, tool, armor, trinket, prop, terrain or environment piece, updates its visuals checklist in the same task: claim the card before the work, add a card for anything new, and mark it done once it is live. Then refresh that list's copies in Google Drive with `scripts/checklists` (the steps and links are at the bottom of each checklist: [monsters](https://claude.ai/artifact/MQQ1y52h2bHY4SBLhNAoG8), [armor](https://claude.ai/artifact/M5q6LPzoASvxM42GwAkmq2), [weapons and tools](https://claude.ai/artifact/TAzX1QNBXjJ6bERSdAgZdW), [materials](https://claude.ai/artifact/B7ovMbwhUXG4BZfspjfRHT), [icons](https://claude.ai/artifact/9WsJWrDxim74exbpTthn8Q), [environment and terrain](https://claude.ai/artifact/XbpHtefptQbUKfCj71ijib)). If you can't reach a checklist or Drive, say so in the task's log entry and your report
- When a Supabase migration is applied through the MCP `apply_migration` tool, it is recorded under the apply time, not the version in the filename. In the same change, run `list_migrations`, rename the repo file to the version it shows, and update any test that reads the file by name. Otherwise the Supabase Preview check fails with "Remote migration versions not found in local migrations directory"
- After a merge conflict, resolve every file `git diff --name-only --diff-filter=U` lists, and do not commit until `grep -nE '^(<<<<<<<|=======|>>>>>>>)'` finds nothing in any of them

## Tools you can use
- Read/write files
- Run build/tests/shell
- Git operations
- Search codebase

## Self-improvement
- When you fail, write the exact failure + root cause in the task's entry file under `agent-logs/entries/`
- Propose one concrete improvement to this file or a skill after 3 similar failures

## Required agent execution loop

Task: [specific task, e.g. "Implement X feature" or "Fix bug Y"]

You are working on the monster-gate repo for monstergate.online.

Loop until done:
1. Observe current state (code, tests, logs).
2. Plan the smallest change.
3. Make the change.
4. Verify: build + relevant tests/smoke check pass + no obvious regressions.
5. If fail: diagnose, log in the task's entry file, try a different approach.
6. Max 6 iterations, then stop and escalate with clear status.

Done only when verification passes. Commit when done. Record progress, verification evidence, commit and deployment status in the task's entry file. Never claim an unrun check passed.

### Verification commands
- `npm run build`
- `npm test`
- `npm run test:persistence` (when persistence is affected; install its dependencies first)
- `node server/scripts/smoke.mjs`

Manually smoke-check movement, attack, evade, quest progress and village interactions when relevant; the server smoke script does not cover all browser gameplay. If a check cannot run, record the blocker and do not mark the task done.

## Specialized team and reflection
Follow `agent-logs/team-workflow.md` for role routing, prioritized tasks, handoffs, approval gates and reflection. Use `agent-logs/handoff-template.md` for sequential agent sessions. Every failure entry must include timestamp, task, iteration, attempted approach, exact error, root cause (or unknown), retry reason and outcome. Review the latest 10–20 failures and propose one concrete improvement after three similar failures or at task completion. Human approval is required before changing rules or skills through reflection.
