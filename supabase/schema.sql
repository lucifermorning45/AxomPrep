-- AxomPrep username-based student profiles. Run once in the Supabase SQL Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username = lower(username) and username ~ '^[a-z0-9_.-]{3,24}$'),
  full_name text not null check (char_length(full_name) between 1 and 80),
  preferred_exam text not null check (preferred_exam in ('adre3','adre4','assam-police','apsc','assam-tet','other')),
  preferred_language text not null default 'english' check (preferred_language in ('english','assamese','hindi')),
  phone text null check (phone is null or char_length(phone) <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "Students can read their own profile" on public.profiles;
create policy "Students can read their own profile" on public.profiles for select to authenticated using (auth.uid() = id);
drop policy if exists "Students can insert their own profile" on public.profiles;
create policy "Students can insert their own profile" on public.profiles for insert to authenticated with check (auth.uid() = id);
drop policy if exists "Students can update their own profile" on public.profiles;
create policy "Students can update their own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create or replace function public.create_axomprep_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, username, full_name, preferred_exam, preferred_language, phone)
  values (
    new.id,
    lower(coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), '')),
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), 'AxomPrep student'),
    coalesce(nullif(new.raw_user_meta_data ->> 'preferred_exam', ''), 'other'),
    coalesce(nullif(new.raw_user_meta_data ->> 'preferred_language', ''), 'english'),
    nullif(new.raw_user_meta_data ->> 'phone', '')
  );
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_axomprep on auth.users;
create trigger on_auth_user_created_axomprep after insert on auth.users for each row execute procedure public.create_axomprep_profile();
grant select, insert, update on public.profiles to authenticated;

-- A student's username is the permanent login identifier and cannot be edited from the client.
create or replace function public.prevent_axomprep_username_change()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.username is distinct from old.username then
    raise exception 'Username cannot be changed.';
  end if;
  return new;
end;
$$;
drop trigger if exists prevent_axomprep_username_change on public.profiles;
create trigger prevent_axomprep_username_change
before update on public.profiles
for each row execute procedure public.prevent_axomprep_username_change();
