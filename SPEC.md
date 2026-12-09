# Condext — Specification

Private, single-user AI content agent for businesses. Built for Danish / Dexus Studios as a portfolio prototype. Spec agreed with Danish on 2026-11-14.

## Opening flow
1. Login (single private account — required, it is private software)
2. Welcome screens: greeting + what Condext is + what it does, Next → Next
3. "Get Started" → Setup Interview
4. Account analysis runs → Dashboard appears, built from the user's answers

## Setup Interview (first run, editable later)
Business/creator name · type of business · what they sell/offer (list, optional prices) · target customers · city/area served · tone of posts (Professional/Friendly/Fun) · logo upload · brand colors · platforms (Instagram/Facebook/both) · Instagram account link (or FB page link) · posts per week · post language (English / Roman Urdu / mix)

## Account Analysis (public data, read-only)
Followers/following/posts · bio completeness (link, contact, description) · posting consistency vs chosen posts/week · avg likes/comments on last 12 posts · best post · content mix (reels/photos/carousels) · health score + plain findings. Reel views sync (public); photo views/reach need official account connection (later add-on). Condext never posts or changes anything on the account.

## Page 1 — Dashboard (the hero, no separate homepage)
Synced account status (followers, posts, engagement, reel views, health score, last sync, Sync Now + auto-sync on open) · current plan progress · quick actions.

## Page 2 — Plans
Week or month plan · suggestion cards (idea + format: single post/carousel/reel idea/story) · content mix: offers, tips, product highlights, reviews, behind the scenes, festival/occasion · reject → counter-suggestion · "more suggestions" · per-post details (service, offer/price, own photo upload, exact words, call to action) · caption generated (EN/Roman Urdu/mix) · design from brand templates (3 layouts: Offer, Tips, Product) · download design + copy caption · finalize plan.

## Page 3 — Tracking
History of finalized plans · open a plan to see posts/dates/captions/designs · delete → Trash · restore from Trash or delete forever · Trash auto-cleans after 30 days.

## Rules
Everything visible and editable by the user (suggested and finalized plans) · really user-friendly · fully responsive · animation ONLY in navigation page switching and the Dashboard hero · attractive buttons.

## Design
Carrot-red theme: gradient #FF6A3D → #D63A1F, warm off-white #FFF9F6 background, white cards, warm charcoal text, peach tints. Post designs use each business's own brand kit, not the app theme.

## Stack
React + Vite + Tailwind CSS · Express · MySQL · JWT auth · Gemini API for suggestions/captions · runs locally, no public hosting · public GitHub repo.

## Update (2026-11-14, Danish's decision): Login with Instagram + trend-aware ideas
- Login page leads with "Continue with Instagram" (official OAuth via a free Meta
  developer app; IG_APP_ID / IG_APP_SECRET in server/.env). One login finds-or-creates
  the Condext account and links the Instagram user; the long-lived token (about 60
  days) powers sync through the official Graph API (followers, media, per-reel views
  via insights), falling back to public-profile reading when no token exists. Email
  signup/login remains as the fallback. Until the owner adds the Meta app keys, the
  button shows an honest "not switched on yet" note.
- Suggestions are trend-aware: the AI prompt carries a trend playbook (hook-first
  reels, POV, before/after, myth-busting, save-worthy carousels, FAQ reels, story
  engagement, occasion hooks, trending-audio guidance) and every suggestion carries a
  hook line and a trend note, shown on the plan card. The built-in engine ships the
  same playbook so plans stay trend-based without a Gemini key.
