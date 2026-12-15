import type { Metadata } from "next";
import { Noto_Sans_KR } from "next/font/google";
import { Suspense } from "react";

import { GoogleTagManager } from "@/components/google-tag-manager";
import { NaverAnalytics } from "@/components/naver-analytics";
import { PageViewTracker } from "@/components/page-view-tracker";
import { ReferralTracker } from "@/components/referral-tracker";

import "./globals.css";

const notoSansKr = Noto_Sans_KR({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  /* og:image 등 상대 경로 메타를 절대 주소로 만들어 줄 기준 도메인 */
  metadataBase: new URL("https://www.korhrd.co.kr"),
  title: "한평생직업훈련",
  description: "한평생직업훈련 학습관리시스템",
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/favicon.ico",
  },
  openGraph: {
    title: "한평생직업훈련",
    description: "한평생직업훈련 학습관리시스템",
    type: "website",
    locale: "ko_KR",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "한평생직업훈련" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "한평생직업훈련",
    description: "한평생직업훈련 학습관리시스템",
    images: ["/og-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className={`${notoSansKr.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        {/* 마케팅 링크(utm_source 등) 첫 방문을 쿠키로 남깁니다 — 회원가입 시 유입경로로 저장 */}
        <Suspense fallback={null}>
          <ReferralTracker />
        </Suspense>
        {children}
        {/* 네이버 프리미엄 로그분석 — 모든 페이지(관리자 제외) 공통 스크립트 */}
        <NaverAnalytics />
        {/* 페이지 방문을 우리 DB(page_views)에 남깁니다 — 취업 길찾기 방문 · 전환율 집계용 */}
        <PageViewTracker />
        {/* 구글 태그 관리자(GTM) — 모든 페이지(관리자 제외) 공통 */}
        <GoogleTagManager />
      </body>
    </html>
  );
}
