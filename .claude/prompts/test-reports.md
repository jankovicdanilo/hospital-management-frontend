Add a test report for the frontend to the CI pipeline, so the results of the frontend tests appear on the GitHub Actions
run Summary page, the same way as the backend unit test report. A failing test must show as failed in the report and
fail the run. Add or adjust tests only if needed to verify this.

Before starting, read:

- .github/workflows/
- package.json
- the test config files (vitest/jest config)