-- FUNIFY 0001: schema, levels, game logic, Row Level Security
-- Run in the Supabase SQL editor (or `supabase db push`).

create type promise_category as enum
  ('study','health','fitness','personal_development','productivity','family','work','other');
create type priority_level as enum ('low','medium','high');
create type challenge_status as enum ('pending','completed','missed');

create function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- Levels (30, configurable data) ----------
create table levels (
  level int primary key,
  name text not null,
  xp_required int not null check (xp_required >= 0),
  bonus_coins int not null default 0
);
insert into levels (level, name, xp_required, bonus_coins)
select n,
  (array['Beginner','Starter','Explorer','Learner','Achiever','Builder','Challenger','Rising Star',
         'Champion','Hero','Trailblazer','Adventurer','Keeper','Guardian','Pathfinder','Master',
         'Strategist','Pioneer','Warrior','Legend','Sage','Titan','Virtuoso','Luminary','Conqueror',
         'Mastermind','Grandmaster','Immortal','Mythic','Ultimate'])[n],
  25 * (n - 1) * n,                      -- 0, 50, 150, 300 ... 21750
  case when n = 1 then 0 else 5 * n end
from generate_series(1, 30) n;

-- ---------- Core tables ----------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (char_length(username) between 2 and 30),
  avatar_url text,
  timezone text not null default 'UTC',
  total_xp int not null default 0 check (total_xp >= 0),
  level int not null default 1 references levels(level),
  coin_balance int not null default 0 check (coin_balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function validate_timezone() returns trigger language plpgsql as $$
begin perform now() at time zone new.timezone; return new; end $$;  -- errors on invalid zone
create trigger profiles_tz before insert or update of timezone on profiles
  for each row execute function validate_timezone();

create table user_settings (
  user_id uuid primary key references profiles(id) on delete cascade,
  notify_reminders boolean not null default true,
  notify_achievements boolean not null default true,
  reminder_time time not null default '20:00',
  updated_at timestamptz not null default now()
);

create table promises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  category promise_category not null default 'other',
  priority priority_level not null default 'medium',
  target_date date not null,
  reminder_time time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index promises_user_date_idx on promises (user_id, target_date);

create table daily_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  promise_id uuid not null unique references promises(id) on delete restrict, -- one challenge per promise
  challenge_date date not null,
  title text not null,
  description text not null default '',
  category promise_category not null,
  priority priority_level not null,
  xp_reward int not null check (xp_reward > 0),
  coin_reward int not null check (coin_reward > 0),
  status challenge_status not null default 'pending',
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index challenges_user_date_idx on daily_challenges (user_id, challenge_date);
create index challenges_user_status_idx on daily_challenges (user_id, status);

-- Once a promise became a challenge, its record can no longer be edited (history stays intact).
create function guard_promise_edit() returns trigger language plpgsql as $$
begin
  if exists (select 1 from daily_challenges where promise_id = old.id) then
    raise exception 'promise_locked' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger promises_guard before update on promises
  for each row execute function guard_promise_edit();

create table challenge_completions (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null unique references daily_challenges(id),
  user_id uuid not null references profiles(id) on delete cascade,
  completed_at timestamptz not null default now()
);

create table rewards (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  kind text not null check (kind in ('theme','frame','badge','other')),
  price int not null check (price > 0),
  active boolean not null default true
);

create table reward_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  reward_id uuid not null references rewards(id),
  price_paid int not null check (price_paid > 0),
  created_at timestamptz not null default now(),
  unique (user_id, reward_id)
);

create table xp_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  amount int not null check (amount > 0),   -- XP is never removed
  reason text not null,
  challenge_id uuid references daily_challenges(id),
  created_at timestamptz not null default now()
);
create unique index xp_once_per_challenge on xp_transactions (challenge_id) where reason = 'challenge';
create index xp_user_idx on xp_transactions (user_id, created_at desc);

