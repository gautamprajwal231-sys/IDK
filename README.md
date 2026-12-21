# FUNIFY
Make promises today. They become tomorrow's challenges. Complete them to earn XP and coins and level up.

## Folders
- `supabase/migrations/0001_init.sql` tables, 30 levels, game functions, Row Level Security
- `backend/` FastAPI (verifies Supabase login tokens, calls the game functions, hourly challenge job)
- `frontend/` React + TypeScript + Vite + Tailwind
- `docs/ARCHITECTURE.md` who does what

## Setup
1. Create a project at supabase.com. Open **SQL Editor**, run `0001_init.sql`, then `0002_onboarding_settings.sql`.
2. Supabase > Authentication > Providers: keep Email on (turn off "Confirm email" for faster testing).
3. Backend: `cd backend && cp .env.example .env`, fill the 3 values (see comments in the file), then
   `python -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt && uvicorn app.main:app --reload`
   API docs: http://localhost:8000/docs. Or use Docker: `docker compose up --build` from this folder.
4. Frontend: `cd frontend && cp .env.example .env`, fill the values, then `npm install && npm run dev` and open http://localhost:5173.
5. Sign up, make a promise for today (change the date) to see it as a challenge right away.

## Login with Google / Microsoft (optional)
Supabase > Authentication > Providers: turn on **Google** and/or **Azure (Microsoft)**, paste the Client ID and Secret you create in
Google Cloud Console / Microsoft Entra, and add your site URL under Authentication > URL Configuration. The buttons show an error until this is done.
Email verification and password reset use Supabase's email settings (turn "Confirm email" on for production).

## Delete account
Needs `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env` (backend only). Without it the button reports "deletion_not_configured".

## Deploy
Frontend on Vercel (root `frontend`, set the 3 `VITE_` variables). Backend on Render or Railway (root `backend`, Docker, set the backend variables and `CORS_ORIGINS` to your Vercel URL). Never put the database password or JWT secret in the frontend.

## Added in round 2
Light / Dark / Device theme (no flash, saved to the database, follows the device live), Settings page, onboarding with age group
and role (teacher and school admin cannot be self-chosen), Google/Microsoft buttons, password reset, data download, account deletion.
Kids need a parent checkbox. This is NOT verified parental consent, so get legal advice before offering the app to children.

## Not built yet
Calendar, recurring promises, subtasks, journal, Web Push and PWA install, AI coach and challenge generator, focus timer,
school mode, offline sync, expanded shop (avatars, pets, outfits), language choice, accessibility settings. Also from before:
Achievements and badges, notifications, analytics charts page (the API endpoint exists), profile/settings page, history page, promise editing screen, avatar upload, Redis, WebSockets, automated tests, Alembic migrations (the SQL file is the source of truth for now).
