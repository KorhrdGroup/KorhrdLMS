import type {
  CertificateDeleteResult,
  CertificateMutationResult,
  CertificateUpdateInput,
} from "@/features/certificates/types/certificate-form.types";
import { CERTIFICATE_EDITABLE_PAYMENT_METHODS } from "@/features/certificates/types/certificate-form.types";
import { getCurrentAdminLoginId } from "@/lib/admin/current-admin";
import { todayInKst, toKstDate } from "@/lib/shared/kst-date";
import { createClient } from "@/lib/supabase/server";
import type { CertificateDeliveryStatus, Database, PaymentStatus } from "@/types/database.types";

/** 변경 이력에 남길 「누가」 — 로그인 정보를 못 읽으면 "admin" 으로라도 남깁니다 */
async function adminActor() {
  return (await getCurrentAdminLoginId()) ?? "admin";
}

function normalize(value: string) {
  return value.trim();
}

function emptyToNull(value: string) {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function validateCertificateUpdateInput(
  input: CertificateUpdateInput,
): CertificateMutationResult {
  if (
    input.actualPaymentAmount === undefined &&
    input.deliveryStatus === undefined &&
    input.paymentStatus === undefined &&
    input.photoUrl === undefined &&
    input.issueWithoutPhoto === undefined &&
    input.adminMemo === undefined &&
    input.paymentMethod === undefined
  ) {
    return { success: false, message: "변경할 항목이 없습니다." };
  }

  if (
    input.actualPaymentAmount !== undefined &&
    (!Number.isFinite(input.actualPaymentAmount) || input.actualPaymentAmount < 0)
  ) {
    return {
      success: false,
      message: "실결제금액은 0 이상의 숫자여야 합니다.",
      field: "actualPaymentAmount",
    };
  }

  if (input.deliveryStatus !== undefined) {
    const validStatuses: CertificateDeliveryStatus[] = [
      "pending",
      "preparing",
      "shipped",
      "delivered",
      "canceled",
    ];

    if (!validStatuses.includes(input.deliveryStatus)) {
      return {
        success: false,
        message: "유효하지 않은 배송상태입니다.",
        field: "deliveryStatus",
      };
    }
  }

  if (input.adminMemo !== undefined && input.adminMemo.length > 1000) {
    return { success: false, message: "메모는 1,000자까지 쓸 수 있습니다.", field: "adminMemo" };
  }

  if (
    input.paymentMethod !== undefined &&
    !CERTIFICATE_EDITABLE_PAYMENT_METHODS.some((option) => option.value === input.paymentMethod)
  ) {
    return { success: false, message: "결제방법이 올바르지 않습니다.", field: "paymentMethod" };
  }

  if (input.paymentStatus !== undefined) {
    const validPaymentStatuses: PaymentStatus[] = [
      "unpaid",
      "paid",
      "partial",
      "refunded",
      "canceled",
      "prepaid",
    ];

    if (!validPaymentStatuses.includes(input.paymentStatus)) {
      return {
        success: false,
        message: "유효하지 않은 결제상태입니다.",
        field: "paymentStatus",
      };
    }
  }

  return { success: true, message: "" };
}

export async function updateCertificateApplication(
  applicationId: string,
  input: CertificateUpdateInput,
): Promise<CertificateMutationResult> {
  const validation = validateCertificateUpdateInput(input);
  if (!validation.success) {
    return validation;
  }

  const supabase = await createClient();
  const payload: Database["public"]["Tables"]["certificate_applications"]["Update"] = {
    // 누가 바꿨는지 — DB 트리거가 변경 이력(certificate_application_logs)에 옮기고 비웁니다
    change_actor: await adminActor(),
  };

  if (input.actualPaymentAmount !== undefined) {
    payload.actual_payment_amount = input.actualPaymentAmount;
  }

  if (input.deliveryStatus !== undefined) {
    payload.delivery_status = input.deliveryStatus;

    // 배송상태를 "배송완료"(delivered)로 변경할 때 발급일을 함께 기록합니다.
    // 재발급 등으로 다시 delivered 처리하면 발급일도 최신 시점으로 갱신됩니다.
    if (input.deliveryStatus === "delivered") {
      payload.issued_at = new Date().toISOString();
    }
  }

  if (input.paymentStatus !== undefined) {
    payload.payment_status = input.paymentStatus;

    // 결제 시각 — 결제자 칸·엑셀이 이 날짜로 잡힙니다 (2026-12-03).
    // 「대기중」으로 풀 때: 오늘 결제된 건(방금 잘못 누른 체크)은 지우고, 어제 이전 결제는 남깁니다.
    //   → 확인하느라 풀었다 다시 체크한 옛 결제 건이 오늘 결제자·오늘 엑셀에 다시 올라가
    //     자격증이 또 만들어지지 않습니다. 잘못 누른 체크는 지워져, 나중에 진짜 입금되면 그날로 잡힙니다.
    // 다시 결제로 체크할 때: 남아 있는 결제일이 있으면 그대로, 없으면 지금 시각.
    const { data: current } = await supabase
      .from("certificate_applications")
      .select("payment_status, paid_at")
      .eq("id", applicationId)
      .maybeSingle();
    const wasPaid = current?.payment_status === "paid" || current?.payment_status === "prepaid";
    const nowPaid = input.paymentStatus === "paid" || input.paymentStatus === "prepaid";
    if (nowPaid && !wasPaid && !current?.paid_at) {
      payload.paid_at = new Date().toISOString();
    } else if (!nowPaid && wasPaid && current?.paid_at && toKstDate(current.paid_at) === todayInKst()) {
      payload.paid_at = null;
    }
  }

  if (input.photoUrl !== undefined) {
    payload.photo_url = emptyToNull(normalize(input.photoUrl));
    // 사진이 새로 올라오면 "사진없이 발급" 체크는 자동 해제합니다
    if (payload.photo_url) {
      payload.issue_without_photo = false;
    }
  }

  if (input.issueWithoutPhoto !== undefined) {
    payload.issue_without_photo = input.issueWithoutPhoto;
  }

  if (input.adminMemo !== undefined) {
    payload.admin_memo = emptyToNull(input.adminMemo);
  }

  if (input.paymentMethod !== undefined) {
    payload.payment_method = input.paymentMethod;
  }

  const { data, error } = await supabase
    .from("certificate_applications")
    .update(payload)
    .eq("id", applicationId)
    .is("deleted_at", null)
    .select(
      "id, member_id, course_id, certificate_name, actual_payment_amount, payment_status, payment_method, payapp_mul_no, paid_at",
    )
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return { success: false, message: "신청 내역을 찾을 수 없습니다." };
  }

  // 결제상태를 바꿨으면 결제관리(course_payments)에도 같은 건을 반영합니다.
  // (PayApp 자동결제는 웹훅이, 무통장 수기 확인은 여기가 기록합니다)
  if (input.paymentStatus !== undefined) {
    try {
      await syncCertificatePaymentRecord(supabase, data);
    } catch (syncError) {
      // 신청 내역 수정 자체는 이미 끝났으므로 기록 실패는 로그만 남깁니다.
      console.error("[certificates] 결제관리 기록 실패:", syncError);
    }
  }

  // 결제방법을 고쳤으면 결제관리(course_payments)의 같은 건도 맞춥니다 — 실패해도 신청 수정은 끝났으니 로그만
  if (input.paymentMethod !== undefined) {
    const { error: methodSyncError } = await supabase
      .from("course_payments")
      .update({ payment_method: input.paymentMethod })
      .eq("pg_order_id", data.payapp_mul_no ?? `cert-${data.id}`)
      .is("deleted_at", null);
    if (methodSyncError) {
      console.error("[certificates] 결제관리 결제방법 반영 실패:", methodSyncError.message);
    }
  }

  return { success: true, message: "신청 내역이 수정되었습니다." };
}

