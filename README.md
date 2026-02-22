# NYU LibCal Auto-Booker

Automates NYU Bobst LibCal pod reservations 14 days in advance using Playwright, with an Express API, MongoDB persistence, and a small dashboard.

## Features

- Save weekly booking preferences per NetID.
- Encrypt stored passwords (AES-256-GCM) for automation use.
- Trigger manual headed test run for Duo approval.
- Persist Playwright `storageState` per user to reduce repeated MFA prompts.
- Run daily cron at midnight (`0 0 * * *` by default) for release-time booking.
- Track booking logs and expose them via API.

## Quick start

1. Copy env template:
   - `cp .env.example .env`
2. Set `PASSWORD_ENCRYPTION_KEY` and Mongo URI.
3. Install dependencies:
   - `npm install`
4. Start app:
   - `npm run dev`

The dashboard is served at `http://localhost:3000`.

## API

- `POST /api/preferences`
  - Body: `netId`, `password`, `preferredDay`, `startTime`, `duration`, `podPreference`
- `GET /api/preferences?netId=abc123`
- `POST /api/test-login`
  - Body: `netId`
- `GET /api/logs?netId=abc123`

## Notes about Playwright selectors

LibCal/NYU auth pages can change. The automation script uses fallback selectors and may need minor updates if NYU updates the login or booking DOM.
