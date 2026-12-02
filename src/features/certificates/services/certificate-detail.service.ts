import { CERTIFICATE_DETAIL_SELECT } from "@/features/certificates/constants";
import type {
  CertificateDetail,
  GetCertificateDetailResult,
} from "@/features/certificates/types/certificate.types";
import { signProtectedMediaUrl } from "@/lib/r2/signed-url";
import { createClient } from "@/lib/supabase/server";
import type {
  CertificateDeliveryStatus,
  CertificateKind,
  PaymentMethod,
  PaymentStatus,
} from "@/types/database.types";

type CertificateDetailRow = {
  id: string;
  certificate_kind: CertificateKind;
  certificate_name: string;
  member_login_id: string;
  applicant_name: string;
  phone: string | null;
  birth_date: string | null;
  postal_code: string | null;
  address: string | null;
  address_detail: string | null;
  photo_url: string | null;
  issue_without_photo: boolean;
  issuance_cost: number;
  actual_payment_amount: number;
  payment_method: PaymentMethod | null;
  payment_info: string | null;
  paid_at: string | null;
  payapp_mul_no: string | null;
  payment_status: PaymentStatus;
  delivery_status: CertificateDeliveryStatus;
  memo: string | null;
  applied_at: string;
  issued_at: string | null;
  created_at: string;
  updated_at: string;
};

function mapCertificateDetail(
  row: CertificateDetailRow,
  changeLogs: CertificateDetail["changeLogs"],
): CertificateDetail {
  return {
    id: row.id,
    changeLogs,
    certificateKind: row.certificate_kind,
    certificateName: row.certificate_name,
    memberLoginId: row.member_login_id,
    applicantName: row.applicant_name,
    phone: row.phone,
    birthDate: row.birth_date,
    postalCode: row.postal_code,
    address: row.address,
    addressDetail: row.address_detail,
    // R2(videokorhrd.com) 사진은 서명해야 열립니다 — 다른 출처(Supabase 등)는 그대로 통과
    photoUrl: signProtectedMediaUrl(row.photo_url),
    issueWithoutPhoto: row.issue_without_photo,
    issuanceCost: row.issuance_cost,
    actualPaymentAmount: row.actual_payment_amount,
    paymentMethod: row.payment_method,
    paymentInfo: row.payment_info,
    paidAt: row.paid_at,
    payappMulNo: row.payapp_mul_no,
    paymentStatus: row.payment_status,
    deliveryStatus: row.delivery_status,
    memo: row.memo,
    appliedAt: row.applied_at,
    issuedAt: row.issued_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getCertificateDetail(
  applicationId: string,
): Promise<GetCertificateDetailResult> {
  if (!applicationId.trim()) {
    return { success: false, message: "신청 내역을 찾을 수 없습니다." };
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("certificate_applications")
    .select(CERTIFICATE_DETAIL_SELECT)
    .eq("id", applicationId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return { success: false, message: "신청 내역을 찾을 수 없습니다." };
  }

  return {
    success: true,
    application: mapCertificateDetail(data as CertificateDetailRow, await getChangeLogs(applicationId)),
  };
}

/** 변경 이력 — 관리자 로그인ID 는 이름을 붙여 「자격증관리(cert@korhrd.kr)」처럼 보여 줍니다.
 *  이력 조회가 실패해도 상세 화면은 떠야 하므로 빈 목록으로 넘깁니다. */
async function getChangeLogs(applicationId: string): Promise<CertificateDetail["changeLogs"]> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("certificate_application_logs")
      .select("id, field, from_value, to_value, actor, created_at")
      .eq("application_id", applicationId)
      .order("created_at", { ascending: false })
      .limit(100);
    const rows = data ?? [];

    const loginIds = [...new Set(rows.map((r) => r.actor).filter((a): a is string => !!a && a.includes("@")))];
    const names = new Map<string, string>();
    if (loginIds.length > 0) {
      const { data: admins } = await supabase.from("admin_users").select("login_id, name").in("login_id", loginIds);
      for (const a of admins ?? []) if (a.login_id && a.name) names.set(a.login_id, a.name);
    }

    return rows.map((r) => ({
      id: r.id,
      field: r.field,
      fromValue: r.from_value,
      toValue: r.to_value,
      actor: r.actor && names.has(r.actor) ? `${names.get(r.actor)}(${r.actor})` : r.actor,
      createdAt: r.created_at,
    }));
  } catch {
    return [];
  }
}
