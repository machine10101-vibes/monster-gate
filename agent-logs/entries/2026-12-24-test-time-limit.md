# 2026-12-24: Fifteen minutes for the pull request tests

- Why: the `Run tests` step in `.github/workflows/verify-pr.yml` stopped after 10 minutes. The suite is 2,917 tests and takes 6 to 10 minutes there, depending on the machine GitHub gives. It cut off #882 twice with no test failing (`2026-12-23-demon-and-sphinx-instances.md`). The owner approved the change on 2026-12-24.
- Change: that one limit is 15 minutes. The same tests run, and a stuck run still stops.
- Checks: the file parses as YAML and differs from main in that line only. The pull request's own run uses the new limit.
- Release: tooling only. No World 1 deploy, migration or edge function.
