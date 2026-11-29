-- DevPulse PostgreSQL Schema for Supabase
-- Run this script in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)

create extension if not exists pgcrypto;

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  focus_areas text[] not null default '{}',
  daily_goal_minutes integer not null default 120 check (daily_goal_minutes > 0),
  current_streak integer not null default 0 check (current_streak >= 0),
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2. Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  tech_stack text[] not null default '{}',
  repo_url text,
  status text not null default 'active' check (status in ('active', 'completed', 'paused')),
  progress_percent integer not null default 0 check (progress_percent between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Tasks
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  is_completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 4. Study Logs
create table if not exists public.study_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  category text not null check (category in ('Algorithm', 'Project Dev', 'System Design', 'Security', 'Other')),
  title text not null,
  notes_markdown text not null default '',
  code_snippet text not null default '',
  code_language text not null default 'typescript',
  duration_minutes integer not null check (duration_minutes > 0),
  logged_at timestamptz not null default now()
);

-- 5. Focus Sessions
create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  duration_minutes integer not null check (duration_minutes > 0),
  completed_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_projects_user_updated on public.projects (user_id, updated_at desc);
create index if not exists idx_tasks_project_user on public.tasks (project_id, user_id);
create index if not exists idx_study_logs_user_logged on public.study_logs (user_id, logged_at desc);
create index if not exists idx_study_logs_user_category on public.study_logs (user_id, category);
create index if not exists idx_focus_sessions_user_completed on public.focus_sessions (user_id, completed_at desc);

-- Helper: Auto-create profile when a new user registers in auth.users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_username text;
  candidate_username text;
  goal_minutes integer;
  areas text[];
  has_custom_username boolean := false;
