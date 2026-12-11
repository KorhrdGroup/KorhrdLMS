import type { CertificateDeliveryStatus, PaymentStatus } from "@/types/database.types";

export type CertificateUpdateInput = {
  actualPaymentAmount?: number;
  deliveryStatus?: CertificateDeliveryStatus;
  paymentStatus?: PaymentStatus;
  photoUrl?: string;
  issueWithoutPhoto?: boolean;
  /** 관리자 메모(admin_memo) — 빈 글자면 지웁니다. memo(학생 배송 메모·자동발급 표식)와 별개 */
  adminMemo?: string;
  /** 결제방법 — 목록에서 고침: card(페이앱 카드결제) · bank_transfer(페이앱 계좌이체) · cash(무통장입금) */
  paymentMethod?: CertificateEditablePaymentMethod;
};

export const CERTIFICATE_EDITABLE_PAYMENT_METHODS = [
  { value: "card", label: "페이앱 카드결제" },
  { value: "bank_transfer", label: "페이앱 계좌이체" },
  { value: "cash", label: "무통장입금" },
] as const;

export type CertificateEditablePaymentMethod = (typeof CERTIFICATE_EDITABLE_PAYMENT_METHODS)[number]["value"];

export type CertificateMutationResult =
  | { success: true; message: string }
  | {
      success: false;
      message: string;
      field?: keyof CertificateUpdateInput;
    };

export type CertificateDeleteResult =
  | { success: true; message: string }
  | { success: false; message: string };
