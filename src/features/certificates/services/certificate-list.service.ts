import { CERTIFICATE_LIST_SELECT } from "@/features/certificates/constants";
import { resolveQuickPeriodRange } from "@/features/certificates/lib/certificate-list-query";
import type {
  CertificateListItem,
  CertificateListQuery,
} from "@/features/certificates/types/certificate.types";
import {
  getPaginationRange,
  getTotalPages,
  type PaginatedResult,
} from "@/lib/shared/list-query";
import { signProtectedMediaUrl } from "@/lib/r2/signed-url";
import { BABY_ADMIN_PARTNER_CODE, isBabyAdmin } from "@/lib/admin/current-admin";
import { fetchAllRows } from "@/lib/shared/fetch-all-rows";
import { createClient } from "@/lib/supabase/server";
import type {
  CertificateDeliveryStatus,
  CertificateKind,
  PaymentMethod,
  PaymentStatus,
} from "@/types/database.types";

/** 결제자 칸 — 결제완료·선납 */
export const PAID_STATUSES = ["paid", "prepaid"] as const;
/** 미결제자 칸 — 그 밖의 모든 상태(payment_status enum 기준, 지금 데이터는 unpaid 뿐) */
export const UNPAID_STATUSES = ["unpaid", "partial", "canceled", "refunded"] as const;

type CertificateListRow = {
  id: string;
  certificate_kind: CertificateKind;
  certificate_name: string;
  member_login_id: string;
  applicant_name: string;
  phone: string | null;
  postal_code: string | null;
  address: string | null;
  address_detail: string | null;
  photo_url: string | null;
  issue_without_photo: boolean;
  issuance_cost: number;
  actual_payment_amount: number;
  payment_method: PaymentMethod | null;
  payment_status: PaymentStatus;
  delivery_status: CertificateDeliveryStatus;
  applied_at: string;
  paid_at: string | null;
  admin_memo: string | null;
  is_credit_link: boolean;
  created_at: string;
  pinned_at: string | null;
  /** 회원 조인 — 옛 시스템 이관분처럼 회원이 연결되지 않은 신청은 null */
  member: { partner_code: string | null; referral_source: string | null } | null;
};

function mapCertificateListItem(row: CertificateListRow): CertificateListItem {
  return {
    id: row.id,
    certificateKind: row.certificate_kind,
    certificateName: row.certificate_name,
    memberLoginId: row.member_login_id,
    applicantName: row.applicant_name,
    phone: row.phone,
    postalCode: row.postal_code,
    address: row.address,
    addressDetail: row.address_detail,
    // R2(videokorhrd.com) 사진은 서명해야 열립니다 — 다른 출처(Supabase 등)는 그대로 통과
    photoUrl: signProtectedMediaUrl(row.photo_url),
    issueWithoutPhoto: row.issue_without_photo,
    issuanceCost: row.issuance_cost,
    actualPaymentAmount: row.actual_payment_amount,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    deliveryStatus: row.delivery_status,
    appliedAt: row.applied_at,
    paidAt: row.paid_at,
    adminMemo: row.admin_memo,
    isCreditLink: row.is_credit_link,
    createdAt: row.created_at,
    pinnedAt: row.pinned_at,
    referralSource: row.member?.referral_source ?? null,
    partnerCode: row.member?.partner_code ?? null,
  };
}

function getEffectiveDateRange(query: CertificateListQuery) {
  if (query.startDate || query.endDate) {
    return {
      startDate: query.startDate,
      endDate: query.endDate,
    };
  }

  if (query.quickPeriod) {
    return resolveQuickPeriodRange(query.quickPeriod);
  }

  return { startDate: "", endDate: "" };
}

export function applyCertificateListFilters<
  T extends {
    eq: (column: string, value: string) => T;
    gte: (column: string, value: string) => T;
    lte: (column: string, value: string) => T;
    or: (filters: string) => T;
    in: (column: string, values: readonly string[]) => T;
  },
>(builder: T, query: CertificateListQuery): T {
  const { startDate, endDate } = getEffectiveDateRange(query);

  if (query.certificateKind) {
    builder = builder.eq("certificate_kind", query.certificateKind);
  }

  if (query.certName) {
    builder = builder.eq("certificate_name", query.certName);
  }

  if (query.deliveryStatus) {
    builder = builder.eq("delivery_status", query.deliveryStatus);
  }

  // 구분 — 학점연계(오피스 자동발급) / 후납. is_credit_link 는 DB 트리거가 메모·회원 가입 경로로 계산
  if (query.source === "credit") {
    builder = builder.eq("is_credit_link", "true");
  } else if (query.source === "postpaid") {
    builder = builder.eq("is_credit_link", "false");
  }

  // 결제자/미결제자 두 칸 — 결제 체크하면 미결제자에서 빠져 결제자로 넘어갑니다
  builder =
    query.paymentFilter === "unpaid"
      ? builder.in("payment_status", UNPAID_STATUSES)
      : builder.in("payment_status", PAID_STATUSES);

  // 날짜 조회 — 미결제자는 신청일, 결제자는 결제(입금완료 체크)한 날 기준 (2026-12-01 요청).
  // 옛날에 신청하고 오늘 입금된 사람이 「오늘」 조회·엑셀에 잡히도록. paid_at 은 시각이라 KST 하루로 끊습니다.
  if (query.paymentFilter === "unpaid") {
    if (startDate) builder = builder.gte("applied_at", startDate);
    if (endDate) builder = builder.lte("applied_at", endDate);
  } else {
    if (startDate) builder = builder.gte("paid_at", `${startDate}T00:00:00+09:00`);
    if (endDate) builder = builder.lte("paid_at", `${endDate}T23:59:59.999+09:00`);
  }

  if (query.search) {
    const keyword = `%${query.search}%`;
    builder = builder.or(
      `applicant_name.ilike.${keyword},member_login_id.ilike.${keyword},phone.ilike.${keyword}`,
    );
  }

  return builder;
}

