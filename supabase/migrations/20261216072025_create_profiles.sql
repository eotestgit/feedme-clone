-- 사용자별 프로필. Auth 사용자와 1:1이며 소유자만 읽고 수정할 수 있다.
create table public.profiles (
  id uuid not null primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Data API 노출 범위: 읽기와 display_name 수정만 허용한다.
-- email과 시각 컬럼은 클라이언트가 바꿀 수 없다.
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name) on table public.profiles to authenticated;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 갱신 시각은 앱이 아니라 DB가 올린다. 생성 시각은 고정한다.
create function public.set_profile_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_profile_updated_at();

-- 가입 시 프로필을 만든다. 이메일은 이때 한 번만 복사한다.
-- 생성 시각과 갱신 시각은 같은 값으로 시작해야 하므로 now() 한 번을 공유한다.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ts timestamptz := now();
begin
  insert into public.profiles (id, email, created_at, updated_at)
  values (new.id, new.email, ts, ts);
  return new;
end;
$$;

-- SECURITY DEFINER 함수가 API로 호출되지 않도록 실행 권한을 모두 회수한다.
-- 트리거는 실행 권한 없이도 발동한다.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 이미 가입한 사용자가 있으면 프로필을 채운다.
insert into public.profiles (id, email, created_at, updated_at)
select id, email, now(), now()
from auth.users
on conflict (id) do nothing;
