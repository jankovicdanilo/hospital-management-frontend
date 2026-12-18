## Feature: Frontend test coverage

I want automated tests for the existing frontend, so that CI catches
regressions. Tests run with `npm test`, need no network and no real
backend, and must pass in CI.

Before starting, read:
- [API conventions](.claude/architecture/instructions/api-conventions.md)
- [Statistics page](.claude/prompts/statistics-page.md)

- API client: error responses are mapped to the backend message and
  errorCode, and a missing API address never results in a request to an
  "undefined…" URL
- Session: after login the user stays logged in across a page reload,
  and logout clears the session
- Pages: each main page, including the four statistics sections, has
  tests for its loading, empty and error states
- Tests are added in the same change as any code they require changes to
- `npm test` passes locally and in the CI workflow