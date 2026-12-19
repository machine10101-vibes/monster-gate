# Monster Gate agent team

Use sequential agent sessions with file handoffs initially. Do not enable unattended merging until the single-agent loop has demonstrated reliable verification.

## Priority backlog
1. Fix crash, fainting or progress loss bugs and prove fixes with smoke tests.
2. Add or improve a quest or monster encounter until playable.
3. Balance damage, health and drop rates against explicit design targets.
4. Implement missing controls or UI (shield, evade, item hotbar) cleanly.

## Roles and handoffs
| Node | Input | Output |
|---|---|---|
| Designer | Task or idea | Spec, design targets, acceptance criteria |
| Implementer | Spec and tester feedback | Code changes on task branch |
| Tester | Code and acceptance criteria | Build/test/smoke results, pass/fail and logs |
| Critic | Last 10–20 failures and test evidence | One concrete rule, skill or test improvement |
| Human gate | Summary, diff, verification and risk | Approve merge or reject |

## Routing
Designer → Implementer → Tester. Tester failure returns to Implementer with exact failure details; at most six implementation iterations total. Tester pass → optional Critic → Human gate. Stop and escalate on exhaustion or blocked verification. Initially require human approval for all merges; small verified changes may be eligible for automatic merge only after an explicit policy is approved. Always require human approval for changes to player persistence, auth, database schema, payments, security, or production infrastructure.

## Sequential session protocol
Use a task-specific branch and a handoff file based on `agent-logs/handoff-template.md`. Each role reads AGENTS.md and the handoff, writes its own output and updates the progress log. Tester must independently run applicable commands, not accept implementer claims as evidence. No production writes or deployment from test sessions. Human gate reviews the exact tested commit.

## Gear and visual work
Judge new or reworked gear from close-up render sheets (front, side and back, on the hunter and on its own) before the first commit, not from small catalogue tiles. Check that each built detail is visible and that textures do not read as noise.

## Long browser checks
Serve a frozen copy of the tree (or a build) with HMR off and the file watcher ignoring all files, and edit no source while a browser check runs: a dev-server reload destroys the page mid-run. Run one browser check at a time.

## Bugs on one device we cannot test
When a bug is seen only on a device or browser we cannot run here (the owner's iPad, for example), the first fix sends a report line to World 1's log (`POST /client-error`) that says what that device did: which step or file failed, the build and the browser. Name a cause only once that report has been read; until then call the cause unknown, in the reply and in the logs. A reproduction here shows that a cause can happen, not that it is the device's cause.

## Reflection
Append each failure with UTC timestamp, task, iteration, attempted approach, exact error, root cause (or unknown), retry reason and outcome. After each task, or after three similar failures, Critic reviews the latest 10–20 entries and proposes one concrete improvement with evidence and a verification plan. Human approval is required before applying proposed rule or skill changes. Keep proposals in the progress log; do not silently rewrite rules.

This is a manual sequential workflow, not an installed autonomous agent service. External agent execution and scheduling require separate setup.