begin
  raw_username := nullif(trim(coalesce(new.raw_user_meta_data ->> 'username', '')), '');
  if raw_username is not null then
    has_custom_username := true;
    candidate_username := regexp_replace(lower(raw_username), '[^a-z0-9._-]', '', 'g');
  end if;

  if candidate_username is null or length(candidate_username) < 2 then
    candidate_username := 'dev_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  if exists (select 1 from public.profiles where username = candidate_username) then
    candidate_username := candidate_username || '_' || substr(replace(new.id::text, '-', ''), 1, 4);
  end if;

  begin
    goal_minutes := greatest(15, coalesce((new.raw_user_meta_data ->> 'daily_goal_minutes')::integer, 120));
  exception when others then
    goal_minutes := 120;
  end;

  if jsonb_typeof(new.raw_user_meta_data -> 'focus_areas') = 'array' then
    select coalesce(array_agg(value), '{}')
    into areas
    from jsonb_array_elements_text(new.raw_user_meta_data -> 'focus_areas') as t(value);
  else
    areas := '{}';
  end if;

  insert into public.profiles (
    id,
    username,
    focus_areas,
    daily_goal_minutes,
    current_streak,
    onboarding_completed
  )
  values (
    new.id,
    candidate_username,
    areas,
    goal_minutes,
    0,
    has_custom_username
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Trigger: Update project updated_at timestamp
create or replace function public.set_project_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_project_updated_at();

-- Trigger: Keep task.completed_at synchronized with task.is_completed
create or replace function public.sync_task_completed_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_completed = true and (tg_op = 'INSERT' or coalesce(old.is_completed, false) = false) then
    new.completed_at := coalesce(new.completed_at, now());
  elsif new.is_completed = false then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_tasks_sync_completed_at on public.tasks;
create trigger trg_tasks_sync_completed_at
  before insert or update on public.tasks
  for each row execute function public.sync_task_completed_at();

-- Trigger: Recalculate project.progress_percent whenever tasks change
create or replace function public.recalculate_project_progress()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_project_id uuid;
  total_tasks integer;
  done_tasks integer;
  computed_percent integer;
begin
  target_project_id := coalesce(new.project_id, old.project_id);

  if target_project_id is null then
    return null;
  end if;

  select
    count(*)::integer,
    count(*) filter (where is_completed = true)::integer
  into total_tasks, done_tasks
  from public.tasks
  where project_id = target_project_id;

  if total_tasks = 0 then
    computed_percent := 0;
  else
    computed_percent := round((done_tasks::numeric * 100.0) / total_tasks::numeric)::integer;
  end if;

  update public.projects
  set progress_percent = computed_percent,
      updated_at = now()
  where id = target_project_id;

  -- If a task moved across projects, also recalculate the previous project
  if tg_op = 'UPDATE' and old.project_id is distinct from new.project_id and old.project_id is not null then
    select
      count(*)::integer,
      count(*) filter (where is_completed = true)::integer
    into total_tasks, done_tasks
    from public.tasks
    where project_id = old.project_id;

    computed_percent := case
      when total_tasks = 0 then 0
      else round((done_tasks::numeric * 100.0) / total_tasks::numeric)::integer
    end;

    update public.projects
    set progress_percent = computed_percent,
        updated_at = now()
    where id = old.project_id;
  end if;

  return null;
end;
$$;

drop trigger if exists trg_tasks_recalculate_progress on public.tasks;
create trigger trg_tasks_recalculate_progress
  after insert or update or delete on public.tasks
  for each row execute function public.recalculate_project_progress();

-- Function & Triggers: Recalculate consecutive daily streak for a user
create or replace function public.recalculate_user_streak(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  today_utc date := (now() at time zone 'utc')::date;
  cursor_date date;
  has_today boolean := false;
  has_yesterday boolean := false;
  streak_count integer := 0;
begin
  if p_user_id is null then
    return 0;
  end if;

  with active_days as (
    select distinct (logged_at at time zone 'utc')::date as activity_date
    from public.study_logs
    where user_id = p_user_id
    union
    select distinct (completed_at at time zone 'utc')::date as activity_date
    from public.focus_sessions
    where user_id = p_user_id
  )
  select
    exists(select 1 from active_days where activity_date = today_utc),
    exists(select 1 from active_days where activity_date = today_utc - 1)
  into has_today, has_yesterday;

  if has_today then
    cursor_date := today_utc;
  elsif has_yesterday then
    cursor_date := today_utc - 1;
  else
    update public.profiles set current_streak = 0 where id = p_user_id;
    return 0;
  end if;

  loop
    exit when not exists (
      select 1 from (
        select (logged_at at time zone 'utc')::date as activity_date
        from public.study_logs
        where user_id = p_user_id
        union
        select (completed_at at time zone 'utc')::date as activity_date
        from public.focus_sessions
        where user_id = p_user_id
      ) d
      where d.activity_date = cursor_date
    );
    streak_count := streak_count + 1;
    cursor_date := cursor_date - 1;
  end loop;

  update public.profiles
  set current_streak = streak_count
  where id = p_user_id;

  return streak_count;
end;
$$;

create or replace function public.handle_activity_streak_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    perform public.recalculate_user_streak(old.user_id);
  elsif tg_op = 'UPDATE' and old.user_id is distinct from new.user_id then
    perform public.recalculate_user_streak(old.user_id);
    perform public.recalculate_user_streak(new.user_id);
  else
    perform public.recalculate_user_streak(new.user_id);
  end if;
  return null;
end;
$$;

drop trigger if exists trg_study_logs_streak on public.study_logs;
create trigger trg_study_logs_streak
  after insert or update or delete on public.study_logs
  for each row execute function public.handle_activity_streak_change();

drop trigger if exists trg_focus_sessions_streak on public.focus_sessions;
create trigger trg_focus_sessions_streak
  after insert or update or delete on public.focus_sessions
  for each row execute function public.handle_activity_streak_change();

-- Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.study_logs enable row level security;
alter table public.focus_sessions enable row level security;

-- Profiles Policies
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  using (auth.uid() = id);

-- Projects Policies
drop policy if exists "projects_select_own" on public.projects;
create policy "projects_select_own"
  on public.projects for select
  using (auth.uid() = user_id);

drop policy if exists "projects_insert_own" on public.projects;
create policy "projects_insert_own"
  on public.projects for insert
  with check (auth.uid() = user_id);

drop policy if exists "projects_update_own" on public.projects;
create policy "projects_update_own"
  on public.projects for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "projects_delete_own" on public.projects;
create policy "projects_delete_own"
  on public.projects for delete
  using (auth.uid() = user_id);

-- Tasks Policies
drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own"
  on public.tasks for select
  using (auth.uid() = user_id);

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own"
  on public.tasks for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own"
  on public.tasks for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own"
  on public.tasks for delete
  using (auth.uid() = user_id);

-- Study Logs Policies
drop policy if exists "study_logs_select_own" on public.study_logs;
create policy "study_logs_select_own"
  on public.study_logs for select
  using (auth.uid() = user_id);

drop policy if exists "study_logs_insert_own" on public.study_logs;
create policy "study_logs_insert_own"
  on public.study_logs for insert
  with check (
    auth.uid() = user_id
    and (
      project_id is null
      or exists (
        select 1 from public.projects p
        where p.id = project_id and p.user_id = auth.uid()
      )
    )
  );

drop policy if exists "study_logs_update_own" on public.study_logs;
create policy "study_logs_update_own"
  on public.study_logs for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      project_id is null
      or exists (
        select 1 from public.projects p
        where p.id = project_id and p.user_id = auth.uid()
      )
    )
  );

drop policy if exists "study_logs_delete_own" on public.study_logs;
create policy "study_logs_delete_own"
  on public.study_logs for delete
  using (auth.uid() = user_id);

-- Focus Sessions Policies
drop policy if exists "focus_sessions_select_own" on public.focus_sessions;
create policy "focus_sessions_select_own"
  on public.focus_sessions for select
  using (auth.uid() = user_id);

drop policy if exists "focus_sessions_insert_own" on public.focus_sessions;
create policy "focus_sessions_insert_own"
  on public.focus_sessions for insert
  with check (
    auth.uid() = user_id
    and (
      project_id is null
      or exists (
        select 1 from public.projects p
        where p.id = project_id and p.user_id = auth.uid()
      )
    )
  );

drop policy if exists "focus_sessions_update_own" on public.focus_sessions;
create policy "focus_sessions_update_own"
  on public.focus_sessions for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      project_id is null
      or exists (
        select 1 from public.projects p
        where p.id = project_id and p.user_id = auth.uid()
      )
    )
  );

drop policy if exists "focus_sessions_delete_own" on public.focus_sessions;
create policy "focus_sessions_delete_own"
  on public.focus_sessions for delete
  using (auth.uid() = user_id);