type PaymentSyncRow = {
  id: string;
  member_id: string;
  course_id: string | null;
  certificate_name: string;
  actual_payment_amount: number;
  payment_status: PaymentStatus;
  payment_method: Database["public"]["Enums"]["payment_method"] | null;
  payapp_mul_no: string | null;
  paid_at: string | null;
};

/**
 * 자격증 발급비 결제 건을 결제관리 목록(course_payments)에 반영합니다.
 * 같은 신청 건(pg_order_id = cert-<신청id>, PayApp 건은 mul_no)이 이미 있으면
 * 상태만 갱신합니다.
 */
async function syncCertificatePaymentRecord(
  supabase: Awaited<ReturnType<typeof createClient>>,
  row: PaymentSyncRow,
) {
  // course_payments.course_id 가 필수라 과정 정보 없는 옛 신청 건은 건너뜁니다.
  if (!row.course_id) {
    return;
  }

  const status: Database["public"]["Enums"]["course_payment_status"] =
    row.payment_status === "paid" || row.payment_status === "prepaid"
      ? "paid"
      : row.payment_status === "canceled"
        ? "canceled"
        : row.payment_status === "refunded"
          ? "refunded"
          : "pending"; // unpaid·partial 등 미확정

  // PayApp 건은 웹훅이 mul_no 로 만들어 둔 행을, 수기 건은 cert-<id> 행을 찾습니다.
  const orderId = row.payapp_mul_no ?? `cert-${row.id}`;

  const { data: existing } = await supabase
    .from("course_payments")
    .select("id")
    .eq("pg_order_id", orderId)
    .is("deleted_at", null)
    .maybeSingle();

  const timestamps = {
    // 승인 시각은 신청의 결제 시각과 같게 — 풀었다 다시 체크한 옛 건이 오늘 매출로 잡히지 않게
    approved_at: status === "paid" ? (row.paid_at ?? new Date().toISOString()) : null,
    canceled_at: status === "canceled" || status === "refunded" ? new Date().toISOString() : null,
  };

  if (existing) {
    await supabase
      .from("course_payments")
      .update({ status, amount: row.actual_payment_amount, ...timestamps })
      .eq("id", existing.id);
    return;
  }

  await supabase.from("course_payments").insert({
    member_id: row.member_id,
    course_id: row.course_id,
    amount: row.actual_payment_amount,
    payment_method: row.payment_method ?? "bank_transfer",
    status,
    // 대시보드 매출은 이 날짜로 합산 — 옛 결제 건을 풀었다 체크해도 오늘 매출로 잡히지 않게 원래 결제일로
    payment_date: row.paid_at ? toKstDate(row.paid_at) : todayInKst(),
    product_name: `${row.certificate_name} 발급비`,
    pg_provider: row.payapp_mul_no ? "payapp" : null,
    pg_order_id: orderId,
    memo: "자격증 발급비 (어드민 결제상태 변경 시 자동 기록)",
    ...timestamps,
  });
}

