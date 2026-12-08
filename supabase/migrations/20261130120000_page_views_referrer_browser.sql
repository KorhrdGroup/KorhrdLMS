-- 방문의 정체(광고·검색·직접·봇)를 가리려고 유입 출처와 브라우저 종류를 같이 남긴다.
-- 전체 주소·검색어·User-Agent 원문은 남기지 않는다.
alter table page_views
  add column if not exists referrer_host text,  -- 'search.naver.com'. 사이트에 새로 들어온 화면에만 남고, 이후 화면 이동은 null
  add column if not exists browser text,        -- 'Chrome', 'Mobile Safari'
  add column if not exists os text,             -- 'Windows', 'iOS'
  add column if not exists device text;         -- 'desktop' | 'mobile' | 'tablet' …
