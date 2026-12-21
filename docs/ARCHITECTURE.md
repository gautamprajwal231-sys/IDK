# FUNIFY architecture (Phase 1)

## Who does what
| Layer | Responsibility |
|---|---|
| Supabase Auth | Sign up, login, password reset, issues JWTs |
| Supabase Postgres | All data, constraints, RLS, and the three game functions |
| FastAPI | Verifies the JWT, takes `user_id` from the token (never from the request), validates input, calls the functions, serves REST + Swagger |
| Worker (Phase 5) | Runs `generate_daily_challenges()` hourly for all users; also called per user on `GET /api/challenges/today` |
| React | UI only. Displays what the API returns. Never computes XP or coins |

## Why the reward logic lives in SQL functions
`complete_challenge` and `purchase_reward` lock the profile row, so two simultaneous clicks run one after the other.
Unique indexes are a second safety net: XP, coin reward and level bonus can each exist only once per challenge or level.
FastAPI connects with `DATABASE_URL` (owner role) and calls them; browsers cannot execute them.

## Rules built into the schema
- One challenge per promise (`unique promise_id`), so generation is idempotent.
- Promises that already became challenges cannot be edited or deleted.
- Missed challenges stay in history. XP and coins are never removed (`xp_transactions.amount > 0`).
- Coin balance cannot go negative. Each user can own a reward once.
- Rewards: low 10 XP / 5 coins, medium 20 / 10, high 40 / 20. Levels: 30, XP needed = 25 x (n-1) x n.

## Phases
1. Architecture, database design, SQL migration (this file set)
2. Supabase setup, then Alembic baseline from this SQL
3. FastAPI foundation, JWT verification, profile endpoints
4. Promise APIs 5. Challenge engine + worker 6. Completion/XP/coins 7. Shop + achievements
8. Analytics + notifications 9-10. React frontend and integration 11. Tests, security review 12. Docker, deploy, README
