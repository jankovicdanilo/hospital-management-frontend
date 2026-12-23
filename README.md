# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## Environment variables

All of these are required. They are baked into the files at build time, so changing one needs a restart
of the dev server or a rebuild. They end up in the public site, so never put a secret in them.

| Variable | Used for |
|---|---|
| `VITE_AUTH_SERVICE_URL` | Auth service: login, user accounts, version |
| `VITE_QUERY_SERVICE_SERVICE_URL` | QueryService: reading patients, doctors, procedures and doctor schedules |
| `VITE_COMMAND_SERVICE_SERVICE_URL` | CommandService: creating, updating and deleting the same data |
| `VITE_APPOINTMENT_SERVICE_URL` | Appointment service |
| `VITE_INVOICE_SERVICE_URL` | Invoice service |
| `VITE_STATISTICS_SERVICE_URL` | Statistics service |
| `VITE_CLINIC_TIME_ZONE` | The clinic's time zone as an IANA name, `Europe/Podgorica`. All times are shown and entered in it |

**Locally:** copy `.env.example` to `.env` and fill in the service addresses.

**On GitHub:** add the same variables under Settings → Secrets and variables → Actions → Variables, as
repository variables. The Frontend CI workflow fails if one is missing. The deploy job also needs:

| Name | Kind | Used for |
|---|---|---|
| `AUTO_DEPLOY` | Repository variable | A merge to `main` deploys only when this is `true` |
| `CLOUDFLARE_ACCOUNT_ID` | Variable | The Cloudflare account to deploy to |
| `CLOUDFLARE_API_TOKEN` | Secret | Lets the workflow deploy to Cloudflare |

## Deployment
Merging to main runs the Frontend CI workflow, which builds, tests and deploys to Cloudflare Workers...