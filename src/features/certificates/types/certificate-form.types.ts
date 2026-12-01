import type { CertificateDeliveryStatus, PaymentStatus } from "@/types/database.types";

export type CertificateUpdateInput = {
  actualPaymentAmount?: number;
  deliveryStatus?: CertificateDeliveryStatus;
  paymentStatus?: PaymentStatus;
  photoUrl?: string;
  issueWithoutPhoto?: boolean;
  /** 관리자 메모(admin_memo) — 빈 글자면 지웁니다. memo(학생 배송 메모·자동발급 표식)와 별개 */
  adminMemo?: string;
};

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
