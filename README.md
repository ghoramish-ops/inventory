# Horalo Clone (Login-Free)

Complete login-free employee time-tracking and team attendance dashboard inspired by `https://demo.codeandchill.store/horalo/dashboard`.

## Stack
- Node.js 22.5+ / 24
- Express 4
- Vanilla HTML, CSS, and JavaScript (zero frontend frameworks)
- SQLite via `node:sqlite` `DatabaseSync` (WAL, foreign keys, prepared statements, indexes)
- `dotenv` and `cookie-parser`

## Hard Guarantee: Login-Free
- Zero login form, registration form, password field, sign-in button, auth gate, auth redirect, auth middleware, or auth tables.
- Opens directly to `/dashboard`. Every page is reachable without credentials.

## Quick Start (Windows PowerShell 5.1)
```powershell
.\build.ps1
.\start.ps1
.\status.ps1
.\stop.ps1
```

## Quick Start (CLI / Git Bash)
```bash
cp .env.example .env
npm install
npm start
```
Then open `http://127.0.0.1:3456/dashboard`.

## Tests
```bash
npm test
npm run test:e2e
```
