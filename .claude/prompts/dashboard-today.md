Add two sections under the carousel on the dashboard, below the existing total counters: today's appointments, and quick
actions.

Today's appointments: a short list of today's appointments with time, patient, doctor and status, each linking to its
details. It follows the role rules (a doctor sees only their own, an admin sees all, and roles without access to
appointments don't see the section). Include a clear empty state.

Quick actions: buttons for the most common tasks (new appointment, add patient), shown only to roles that are allowed to
use them.

Both sections must work in both themes and on small screens, and all text must go through the translations (ME/EN).

Write the tests in the same change, and make sure `npm test` passes.

Before starting, read:

- instructions/api-conventions.md
- instructions/i18n-requirements.md