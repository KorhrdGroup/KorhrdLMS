-- 변경 이력 보강 (Opus 5.5 리뷰, 2026-12-02)
-- 1) 신청 행을 완전 삭제해도 이력은 남깁니다 (on delete cascade → set null)
-- 2) 결제방법(payment_method) 변경도 기록
-- 3) security definer 함수의 search_path 를 비우고 이름을 스키마까지 적습니다

alter table public.certificate_application_logs
  alter column application_id drop not null;

alter table public.certificate_application_logs
  drop constraint if exists certificate_application_logs_application_id_fkey;

alter table public.certificate_application_logs
  add constraint certificate_application_logs_application_id_fkey
  foreign key (application_id) references public.certificate_applications (id) on delete set null;

create or replace function public.log_certificate_application_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor text := nullif(new.change_actor, '');
begin
  if new.payment_status is distinct from old.payment_status then
    insert into public.certificate_application_logs (application_id, field, from_value, to_value, actor)
    values (new.id, 'payment_status', old.payment_status::text, new.payment_status::text, v_actor);
  end if;

  if new.payment_method is distinct from old.payment_method then
    insert into public.certificate_application_logs (application_id, field, from_value, to_value, actor)
    values (new.id, 'payment_method', old.payment_method::text, new.payment_method::text, v_actor);
  end if;

  if new.delivery_status is distinct from old.delivery_status then
    insert into public.certificate_application_logs (application_id, field, from_value, to_value, actor)
    values (new.id, 'delivery_status', old.delivery_status::text, new.delivery_status::text, v_actor);
  end if;

  if new.actual_payment_amount is distinct from old.actual_payment_amount then
    insert into public.certificate_application_logs (application_id, field, from_value, to_value, actor)
    values (new.id, 'actual_payment_amount', old.actual_payment_amount::text, new.actual_payment_amount::text, v_actor);
  end if;

  if new.applied_at is distinct from old.applied_at then
    insert into public.certificate_application_logs (application_id, field, from_value, to_value, actor)
    values (new.id, 'applied_at', old.applied_at::text, new.applied_at::text, v_actor);
  end if;

  if new.deleted_at is distinct from old.deleted_at then
    insert into public.certificate_application_logs (application_id, field, from_value, to_value, actor)
    values (new.id, 'deleted_at', old.deleted_at::text, new.deleted_at::text, v_actor);
  end if;

  new.change_actor := null;
  return new;
end;
$$;

create or replace function public.log_certificate_application_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.certificate_application_logs (application_id, field, from_value, to_value, actor)
  values (new.id, 'created', null, new.payment_status::text, nullif(new.change_actor, ''));
  if new.change_actor is not null then
    update public.certificate_applications set change_actor = null where id = new.id;
  end if;
  return null;
end;
$$;

create or replace function public.set_certificate_credit_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.is_credit_link :=
    coalesce(new.memo like '학점연계 자동발급%', false)
    or exists (
      select 1 from public.members m
      where m.id = new.member_id and m.join_path = '학점연계 자동발급'
    );
  return new;
end;
$$;
