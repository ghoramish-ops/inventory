# Coravie PRO — Salon Management

A login-free salon operations dashboard with client records, appointments, services, staff, checkout, inventory, expenses, reporting, and workspace settings.

## Stack
- Node.js 22.5+ (built-in `node:sqlite` preferred)
- Express 4 with a lightweight HTTP compatibility fallback
- SQLite with WAL mode, foreign keys, constraints, and prepared statements
- Vanilla HTML, CSS, and JavaScript

## Run locally

### Windows PowerShell
```powershell
.\\build.ps1
.\\start.ps1
```

### macOS / Linux / Git Bash
```bash
cp .env.example .env
npm install
npm start
```

Open [http://127.0.0.1:3456/dashboard](http://127.0.0.1:3456/dashboard).

The app intentionally has no login screen. Do not expose it to the public internet without adding authentication and access controls; CSRF protection and rate limiting are not substitutes for authentication.

## Database
The default SQLite file is `data/horalo.db`. Override it with `DB_PATH`. Seed demo data with:

```bash
npm run seed
```

## Verification
```bash
npm test
npx playwright install chromium
npm run test:e2e
```

GitHub Actions runs the smoke and browser suites on Node.js 22 and 24.
