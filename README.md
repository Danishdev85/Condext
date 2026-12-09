# Condext — Your AI Content Agent

**Condext** is a private, single-user AI content agent for small businesses and creators.
It interviews you about your business, reads your Instagram account's public condition,
and builds weekly or monthly content plans — ideas, captions and ready post designs —
in your own brand colors. You always approve everything; Condext never posts for you.

> **Live demo (GitHub Pages):** https://danishdev85.github.io/Condext/ — static demo with sample data saved in your browser, no login needed. The full version needs backend hosting (see DEPLOY.md).
>
> Built as a personal portfolio project. Now converted into a deployable website: one Node service serves the API and the built client, with all configuration from environment variables. See DEPLOY.md for free hosting steps.

## What it does

- **Proper authentication** — sign up with username + email + password, verify your
  email with a 6-digit code (login is blocked until verified; the seeded owner
  is exempt), then log in with your **email or username** + password.
  Passwords are bcrypt-hashed, codes are hashed and expire in 15 minutes, and a
  forgot-password flow resets by emailed code.
- **Login with Instagram** — a "Continue with Instagram" button using Instagram's
  official OAuth. One login connects the account for good, and sync then uses
  Instagram's official Graph data (including per-post views) instead of public
  reading. Needs a free Meta developer app (see below); email login stays as the
  fallback.
- **Welcome flow** — Condext introduces itself, then asks about your business in a
  friendly 7-step interview: name, type, what you sell, customers, tone, logo, brand
  colors, platforms, Instagram link, posts per week, and language (English, Roman Urdu,
  or a mix).
- **Instagram analysis** — syncs your account (followers, posts, average likes
  and comments, reel views, content mix, posting consistency) and turns it into plain
  findings and a health score. With Instagram login it reads official Graph data;
  without it, it reads the public profile. Read-only: Condext never changes your account.
- **Dashboard** — your account at a glance, with findings, your current plan, and
  account security.
- **Plans** — pick a 1-week or full-month plan. Every suggestion card carries a
  category (offer, tip, highlight, review, behind the scenes, festival) and a format
  (single post, carousel, reel, story). Suggestions are **trend-aware**: ideas are
  built on formats that perform now (hook-first reels, POV, before/after, myth-busting,
  save-worthy carousels, FAQ reels, story polls), and each card shows its opening
  **hook** and the trend it rides. Reject one and Condext counters with a
  different idea. Add per-post details (service, offer, your exact words, call to
  action), generate the caption, and download a post design in your brand colors.
- **Tracking** — finalized plans are kept as history. Deleted plans rest in a Trash
  for 30 days: restore them, or delete them forever.

## Tech stack

- **Frontend:** React + Vite + Tailwind CSS (carrot-red design system, fully responsive)
- **Backend:** Node.js + Express, JWT auth, Multer uploads
- **Database:** MySQL / MariaDB
- **AI:** Google Gemini API for suggestions and captions (with a built-in idea engine
  as fallback, so the app works even before a key is added)
- **Email:** Nodemailer (SMTP) for verification and password-reset codes

## Run it locally

### 1. Database

Create a MySQL/MariaDB database and load the schema:

```bash
mysql -u root -p < server/schema.sql
```

### 2. Server

```bash
cd server
cp .env.example .env   # fill in DB credentials, account, and (optionally) Gemini + SMTP
npm install
npm start              # http://localhost:4000
```

On first run, create your account from the **Sign up** tab (username + email +
password, verified by an emailed code), then log in. The `ADMIN_*` values in `.env`
optionally pre-create an owner account instead.

- **Gemini (optional but recommended):** get a free key at
  [aistudio.google.com](https://aistudio.google.com) and set `GEMINI_API_KEY` in
  `server/.env`. Without it, Condext uses its built-in idea engine.
- **Email (optional):** set the `SMTP_*` values (a Gmail App Password works). Without
  them, verification and reset codes are printed in the server log, so the flows still
  work in development.
- **Login with Instagram (optional):** create a free app at
  [developers.facebook.com](https://developers.facebook.com), add the **Instagram API**
  product (Instagram API with Instagram Login), and set the OAuth redirect URI to
  `http://localhost:4000/api/auth/instagram/callback`. Put the app's Instagram App ID
  and App Secret in `server/.env` as `IG_APP_ID` / `IG_APP_SECRET`, restart the server,
  and the "Continue with Instagram" button goes live. Add each Instagram account that
  will use it as an **Instagram Tester** in the app settings (development mode) and
  accept the invite in the Instagram app under Settings → Apps and websites.

### 3. Client

```bash
cd client
npm install
npm run dev            # http://localhost:5173
```

Sign in, say hello to Condext, answer its questions, and your Dashboard builds itself
from your own business.

## Notes

- Condext reads Instagram data read-only (public data, or official Graph data with
  Instagram login) and never posts, follows, or messages on your behalf.
- Your profile, plans and designs are stored in your own database (local or hosted MySQL).

## Screenshots

Mobile and desktop screenshots are in the `screenshots/` folder (login, dashboard,
plans, tracking). They show the app in its neutral state with test data only.

## Honest limitations

- Instagram sync: official sync needs a Meta developer app; public-profile reading
  is often blocked from cloud/hosted IPs. Condext shows a clear error and never
  fakes data.
- Gemini generation depends on your API key and network; if it fails, the built-in
  engine writes the plan and the response says which source was used.
- Email codes need SMTP configured for real delivery; without it, codes appear in
  the server log only (development fallback).
- Free hosting tiers sleep after inactivity; first open can take about a minute.
