import os
from contextlib import asynccontextmanager
from datetime import date, datetime, time
from typing import Literal, Optional
from uuid import UUID
from zoneinfo import ZoneInfo

import httpx
import psycopg
from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .auth import current_user
from .db import pool, q

Category = Literal["study", "health", "fitness", "personal_development", "productivity", "family", "work", "other"]
Priority = Literal["low", "medium", "high"]

class PromiseIn(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str = Field("", max_length=1000)
    category: Category = "other"
    priority: Priority = "medium"
    target_date: date
    reminder_time: Optional[time] = None

class ProfileIn(BaseModel):
    username: Optional[str] = Field(None, min_length=2, max_length=30)
    avatar_url: Optional[str] = None
    timezone: Optional[str] = None

def run(sql, args=(), one=False):
    try:
        return q(sql, args, one)
    except psycopg.Error as e:
        s = e.sqlstate or ""
        code = 404 if s == "P0002" else 409 if s == "P0001" or s.startswith("23") else 500
        raise HTTPException(code, e.diag.message_primary if code != 500 else "database_error")

def local_today(uid: str) -> date:
    p = run("select timezone from profiles where id=%s", (uid,), True)
    if not p:
        raise HTTPException(404, "profile_not_found")
    return datetime.now(ZoneInfo(p["timezone"])).date()

@asynccontextmanager
async def lifespan(_):
    pool.open()
    sched = BackgroundScheduler()  # makes challenges for everyone even if nobody opens the app
    sched.add_job(lambda: q("select generate_daily_challenges(null)"), "interval", hours=1)
    sched.start()
    yield
    sched.shutdown()
    pool.close()

app = FastAPI(title="FUNIFY API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","),
                   allow_methods=["*"], allow_headers=["*"])

@app.get("/api/profile")
def get_profile(uid: str = Depends(current_user)):
    p = run("""select p.username, p.avatar_url, p.timezone, p.total_xp, p.level, p.coin_balance,
                      p.role, p.age_group, p.onboarded, p.goals, p.difficulty, l.name level_name, l.xp_required cur_xp,
                      (select xp_required from levels where level = p.level + 1) next_xp
               from profiles p join levels l on l.level = p.level where p.id = %s""", (uid,), True)
    if not p:
        raise HTTPException(404, "profile_not_found")
    return p

@app.put("/api/profile")
def update_profile(body: ProfileIn, uid: str = Depends(current_user)):
    if body.timezone:
        try:
            ZoneInfo(body.timezone)
        except Exception:
            raise HTTPException(422, "invalid_timezone")
    run("""update profiles set username = coalesce(%s, username), avatar_url = coalesce(%s, avatar_url),
           timezone = coalesce(%s, timezone) where id = %s""", (body.username, body.avatar_url, body.timezone, uid))
    return get_profile(uid)

@app.post("/api/promises", status_code=201)
def create_promise(body: PromiseIn, uid: str = Depends(current_user)):
    if body.target_date < local_today(uid):
        raise HTTPException(422, "target_date_in_past")
    return run("""insert into promises (user_id, title, description, category, priority, target_date, reminder_time)
                  values (%s,%s,%s,%s,%s,%s,%s) returning *""",
               (uid, body.title, body.description, body.category, body.priority, body.target_date, body.reminder_time), True)

@app.get("/api/promises")
def list_promises(uid: str = Depends(current_user)):
    return run("""select p.*, exists (select 1 from daily_challenges c where c.promise_id = p.id) as locked
                  from promises p where p.user_id = %s order by p.target_date desc, p.created_at desc limit 200""", (uid,))

@app.put("/api/promises/{pid}")
def edit_promise(pid: UUID, body: PromiseIn, uid: str = Depends(current_user)):
    r = run("""update promises set title=%s, description=%s, category=%s, priority=%s, target_date=%s, reminder_time=%s
               where id=%s and user_id=%s returning *""",
            (body.title, body.description, body.category, body.priority, body.target_date, body.reminder_time, pid, uid), True)
    if not r:
        raise HTTPException(404, "promise_not_found")
    return r

@app.delete("/api/promises/{pid}", status_code=204)
def delete_promise(pid: UUID, uid: str = Depends(current_user)):
    if not run("delete from promises where id=%s and user_id=%s returning id", (pid, uid)):
        raise HTTPException(404, "promise_not_found")

@app.get("/api/challenges/today")
def today_challenges(uid: str = Depends(current_user)):
    run("select generate_daily_challenges(%s)", (uid,))
    return run("select * from daily_challenges where user_id=%s and challenge_date=%s order by priority desc, created_at",
               (uid, local_today(uid)))

@app.get("/api/challenges/history")
def history(status: Optional[Literal["pending", "completed", "missed"]] = None, category: Optional[Category] = None,
            limit: int = Query(50, ge=1, le=100), offset: int = 0, uid: str = Depends(current_user)):
    return run("""select * from daily_challenges where user_id=%s and (%s::text is null or status::text=%s)
                  and (%s::text is null or category::text=%s) order by challenge_date desc limit %s offset %s""",
               (uid, status, status, category, category, min(limit, 100), offset))

@app.post("/api/challenges/{cid}/complete")
def complete(cid: UUID, uid: str = Depends(current_user)):
    return run("select complete_challenge(%s, %s) as r", (uid, cid), True)["r"]

@app.get("/api/gamification/transactions")
def transactions(uid: str = Depends(current_user)):
    return {"xp": run("select * from xp_transactions where user_id=%s order by created_at desc limit 50", (uid,)),
            "coins": run("select * from coin_transactions where user_id=%s order by created_at desc limit 50", (uid,))}

@app.get("/api/rewards")
def rewards(uid: str = Depends(current_user)):
    return run("""select r.*, exists (select 1 from reward_purchases b where b.reward_id=r.id and b.user_id=%s) as owned
                  from rewards r where active order by price""", (uid,))

@app.post("/api/rewards/{rid}/purchase")
def purchase(rid: UUID, uid: str = Depends(current_user)):
    return run("select purchase_reward(%s, %s) as r", (uid, rid), True)["r"]

@app.get("/api/analytics/overview")
def analytics(uid: str = Depends(current_user)):
    by_status = {r["status"]: r["n"] for r in run(
        "select status, count(*) n from daily_challenges where user_id=%s group by status", (uid,))}
    total = sum(by_status.values())
    return {
        "total": total, "completed": by_status.get("completed", 0), "missed": by_status.get("missed", 0),
        "pending": by_status.get("pending", 0),
        "completion_rate": round(100 * by_status.get("completed", 0) / total) if total else 0,
        "by_category": run("""select category, count(*) filter (where status='completed') done, count(*) total
                              from daily_challenges where user_id=%s group by category""", (uid,)),
        "last_7_days": run("""select challenge_date d, count(*) filter (where status='completed') done, count(*) total
                             from daily_challenges where user_id=%s and challenge_date > current_date - 7
                             group by 1 order by 1""", (uid,)),
    }


class OnboardingIn(BaseModel):
    username: str = Field(min_length=2, max_length=30)
    age_group: Literal["kid", "teen", "adult"]
    role: Literal["student", "adult", "parent"] = "adult"   # teacher / school_admin cannot be self-chosen
    goals: list[str] = Field(default_factory=list, max_length=6)
    difficulty: Priority = "medium"
    reminder_time: time = time(20, 0)
    guardian_confirmed: bool = False

class SettingsIn(BaseModel):
    theme: Optional[Literal["light", "dark", "system"]] = None
    notify_reminders: Optional[bool] = None
    notify_achievements: Optional[bool] = None
    reminder_time: Optional[time] = None

@app.put("/api/onboarding")
def onboarding(b: OnboardingIn, uid: str = Depends(current_user)):
    if b.age_group == "kid" and not b.guardian_confirmed:
        raise HTTPException(422, "guardian_confirmation_required")
    run("""update profiles set username=%s, age_group=%s, role=%s, goals=%s, difficulty=%s,
           guardian_confirmed=%s, onboarded=true where id=%s""",
        (b.username, b.age_group, b.role, [g[:40] for g in b.goals], b.difficulty, b.guardian_confirmed, uid))
    run("update user_settings set reminder_time=%s where user_id=%s", (b.reminder_time, uid))
    return get_profile(uid)

@app.get("/api/settings")
def get_settings(uid: str = Depends(current_user)):
    return run("select * from user_settings where user_id=%s", (uid,), True)

@app.put("/api/settings")
def put_settings(b: SettingsIn, uid: str = Depends(current_user)):
    run("""update user_settings set theme=coalesce(%s,theme), notify_reminders=coalesce(%s,notify_reminders),
           notify_achievements=coalesce(%s,notify_achievements), reminder_time=coalesce(%s,reminder_time)
           where user_id=%s""", (b.theme, b.notify_reminders, b.notify_achievements, b.reminder_time, uid))
    return get_settings(uid)

EXPORT = {"profile": "select * from profiles where id=%s", "settings": "select * from user_settings where user_id=%s",
          "promises": "select * from promises where user_id=%s", "challenges": "select * from daily_challenges where user_id=%s",
          "xp": "select * from xp_transactions where user_id=%s", "coins": "select * from coin_transactions where user_id=%s",
          "purchases": "select * from reward_purchases where user_id=%s", "badges": "select * from user_badges where user_id=%s",
          "notifications": "select * from notifications where user_id=%s"}

@app.get("/api/account/export")
def export_data(uid: str = Depends(current_user)):
    return {k: run(sql, (uid,)) for k, sql in EXPORT.items()}

@app.delete("/api/account", status_code=204)
def delete_account(uid: str = Depends(current_user)):
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not key:
        raise HTTPException(503, "deletion_not_configured")
    r = httpx.delete(f"{os.environ['SUPABASE_URL']}/auth/v1/admin/users/{uid}",
                     headers={"apikey": key, "Authorization": f"Bearer {key}"}, timeout=15)
    if r.status_code >= 300:
        raise HTTPException(502, "deletion_failed")   # deleting the auth user cascades to all of the user's rows
