-- 발급신청 변경 이력 (2026-12-02 요청)
-- 「입금완료」 체크를 누가 언제 눌렀는지 남지 않아, 나중에 발급 문제가 생겼을 때 확인할 수 없었습니다
-- (이인정 건: 11-30 체크 → 12-02 해제, 누가 했는지 로그인 기록으로만 짐작).
--
-- 화면·자동결제·SQL 어느 길로 바뀌어도 빠지지 않게 DB 트리거가 기록합니다.
-- 누가 했는지는 앱이 같은 update 에 change_actor 를 실어 보내면 트리거가 꺼내 쓰고 바로 비웁니다
-- (다음 변경에 옛 이름이 따라붙지 않게). change_actor 가 없으면 actor 는 null = 「자동·시스템」.

alter table public.certificate_applications
  add column if not exists change_actor text;

comment on column public.certificate_applications.change_actor is
  '이번 변경을 한 사람(관리자 로그인ID 등) — 트리거가 이력에 옮기고 즉시 null 로 비움. 직접 읽지 말 것';

create table if not exists public.certificate_application_logs (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.certificate_applications (id) on delete cascade,
  field text not null,          -- payment_status · delivery_status · actual_payment_amount · applied_at · deleted_at · created
  from_value text,
  to_value text,
  actor text,                   -- 관리자 로그인ID, 'payapp' 등. null 이면 자동·시스템
  created_at timestamptz not null default now()
);

create index if not exists certificate_application_logs_app_idx
  on public.certificate_application_logs (application_id, created_at desc);

alter table public.certificate_application_logs enable row level security;

-- 조회만 허용(어드민 화면). 쓰기는 트리거(security definer)만 — 화면·API 로 이력을 고치거나 지울 수 없습니다.
drop policy if exists "certificate_application_logs select" on public.certificate_application_logs;
create policy "certificate_application_logs select"
  on public.certificate_application_logs for select using (true);

create or replace function public.log_certificate_application_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor text := nullif(new.change_actor, '');
begin
  if new.payment_status is distinct from old.payment_status then
    insert into certificate_application_logs (application_id, field, from_value, to_value, actor)
    values (new.id, 'payment_status', old.payment_status::text, new.payment_status::text, v_actor);
  end if;

  if new.delivery_status is distinct from old.delivery_status then
    insert into certificate_application_logs (application_id, field, from_value, to_value, actor)
    values (new.id, 'delivery_status', old.delivery_status::text, new.delivery_status::text, v_actor);
  end if;

  if new.actual_payment_amount is distinct from old.actual_payment_amount then
    insert into certificate_application_logs (application_id, field, from_value, to_value, actor)
    values (new.id, 'actual_payment_amount', old.actual_payment_amount::text, new.actual_payment_amount::text, v_actor);
  end if;

  if new.applied_at is distinct from old.applied_at then
    insert into certificate_application_logs (application_id, field, from_value, to_value, actor)
    values (new.id, 'applied_at', old.applied_at::text, new.applied_at::text, v_actor);
  end if;

  if new.deleted_at is distinct from old.deleted_at then
    insert into certificate_application_logs (application_id, field, from_value, to_value, actor)
    values (new.id, 'deleted_at', old.deleted_at::text, new.deleted_at::text, v_actor);
  end if;

  new.change_actor := null;
  return new;
end;
$$;

-- 새 신청 — FK 때문에 AFTER INSERT 에서 기록하고, 실려 온 change_actor 는 바로 비웁니다
-- (그 update 는 위 트리거를 거치지만 바뀐 칸이 없어 이력은 남지 않습니다).
create or replace function public.log_certificate_application_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into certificate_application_logs (application_id, field, from_value, to_value, actor)
  values (new.id, 'created', null, new.payment_status::text, nullif(new.change_actor, ''));
  if new.change_actor is not null then
    update certificate_applications set change_actor = null where id = new.id;
  end if;
  return null;
end;
$$;

drop trigger if exists certificate_application_change_log on public.certificate_applications;
create trigger certificate_application_change_log
  before update on public.certificate_applications
  for each row execute function public.log_certificate_application_change();

drop trigger if exists certificate_application_insert_log on public.certificate_applications;
create trigger certificate_application_insert_log
  after insert on public.certificate_applications
  for each row execute function public.log_certificate_application_insert();