create table coin_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  amount int not null check (amount <> 0),  -- positive = earned, negative = spent
  reason text not null,
  challenge_id uuid references daily_challenges(id),
  purchase_id uuid references reward_purchases(id),
  level int references levels(level),
  created_at timestamptz not null default now()
);
create unique index coins_once_per_challenge on coin_transactions (challenge_id) where reason = 'challenge_reward';
create unique index coins_once_per_level on coin_transactions (user_id, level) where reason = 'level_bonus';
create index coins_user_idx on coin_transactions (user_id, created_at desc);

create table user_badges (
  user_id uuid not null references profiles(id) on delete cascade,
  badge_code text not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, badge_code)         -- no duplicate unlocks
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on notifications (user_id, created_at desc);

create trigger profiles_upd before update on profiles for each row execute function set_updated_at();
create trigger promises_upd before update on promises for each row execute function set_updated_at();
create trigger challenges_upd before update on daily_challenges for each row execute function set_updated_at();
create trigger settings_upd before update on user_settings for each row execute function set_updated_at();

insert into rewards (name, description, kind, price) values
  ('Forest Theme',     'A calm green profile theme',   'theme', 50),
  ('Golden Frame',     'A shiny profile frame',        'frame', 80),
  ('Early Bird Badge', 'For people who start early',   'badge', 60),
  ('Night Sky Theme',  'A deep blue profile theme',    'theme', 120);

