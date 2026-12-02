-- 회원 가입 경로(join_path)를 나중에 고치면 그 회원 신청의 「구분」(is_credit_link)도 다시 계산 (Opus 5.5 리뷰)
-- member_id 를 자기 자신으로 update 하면 certificate_credit_link 트리거(update of memo, member_id)가 다시 돕니다.
create or replace function public.recalc_certificate_credit_link_for_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.certificate_applications
  set member_id = member_id
  where member_id = new.id;
  return null;
end;
$$;

drop trigger if exists members_join_path_credit_link on public.members;
create trigger members_join_path_credit_link
  after update of join_path on public.members
  for each row
  when (old.join_path is distinct from new.join_path)
  execute function public.recalc_certificate_credit_link_for_member();
