-- 발급신청 목록의 관리자 메모 칸 (2026-12-01 요청)
-- 기존 memo 칸은 학생 배송 메모 · "학점연계 자동발급 (오피스)" 표식(통계·오피스 전송이 이 글로 판정)을
-- 함께 담고 있어, 관리자가 목록에서 고치는 메모는 따로 둡니다.
alter table public.certificate_applications
  add column if not exists admin_memo text;

comment on column public.certificate_applications.admin_memo is '관리자 메모 — 발급신청 목록에서 바로 고침 (memo 는 학생 배송 메모·자동발급 표식)';
