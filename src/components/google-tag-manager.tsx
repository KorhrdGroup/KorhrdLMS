"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";

/** 네이버 광고 담당이 준 구글 태그 관리자 컨테이너 ID (2026-12-15) */
const GTM_ID = "GTM-WJ7SS767";

/**
 * 구글 태그 관리자(GTM) — 루트 레이아웃에서 모든 페이지에 한 번만 심습니다(관리자 화면 제외).
 *
 * 요청받은 코드에는 구글 표준 설치 코드에 있는 시작 신호(gtm.start · event "gtm.js")가 없어
 * 「모든 페이지」 트리거가 안 걸릴 수 있습니다. 그래서 구글 표준 설치 코드를 그대로 씁니다.
 * 새로고침 없는 화면 이동은 GTM 의 「기록 변경(History Change)」 트리거로 잡습니다.
 */
export function GoogleTagManager() {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;

  return (
    <Script id="google-tag-manager" strategy="afterInteractive">
      {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`}
    </Script>
  );
}
