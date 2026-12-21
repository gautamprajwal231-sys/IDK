-- FUNIFY 0002: roles, age groups, onboarding, theme setting, safe account deletion
create type user_role as enum ('student','adult','teacher','school_admin','parent');
create type age_group as enum ('kid','teen','adult');

alter table profiles
  add column role user_role not null default 'adult',      -- teacher/school_admin can only be granted by an admin, never self-chosen
  add column age_group age_group,                           -- only the group is stored, never a birth date
  add column onboarded boolean not null default false,
  add column guardian_confirmed boolean not null default false,
  add column goals text[] not null default '{}',
  add column difficulty priority_level not null default 'medium';

alter table user_settings
  add column theme text not null default 'system' check (theme in ('light','dark','system')),
  add column language text not null default 'en';

-- RESTRICT blocks deleting a whole account (cascade). NO ACTION still protects a single promise but allows account deletion.
alter table daily_challenges drop constraint daily_challenges_promise_id_fkey,
  add constraint daily_challenges_promise_id_fkey foreign key (promise_id) references promises(id);
-- role, age_group and guardian_confirmed are NOT in the browser's update grant, so users cannot promote themselves.
