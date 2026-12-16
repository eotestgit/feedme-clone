-- 사용자가 저장한 글. 변환 결과의 복사본을 보관하며 소유자만 읽고 지울 수 있다.
create table public.saved_articles (
  id uuid not null primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  url text not null,
  title text not null,
  author text not null default '',
  domain text not null default '',
  favicon text not null default '',
  published text not null default '',
  word_count integer not null default 0 check (word_count >= 0),
  markdown text not null,
  saved_at timestamptz not null default now(),
  -- 같은 사용자가 같은 URL을 다시 저장하면 새 행이 아니라 기존 행을 갱신한다.
  unique (user_id, url)
);

-- 목록은 사용자별로 최근 저장 순으로 읽는다.
create index saved_articles_user_saved_at_idx
  on public.saved_articles (user_id, saved_at desc);

alter table public.saved_articles enable row level security;

-- Data API 노출 범위: 본인 행의 읽기, 저장(upsert), 삭제만 허용한다.
revoke all on table public.saved_articles from anon, authenticated;
grant select, insert, update, delete on table public.saved_articles to authenticated;

create policy "saved_articles_select_own" on public.saved_articles
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "saved_articles_insert_own" on public.saved_articles
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "saved_articles_update_own" on public.saved_articles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "saved_articles_delete_own" on public.saved_articles
  for delete to authenticated
  using ((select auth.uid()) = user_id);
