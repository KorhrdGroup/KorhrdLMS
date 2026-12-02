import type {
  CertificateDeliveryStatus,
  CertificateKind,
  PaymentMethod,
  PaymentStatus,
} from "@/types/database.types";

export type CertificateQuickPeriod = "" | "1w" | "1m" | "2m" | "3m";

export type CertificateListQuery = {
  page: number;
  pageSize: number;
  certificateKind: CertificateKind | "";
  /** 자격증명(certificate_name) 필터 — 빈 값이면 전체 */
  certName: string;
  quickPeriod: CertificateQuickPeriod;
  startDate: string;
  endDate: string;
  search: string;
  /** 상단 메뉴 "발급신청"/"승인관리" 바로가기(예: `?deliveryStatus=pending`)를 위한 선택적 필터입니다. */
  deliveryStatus: CertificateDeliveryStatus | "";
  /** 분류 — "unpaid" 면 결제대기 학생만 봅니다 (2026-08-19, 본사 2주 미확인 대응) */
  /** 분류 탭 — "" = 결제자(결제완료), "unpaid" = 미결제자 (2026-10-06 두 칸으로 분리) */
  paymentFilter: "" | "unpaid";
  /** 구분 — "credit" 학점연계(오피스 자동발급) · "postpaid" 후납 · "" 전체 (2026-12-02) */
  source: "" | "credit" | "postpaid";
};

export type CertificateListItem = {
  id: string;
  certificateKind: CertificateKind;
  certificateName: string;
  memberLoginId: string;
  applicantName: string;
  phone: string | null;
  postalCode: string | null;
  address: string | null;
  addressDetail: string | null;
  photoUrl: string | null;
  /** 사진 없이 발급 확정 여부 */
  issueWithoutPhoto: boolean;
  issuanceCost: number;
  actualPaymentAmount: number;
  /** 결제방법. null 이면 무통장입금 안내 상태입니다. */
  paymentMethod: PaymentMethod | null;
  paymentStatus: PaymentStatus;
  deliveryStatus: CertificateDeliveryStatus;
  appliedAt: string;
  /** 결제(입금완료) 처리 시각 — 결제자 칸은 이 날짜로 보이고 걸러집니다 */
  paidAt: string | null;
  /** 학점연계(오피스 자동발급) 신청이면 true, 후납이면 false */
  isCreditLink: boolean;
  /** 관리자 메모(admin_memo) — 목록에서 바로 고칩니다 */
  adminMemo: string | null;
  createdAt: string;
  /** 관리자 상단 고정 시각. null 이면 고정 안 됨 */
  pinnedAt: string | null;
  /** 회원 유입경로("네이버카페_여주맘") — 회원 미연결(옛 시스템 이관분)이거나 없으면 null */
  referralSource: string | null;
  /** 파트너스 코드(STAR 등) — 있으면 유입경로 대신 이걸 보여줍니다(회원목록과 같은 규칙) */
  partnerCode: string | null;
};

/** 발급신청 변경 이력 한 줄 — DB 트리거가 기록(certificate_application_logs) */
export type CertificateChangeLog = {
  id: string;
  /** payment_status · payment_method · delivery_status · actual_payment_amount · applied_at · deleted_at · created */
  field: string;
  fromValue: string | null;
  toValue: string | null;
  /** 누가 — 관리자면 「이름(로그인ID)」, payapp·office-auto-issue, null 이면 자동·시스템 */
  actor: string | null;
  createdAt: string;
};

export type CertificateDetail = {
  id: string;
  /** 변경 이력 — 최신이 위 */
  changeLogs: CertificateChangeLog[];
  certificateKind: CertificateKind;
  certificateName: string;
  memberLoginId: string;
  applicantName: string;
  phone: string | null;
  birthDate: string | null;
  postalCode: string | null;
  address: string | null;
  addressDetail: string | null;
  photoUrl: string | null;
  /** 사진 없이 발급 확정 여부 */
  issueWithoutPhoto: boolean;
  issuanceCost: number;
  actualPaymentAmount: number;
  paymentMethod: PaymentMethod | null;
  paymentInfo: string | null;
  paymentStatus: PaymentStatus;
  /** PayApp 결제완료 통보를 받은 시각. 무통장입금 등 수기 확인 건은 null입니다. */
  paidAt: string | null;
  /** PayApp 결제요청번호(mul_no). 정산 대사할 때 PayApp 관리자와 대조하는 값입니다. */
  payappMulNo: string | null;
  deliveryStatus: CertificateDeliveryStatus;
  memo: string | null;
  appliedAt: string;
  issuedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type GetCertificateDetailResult =
  | { success: true; application: CertificateDetail }
  | { success: false; message: string };

export type CertificateExportRow = {
  certificateKind: CertificateKind;
  certificateName: string;
  memberLoginId: string;
  applicantName: string;
  /** YYYY-MM-DD — 자격증 제작에 필요(2026-10-06). 없으면 null */
  birthDate: string | null;
  phone: string | null;
  /** 미결제 행은 엑셀에서 빨간 글씨로 표시합니다 */
  paymentStatus: PaymentStatus;
  fullAddress: string;
  issuanceCost: number;
  actualPaymentAmount: number;
  paymentMethodLabel: string;
  paymentInfo: string | null;
  deliveryStatusLabel: string;
  memo: string | null;
  appliedAt: string;
};
