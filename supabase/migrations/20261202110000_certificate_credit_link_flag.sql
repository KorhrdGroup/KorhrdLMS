-- 발급신청 구분(학점연계 / 후납) — 목록 「구분」 칸과 검색 조건용 (2026-12-02 요청)
--
-- 기준은 과정별 통계(course-stats.service) · 업셀링 전송(api/partner/upsell-customers)과 같습니다:
--   학점연계 = 메모가 「학점연계 자동발급」으로 시작하거나, 회원 가입 경로가 「학점연계 자동발급」
--   후납     = 나머지 전부
-- 회원 표와 섞어 거르면 PostgREST 에서 or() 가 안 돼(교차 테이블) 신청 표에 값을 저장해 둡니다.
-- 메모·회원 연결이 바뀔 때마다 트리거가 다시 계산합니다.

alter table public.certificate_applications
  add column if not exists is_credit_link boolean not null default false;

comment on column public.certificate_applications.is_credit_link is
  '학점연계(오피스 자동발급) 신청이면 true, 후납이면 false — 트리거가 memo · 회원 join_path 로 계산';

create or replace function public.set_certificate_credit_link()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.is_credit_link :=
    coalesce(new.memo like '학점연계 자동발급%', false)
    or exists (
      select 1 from members m
      where m.id = new.member_id and m.join_path = '학점연계 자동발급'
    );
  return new;
end;
$$;

drop trigger if exists certificate_credit_link on public.certificate_applications;
create trigger certificate_credit_link
  before insert or update of memo, member_id on public.certificate_applications
  for each row execute function public.set_certificate_credit_link();

-- 이미 있는 신청 채우기 (트리거를 타지 않게 is_credit_link 만 직접 갱신)
update public.certificate_applications a
set is_credit_link = true
where not a.is_credit_link
  and (
    a.memo like '학점연계 자동발급%'
    or exists (select 1 from public.members m where m.id = a.member_id and m.join_path = '학점연계 자동발급')
  );

create index if not exists certificate_applications_credit_link_idx
  on public.certificate_applications (is_credit_link) where deleted_at is null;