export async function deleteCertificateApplication(
  applicationId: string,
): Promise<CertificateDeleteResult> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("certificate_applications")
    .update({ deleted_at: new Date().toISOString(), change_actor: await adminActor() })
    .eq("id", applicationId)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return { success: false, message: "신청 내역을 찾을 수 없습니다." };
  }

  return { success: true, message: "신청 내역이 삭제되었습니다." };
}

/**
 * 결제대기 건 끌어올리기 — 신청일을 처리한 날짜(오늘)로 바꿉니다.
 * 본사(협회)가 신청일 2주 지난 건은 확인하지 않아, 뒤늦게 입금된 건은
 * 신청일을 갱신해 목록 맨 위로 올리고 명단에도 최신 날짜로 실리게 합니다.
 */
export async function bumpCertificateApplication(
  applicationId: string,
): Promise<CertificateMutationResult> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("certificate_applications")
    /* created_at 도 지금으로 — 같은 날짜 안 순서는 created_at 이 가르는데,
       이관 건은 등록시각이 이관일로 남아 있어 오늘 신청들 아래에 깔립니다
       (2026-08-19 "맨 최상단이 아님" 문의) */
    .update({ applied_at: todayInKst(), created_at: new Date().toISOString(), change_actor: await adminActor() })
    .eq("id", applicationId)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return { success: false, message: "신청 내역을 찾을 수 없습니다." };
  }

  return {
    success: true,
    message: "신청일을 오늘로 바꾸고 목록 맨 위로 끌어올렸습니다.",
  };
}
