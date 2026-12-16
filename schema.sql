-- AxomPrep student authentication/profile & progress migration for Supabase.
-- Safe to re-run: creates/updates tables, columns, policies and signup trigger.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'student' check (role in ('student','admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists target_exam text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists contact_email text;
create unique index if not exists profiles_username_lower_unique on public.profiles (lower(username)) where username is not null;

create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid references public.exams(id) on delete set null,
  subject text not null,
  topic text,
  difficulty text not null default 'medium',
  question text not null,
  options jsonb not null check (jsonb_typeof(options)='array' and jsonb_array_length(options)=4),
  answer_index smallint not null check (answer_index between 0 and 3),
  explanation text not null default '',
  language text not null default 'en',
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now()
);
alter table public.questions drop constraint if exists questions_difficulty_check;
alter table public.questions add constraint questions_difficulty_check
  check (difficulty in ('easy','medium','hard','very hard'));

create table if not exists public.test_sets (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid references public.exams(id) on delete set null,
  title text not null,
  question_count integer not null,
  duration_minutes integer,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.test_sets drop constraint if exists test_sets_question_count_check;
alter table public.test_sets add constraint test_sets_question_count_check
  check (question_count in (20,30,50,75,100,150));

create table if not exists public.test_set_questions (
  test_set_id uuid references public.test_sets(id) on delete cascade,
  question_id uuid references public.questions(id) on delete cascade,
  position integer not null,
  primary key(test_set_id,question_id),
  unique(test_set_id,position)
);

create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  test_set_id uuid references public.test_sets(id) on delete set null,
  answers jsonb not null default '{}'::jsonb,
  score numeric,
  total integer,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.attempts add column if not exists target_exam text;
alter table public.attempts add column if not exists subject text;
alter table public.attempts add column if not exists mode text;

create or replace function public.handle_new_axomprep_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, full_name, username, target_exam, phone, contact_email)
  values (
    new.id,
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    lower(nullif(trim(new.raw_user_meta_data ->> 'username'), '')),
    nullif(trim(new.raw_user_meta_data ->> 'target_exam'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'phone'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'contact_email'), '')
  )
  on conflict (id) do update set
    display_name = excluded.display_name,
    full_name = excluded.full_name,
    username = excluded.username,
    target_exam = excluded.target_exam,
    phone = excluded.phone,
    contact_email = excluded.contact_email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_axomprep on auth.users;
create trigger on_auth_user_created_axomprep
after insert on auth.users
for each row execute procedure public.handle_new_axomprep_user();

alter table public.profiles enable row level security;
alter table public.exams enable row level security;
alter table public.questions enable row level security;
alter table public.test_sets enable row level security;
alter table public.test_set_questions enable row level security;
alter table public.attempts enable row level security;

drop policy if exists "profile read own" on public.profiles;
create policy "profile read own" on public.profiles for select to authenticated using (id=auth.uid());

drop policy if exists "profile update own name" on public.profiles;
create policy "profile update own name" on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid() and role='student');

drop policy if exists "published exams readable" on public.exams;
create policy "published exams readable" on public.exams for select to anon,authenticated using (is_published=true);

drop policy if exists "published questions readable" on public.questions;
create policy "published questions readable" on public.questions for select to anon,authenticated using (status='published');

drop policy if exists "published sets readable" on public.test_sets;
create policy "published sets readable" on public.test_sets for select to anon,authenticated using (is_published=true);

drop policy if exists "set question links readable" on public.test_set_questions;
create policy "set question links readable" on public.test_set_questions for select to anon,authenticated using (exists(select 1 from public.test_sets s where s.id=test_set_id and s.is_published=true));

drop policy if exists "attempts read own" on public.attempts;
create policy "attempts read own" on public.attempts for select to authenticated using (user_id=auth.uid());

drop policy if exists "attempts insert own" on public.attempts;
create policy "attempts insert own" on public.attempts for insert to authenticated with check (user_id=auth.uid());

create index if not exists questions_exam_subject_idx on public.questions(exam_id,subject,status);
create index if not exists attempts_user_created_idx on public.attempts(user_id,created_at desc);