-- New auth user -> profile + settings
create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, username) values (new.id, 'player_' || substr(replace(new.id::text, '-', ''), 1, 6));
  insert into user_settings (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ---------- Game logic (called by FastAPI only, after it verifies the JWT) ----------

-- Turns due promises into challenges. Safe to run any number of times (unique promise_id).
-- Uses each user's own timezone. Past-due promises of absent users become 'missed', never lost.
create function generate_daily_challenges(p_user uuid default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into daily_challenges (user_id, promise_id, challenge_date, title, description,
                                category, priority, xp_reward, coin_reward, status)
  select p.user_id, p.id, p.target_date, p.title, p.description, p.category, p.priority,
         case p.priority when 'high' then 40 when 'medium' then 20 else 10 end,
         case p.priority when 'high' then 20 when 'medium' then 10 else 5 end,
         case when p.target_date < (now() at time zone pr.timezone)::date
              then 'missed'::challenge_status else 'pending'::challenge_status end
  from promises p join profiles pr on pr.id = p.user_id
  where p.target_date <= (now() at time zone pr.timezone)::date
    and (p_user is null or p.user_id = p_user)
  on conflict (promise_id) do nothing;
  get diagnostics n = row_count;

  update daily_challenges c set status = 'missed'
  from profiles pr
  where pr.id = c.user_id and c.status = 'pending'
    and c.challenge_date < (now() at time zone pr.timezone)::date
    and (p_user is null or c.user_id = p_user);
  return n;
end $$;

-- Completes a challenge exactly once; awards XP, coins, level and level bonuses atomically.
create function complete_challenge(p_user uuid, p_challenge uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pr profiles; ch daily_challenges; lv record;
        today date; new_xp int; new_level int; bonus int := 0;
begin
  select * into pr from profiles where id = p_user for update;       -- serializes concurrent requests
  if not found then raise exception 'profile_not_found' using errcode = 'P0002'; end if;
  select * into ch from daily_challenges where id = p_challenge and user_id = p_user for update;
  if not found then raise exception 'challenge_not_found' using errcode = 'P0002'; end if;
  if ch.status <> 'pending' then raise exception 'challenge_not_pending' using errcode = 'P0001'; end if;

  today := (now() at time zone pr.timezone)::date;
  if ch.challenge_date > today then raise exception 'challenge_not_due' using errcode = 'P0001'; end if;
  if ch.challenge_date < today then raise exception 'challenge_expired' using errcode = 'P0001'; end if;

  update daily_challenges set status = 'completed', completed_at = now() where id = ch.id;
  insert into challenge_completions (challenge_id, user_id) values (ch.id, p_user);
  insert into xp_transactions (user_id, amount, reason, challenge_id) values (p_user, ch.xp_reward, 'challenge', ch.id);
  insert into coin_transactions (user_id, amount, reason, challenge_id) values (p_user, ch.coin_reward, 'challenge_reward', ch.id);

  new_xp := pr.total_xp + ch.xp_reward;
  select greatest(pr.level, max(level)) into new_level from levels where xp_required <= new_xp;
  for lv in select * from levels where level > pr.level and level <= new_level order by level loop
    insert into coin_transactions (user_id, amount, reason, level) values (p_user, lv.bonus_coins, 'level_bonus', lv.level);
    bonus := bonus + lv.bonus_coins;
  end loop;

  update profiles set total_xp = new_xp, level = new_level,
         coin_balance = coin_balance + ch.coin_reward + bonus
  where id = p_user;

  return jsonb_build_object('challenge_id', ch.id, 'xp_earned', ch.xp_reward, 'coins_earned', ch.coin_reward,
    'level_bonus_coins', bonus, 'total_xp', new_xp, 'level', new_level,
    'leveled_up', new_level > pr.level, 'coin_balance', pr.coin_balance + ch.coin_reward + bonus);
end $$;

-- Buys a reward atomically; never allows a negative balance or a second purchase of the same item.
create function purchase_reward(p_user uuid, p_reward uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pr profiles; rw rewards; pid uuid;
begin
  select * into pr from profiles where id = p_user for update;
  if not found then raise exception 'profile_not_found' using errcode = 'P0002'; end if;
  select * into rw from rewards where id = p_reward and active;
  if not found then raise exception 'reward_unavailable' using errcode = 'P0002'; end if;
  if exists (select 1 from reward_purchases where user_id = p_user and reward_id = p_reward) then
    raise exception 'already_owned' using errcode = 'P0001'; end if;
  if pr.coin_balance < rw.price then raise exception 'insufficient_coins' using errcode = 'P0001'; end if;

  insert into reward_purchases (user_id, reward_id, price_paid) values (p_user, rw.id, rw.price) returning id into pid;
  insert into coin_transactions (user_id, amount, reason, purchase_id) values (p_user, -rw.price, 'purchase', pid);
  update profiles set coin_balance = coin_balance - rw.price where id = p_user;
  return jsonb_build_object('reward_id', rw.id, 'price', rw.price, 'coin_balance', pr.coin_balance - rw.price);
end $$;

revoke all on function complete_challenge(uuid, uuid), purchase_reward(uuid, uuid),
  generate_daily_challenges(uuid) from public, anon, authenticated;

-- ---------- Row Level Security ----------
alter table levels enable row level security;
alter table profiles enable row level security;
alter table user_settings enable row level security;
alter table promises enable row level security;
alter table daily_challenges enable row level security;
alter table challenge_completions enable row level security;
alter table rewards enable row level security;
alter table reward_purchases enable row level security;
alter table xp_transactions enable row level security;
alter table coin_transactions enable row level security;
alter table user_badges enable row level security;
alter table notifications enable row level security;

create policy own_profile on profiles for select to authenticated using (id = auth.uid());
create policy own_profile_update on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy own_settings on user_settings for select to authenticated using (user_id = auth.uid());
create policy own_promises on promises for select to authenticated using (user_id = auth.uid());
create policy own_challenges on daily_challenges for select to authenticated using (user_id = auth.uid());
create policy own_completions on challenge_completions for select to authenticated using (user_id = auth.uid());
create policy own_purchases on reward_purchases for select to authenticated using (user_id = auth.uid());
create policy own_xp on xp_transactions for select to authenticated using (user_id = auth.uid());
create policy own_coins on coin_transactions for select to authenticated using (user_id = auth.uid());
create policy own_badges on user_badges for select to authenticated using (user_id = auth.uid());
create policy own_notifications on notifications for select to authenticated using (user_id = auth.uid());
create policy read_levels on levels for select to authenticated using (true);
create policy read_rewards on rewards for select to authenticated using (active);

-- Browsers (anon/authenticated) can read their own rows but cannot write directly.
-- The only exception is cosmetic profile fields. XP, level and coins are written by the functions above.
revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant update (username, avatar_url, timezone) on profiles to authenticated;
