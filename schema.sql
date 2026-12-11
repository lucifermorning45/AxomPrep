-- AxomPrep Supabase starter schema. Apply in Supabase SQL Editor only after reviewing.
create extension if not exists pgcrypto;
create table if not exists public.profiles (id uuid primary key references auth.users(id) on delete cascade, display_name text, role text not null default 'student' check (role in ('student','admin')), created_at timestamptz not null default now());
create table if not exists public.exams (id uuid primary key default gen_random_uuid(), slug text unique not null, title text not null, description text, is_published boolean not null default false, created_at timestamptz not null default now());
create table if not exists public.questions (id uuid primary key default gen_random_uuid(), exam_id uuid references public.exams(id) on delete set null, subject text not null, topic text, difficulty text not null default 'medium' check (difficulty in ('easy','medium','hard')), question text not null, options jsonb not null check (jsonb_typeof(options)='array' and jsonb_array_length(options)=4), answer_index smallint not null check (answer_index between 0 and 3), explanation text not null default '', language text not null default 'en', status text not null default 'draft' check (status in ('draft','published','archived')), created_at timestamptz not null default now());
create table if not exists public.test_sets (id uuid primary key default gen_random_uuid(), exam_id uuid references public.exams(id) on delete set null, title text not null, question_count integer not null check (question_count in (50,75,100,150)), duration_minutes integer, is_published boolean not null default false, created_at timestamptz not null default now());
create table if not exists public.test_set_questions (test_set_id uuid references public.test_sets(id) on delete cascade, question_id uuid references public.questions(id) on delete cascade, position integer not null, primary key(test_set_id,question_id), unique(test_set_id,position));
create table if not exists public.attempts (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, test_set_id uuid references public.test_sets(id) on delete set null, answers jsonb not null default '{}'::jsonb, score numeric, total integer, completed_at timestamptz, created_at timestamptz not null default now());
alter table public.profiles enable row level security; alter table public.exams enable row level security; alter table public.questions enable row level security; alter table public.test_sets enable row level security; alter table public.test_set_questions enable row level security; alter table public.attempts enable row level security;
-- Users can read/update only their own profile. Role is intentionally not client-updatable.
create policy "profile read own" on public.profiles for select to authenticated using (id=auth.uid());
create policy "profile update own name" on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid() and role='student');
create policy "published exams readable" on public.exams for select to anon,authenticated using (is_published=true);
create policy "published questions readable" on public.questions for select to anon,authenticated using (status='published');
create policy "published sets readable" on public.test_sets for select to anon,authenticated using (is_published=true);
create policy "set question links readable" on public.test_set_questions for select to anon,authenticated using (exists(select 1 from public.test_sets s where s.id=test_set_id and s.is_published=true));
create policy "attempts read own" on public.attempts for select to authenticated using (user_id=auth.uid());
create policy "attempts insert own" on public.attempts for insert to authenticated with check (user_id=auth.uid());
create index if not exists questions_exam_subject_idx on public.questions(exam_id,subject,status);
create index if not exists attempts_user_created_idx on public.attempts(user_id,created_at desc);
-- IMPORTANT: Do not add client-side admin role promotion or expose the service_role key.
-- Add admin-only authoring through a trusted Edge Function after server-side role verification.
