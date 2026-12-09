# Deploy Condext as a website (free testing setup)

Condext now runs as ONE web service: the Express server serves the API and the
built React client together. You need two free accounts: a host for the app
(Render) and a hosted MySQL database (Aiven or Railway). Nothing here signs you
up or spends money; these are the steps when you are ready.

Honest free-tier limits: Render free services sleep after inactivity, so the
first open can take about a minute. Free databases have small storage and may
pause. Good for testing on your phone, not yet for real customers.

## 1. Create the free MySQL database (Aiven)
1. Sign up at aiven.io, create a MySQL service on the free plan.
2. Note the host, port, user, password and database name it shows.
   Aiven requires SSL, so `DB_SSL=true`.
3. Import the schema: connect with any MySQL client and run
   `server/schema.sql`, or paste its contents into the provider's SQL console.
   If the provider gives you one fixed database name, remove the first two
   lines of schema.sql (`CREATE DATABASE` / `USE`) and run the rest inside
   that database.

## 2. Deploy the app (Render)
1. Push this project to a GitHub repo (when you approve publishing).
2. On render.com: New > Blueprint, pick the repo. Render reads `render.yaml`.
   Or New > Web Service with build command `npm run build` and
   start command `npm start`.
3. Fill the environment variables Render asks for:
   - `CLIENT_URL` = your Render URL, e.g. `https://condext.onrender.com`
   - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` from step 1
   - `DB_SSL=true`
   - `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_EMAIL` = your owner login
   - `GEMINI_API_KEY` = your key (optional; built-in engine works without it)
   - `SMTP_*` for real verification emails (Gmail App Password works).
     Without SMTP, codes only appear in the server log.
4. Deploy, then open the URL on your phone and log in with the admin account.
   Check `https://your-url/api/health` shows `"database":"connected"`.

## 3. Optional: Login with Instagram
Needs a free Meta developer app (developers.facebook.com) with the
"Instagram API" product. Set `IG_APP_ID`, `IG_APP_SECRET`, and
`IG_REDIRECT_URI=https://your-url/api/auth/instagram/callback`, and add the
same redirect URI in the Meta app. Until then the button honestly shows
"not switched on yet" and email login works.

## Local development (unchanged)
Server: `cd server && cp .env.example .env && npm install && npm start`
Client: `cd client && npm install && npm run dev` (proxies /api to :4000)
Production check: `npm run build && npm start`, then open http://localhost:4000

## Secrets rule
Real keys live only in hosting environment variables or your local `.env`.
Never commit `.env`, never share a zip that contains it.

## Email verification (enforced)
New signups cannot log in until they enter the 6-digit code sent to their
email. Codes last 15 minutes, die after 5 wrong tries, and can be resent at
most once per minute. The seeded owner (`ADMIN_*`) is exempt. For real
delivery set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
(a Gmail App Password works: Google Account > Security > App passwords).
Without SMTP, codes are printed in the server log only (development fallback);
on a public host that means new users cannot verify, so set SMTP before
inviting anyone.

## Gemini (optional)
Set `GEMINI_API_KEY` in hosting env vars only, never in code or zips.
Optional `GEMINI_MODEL` and `GEMINI_TIMEOUT_MS` (default 45000). If Gemini
times out, is rate-limited, or returns bad JSON, Condext logs the status and
falls back to the built-in plan engine automatically; the plan response says
which source wrote it (`suggestionSource`).

## Instagram sync honesty
Official sync needs Login with Instagram (Meta developer app:
`IG_APP_ID`/`IG_APP_SECRET`). Without it, Condext reads the public profile by
username, including a manual username box on the Dashboard. Instagram often
blocks public reading from cloud/hosted IPs; Condext then shows a clear error
with guidance and saves nothing. It never fakes sync data.
