# 2026-12-23 — One log file per task

- Request: the owner approved a rule to stop overlapping releases from clashing in the logs ("yes add that version to AGENTS.md and merge it").
- Why: every release added to the end of `agent-logs/progress.md` and `agent-logs/failures.md`, so any merge during another PR's checks made a conflict and started the checks over. It happened three times on 2026-12-23 (#827 twice, #833 once).
- Changed: `AGENTS.md` has the new rule under Constraints, and its three lines that named the old files point to the task's entry file. The wrong suggestion in the #833 failure entry is corrected. `progress.md` and `failures.md` stay as the archive.
- Tested by merging two branches made from main's own `progress.md`: both adding at the end clash; both adding above the newest entry clash; each with its own file merge cleanly; one with its own file and one adding at the end merge cleanly.
- Not changed: `agents/orchestrator.py` still writes to the old files and `agents/critic.py` still reads `failures.md`.
- Checks: `npm run build` and `node server/scripts/smoke.mjs` pass. The full test suite is run by the PR's checks. No game code changed.
- Failures: the first wording proposed ("above the newest entry") was offered to the owner before it was tested against two releases that both follow it. It clashed in the test, so it was not merged. Root cause: it had only been seen working against releases that add at the end.
- Release: documentation only. No World 1 deploy, migration or edge function.