export async function getCertificateList(
  query: CertificateListQuery,
): Promise<PaginatedResult<CertificateListItem>> {
  const supabase = await createClient();
  const { from, to } = getPaginationRange(query.page, query.pageSize);

  // 유입경로 열을 위해 회원을 조인합니다. 아기관리자는 파트너스 코드(STAR) 회원의 신청만
  // 봐야 해서 inner 조인으로 거르고, 그 외엔 회원 미연결(이관분)도 보이도록 left 조인입니다.
  const babyScoped = await isBabyAdmin();
  const select = babyScoped
    ? `${CERTIFICATE_LIST_SELECT}, member:members!inner ( partner_code, referral_source )`
    : `${CERTIFICATE_LIST_SELECT}, member:members ( partner_code, referral_source )`;

  let builder = supabase
    .from("certificate_applications")
    .select(select, { count: "exact" })
    .is("deleted_at", null);

  // 결제자 칸은 결제된 순서 최신이 맨 위 — 방금 결제 체크한 사람이 1번으로 쌓입니다
  if (query.paymentFilter !== "unpaid") {
    builder = builder.order("paid_at", { ascending: false, nullsFirst: false });
  }

  builder = builder
    .order("applied_at", { ascending: false })
    .order("created_at", { ascending: false })
    /* 이관분 8,849건은 created_at 이 전부 이관 시각으로 같아, 여기까지만으로는
       같은 날짜 안의 순서가 요청마다 뒤섞입니다(같은 사람 3건이 흩어져 보임).
       옛 시스템 번호로 동점을 갈라 엑셀 원본과 같은 순서로 고정합니다. */
    .order("legacy_no", { ascending: false, nullsFirst: false })
    .order("id", { ascending: false });

  if (babyScoped) {
    builder = builder.eq("member.partner_code" as never, BABY_ADMIN_PARTNER_CODE as never);
  }

  builder = applyCertificateListFilters(builder, query);

  const { data, count, error } = await builder.range(from, to);

  if (error) {
    throw new Error(error.message);
  }

  const rows = (data ?? []) as unknown as CertificateListRow[];
  const total = count ?? 0;

  return {
    data: rows.map(mapCertificateListItem),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: getTotalPages(total, query.pageSize),
  };
}

/** 필터 드롭다운용 — 신청 내역에 존재하는 자격증명 목록(가나다순) */
export async function listCertificateNames(): Promise<string[]> {
  const supabase = await createClient();
  // 9,000건이 넘어 한 번에 받으면 1,000행에서 잘려 자격증명이 빠집니다 — 끝까지 이어 받습니다
  const data = await fetchAllRows((from, to) =>
    supabase
      .from("certificate_applications")
      .select("certificate_name")
      .is("deleted_at", null)
      .order("id", { ascending: true })
      .range(from, to),
  );
  const names = new Set(data.map((row) => row.certificate_name).filter(Boolean));
  return Array.from(names).sort((a, b) => a.localeCompare(b, "ko"));
}

/**
 * 결제자 / 미결제자 칸 건수 — 지금 걸린 검색·기간·자격증 필터는 그대로, 결제 구분만 바꿔 셉니다.
 * 아기관리자는 목록과 같이 STAR 회원 신청만 셉니다.
 */
export async function getCertificatePaymentCounts(
  query: CertificateListQuery,
): Promise<{ paid: number; unpaid: number }> {
  const supabase = await createClient();
  const babyScoped = await isBabyAdmin();
  const select = babyScoped ? "id, member:members!inner ( partner_code )" : "id";

  const count = async (paymentFilter: CertificateListQuery["paymentFilter"]) => {
    let builder = supabase
      .from("certificate_applications")
      .select(select, { count: "exact", head: true })
      .is("deleted_at", null);
    if (babyScoped) {
      builder = builder.eq("member.partner_code" as never, BABY_ADMIN_PARTNER_CODE as never);
    }
    builder = applyCertificateListFilters(builder, { ...query, paymentFilter });
    const { count: n, error } = await builder;
    if (error) throw new Error(error.message);
    return n ?? 0;
  };

  const [paid, unpaid] = await Promise.all([count(""), count("unpaid")]);
  return { paid, unpaid };
}
