"use client";

import { useRef, useState, type CSSProperties } from "react";
import { ArrowUpToLine, Eye, Trash2 } from "lucide-react";

import {
  formatApplicantWithId,
  formatCertificateAmount,
  formatFullAddress,
  formatOptionalText,
} from "@/features/certificates/lib/certificate.utils";
import { CertificateDeliveryStatusBadge } from "@/features/certificates/components/certificate-delivery-status-badge";
import { M } from "@/features/courses/lib/course-design";
import type { CertificateListItem } from "@/features/certificates/types/certificate.types";
import {
  CERTIFICATE_EDITABLE_PAYMENT_METHODS,
  type CertificateEditablePaymentMethod,
} from "@/features/certificates/types/certificate-form.types";
import { PaymentStatusBadge } from "@/features/enrollments/components/payment-status-badge";
import { getPaymentMethodLabel } from "@/features/payments/lib/payment-method.utils";
import { formatDate } from "@/lib/shared/format-date";
// 결제 시각(UTC)을 한국 날짜로 — 서버(UTC)·브라우저(KST) 어디서 그려도 같은 날짜
import { toKstDate } from "@/lib/shared/kst-date";
import type { PaginatedResult } from "@/lib/shared/list-query";

type CertificateListTableProps = {
  result: PaginatedResult<CertificateListItem>;
  /** 지금 보는 칸 — 결제자 칸("")은 날짜 열이 「결제일」(입금완료 체크한 날)입니다 */
  paymentFilter?: "" | "unpaid";
  onDetailClick?: (item: CertificateListItem) => void;
  onDeleteClick?: (item: CertificateListItem) => void;
  /** 상태 체크박스 토글 — 켜면 입금완료, 끄면 대기중 */
  onTogglePaid?: (item: CertificateListItem, paid: boolean) => void;
  /** 배송 체크박스 토글 — 켜면 발송완료, 끄면 발송예정 */
  onToggleShipped?: (item: CertificateListItem, shipped: boolean) => void;
  /** 사진 없는 건의 "사진없이 발급합니다" 체크 토글 */
  onToggleNoPhoto?: (item: CertificateListItem, noPhoto: boolean) => void;
  /** 결제대기 건 끌어올리기 — 신청일을 오늘로 바꿔 맨 위로 올립니다 */
  onBumpClick?: (item: CertificateListItem) => void;
  /** 메모 저장 — 칸을 눌러 고치고 Enter·바깥 클릭이면 저장, Esc 면 취소 */
  onSaveMemo?: (item: CertificateListItem, memo: string) => Promise<boolean>;
  /** 결제방법 바꾸기 — 페이앱 카드결제 · 페이앱 계좌이체 · 무통장입금 */
  onChangePaymentMethod?: (item: CertificateListItem, method: CertificateEditablePaymentMethod) => Promise<unknown> | void;
};

const th: CSSProperties = {
  textAlign: "left",
  padding: "11px 10px",
  fontSize: 12,
  fontWeight: 500,
  color: M.mute,
  whiteSpace: "nowrap",
};
const td: CSSProperties = {
  padding: "13px 10px",
  fontSize: 13,
  color: M.body,
  verticalAlign: "middle",
};

const iconBtn: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "6px 10px",
  borderRadius: 7,
  fontSize: 12,
  fontWeight: 600,
  background: "#fff",
  cursor: "pointer",
  whiteSpace: "nowrap",
};

function CertificatePhotoCell({
  item,
  onToggleNoPhoto,
}: {
  item: CertificateListItem;
  onToggleNoPhoto?: (item: CertificateListItem, noPhoto: boolean) => void;
}) {
  if (!item.photoUrl) {
    // 사진이 없는 건은 목록에서 바로 "사진없이 발급" 체크로 확정할 수 있습니다
    return (
      <label
        style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 3, cursor: "pointer" }}
        title="체크하면 사진 없이 발급을 확정합니다"
      >
        <input
          type="checkbox"
          checked={item.issueWithoutPhoto}
          onChange={(event) => onToggleNoPhoto?.(item, event.target.checked)}
          style={{ width: 15, height: 15, cursor: "pointer", accentColor: "#3182F6" }}
        />
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            whiteSpace: "nowrap",
            color: item.issueWithoutPhoto ? "#3182F6" : M.mute,
          }}
        >
          사진없이 발급
        </span>
      </label>
    );
  }

  return (
    <a
      href={item.photoUrl}
      target="_blank"
      rel="noreferrer"
      title="사진 크게 보기"
      style={{
        display: "inline-flex",
        height: 48,
        width: 40,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        borderRadius: 6,
        border: `1px solid ${M.border}`,
        background: M.hover,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={item.photoUrl}
        alt={`${item.applicantName} 증명사진`}
        style={{ height: "100%", width: "100%", objectFit: "cover" }}
      />
    </a>
  );
}

export function CertificateListTable({
  result,
  paymentFilter = "",
  onDetailClick,
  onDeleteClick,
  onTogglePaid,
  onToggleShipped,
  onToggleNoPhoto,
  onBumpClick,
  onSaveMemo,
  onChangePaymentMethod,
}: CertificateListTableProps) {
  if (result.data.length === 0) {
    return (
      <div style={{ minHeight: 240, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, color: M.mute }}>
        조회된 자격증 신청 내역이 없습니다.
      </div>
    );
  }

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1280 }}>
        <thead>
          <tr style={{ borderTop: `1.5px solid ${M.ink}`, borderBottom: `1px solid ${M.line}` }}>
            <th style={{ ...th, textAlign: "center", width: 64 }}>끌어올리기</th>
            <th style={{ ...th, textAlign: "center", width: 56 }}>번호</th>
            <th style={{ ...th, textAlign: "center", width: 72 }}>구분</th>
            <th style={th}>자격증명</th>
            <th style={th}>신청자</th>
            <th style={{ ...th, width: 128 }}>연락처</th>
            <th style={{ ...th, width: 140 }}>유입경로</th>
            <th style={{ ...th, minWidth: 220 }}>배송정보</th>
            <th style={{ ...th, textAlign: "center", width: 56 }}>사진</th>
            <th style={{ ...th, textAlign: "right", width: 112 }}>발급비용</th>
            <th style={{ ...th, textAlign: "center", width: 124 }}>결제방법</th>
            <th style={{ ...th, textAlign: "center", width: 130 }}>결제상태</th>
            <th style={{ ...th, textAlign: "center", width: 110 }}>배송</th>
            <th style={{ ...th, textAlign: "center", width: 112 }}>{paymentFilter === "unpaid" ? "신청일" : "결제일"}</th>
            <th style={{ ...th, width: 180 }}>메모</th>
            <th style={{ ...th, textAlign: "center", width: 88 }}>신청내역</th>
            <th style={{ ...th, textAlign: "center", width: 88 }}>삭제</th>
          </tr>
        </thead>
        <tbody>
          {result.data.map((item, index) => {
            const rowNumber = result.total - ((result.page - 1) * result.pageSize + index);

            return (
              <tr
                key={item.id}
                style={{
                  borderBottom: `1px solid ${M.line}`,
                  // 입금 대기중 건은 눈에 띄게 핑크 배경
                  background: item.paymentStatus === "unpaid" ? "#FFE9EF" : undefined,
                }}
              >
                {/* 끌어올리기 — 결제대기 건의 신청일을 오늘로 바꿔 맨 위로.
                    본사가 신청일 2주 지난 건은 확인하지 않아, 뒤늦게 입금된 건은
                    날짜를 갱신해 명단에 최신으로 실리게 합니다. */}
                <td style={{ ...td, textAlign: "center" }}>
                  {item.paymentStatus === "unpaid" ? (
                    <button
                      type="button"
                      onClick={() => onBumpClick?.(item)}
                      title="신청일을 오늘로 바꾸고 목록 맨 위로 끌어올립니다"
                      style={{
                        display: "inline-flex",
                        padding: 6,
                        borderRadius: 7,
                        border: `1px solid ${M.border}`,
                        background: "#fff",
                        color: "#3182F6",
                        cursor: "pointer",
                      }}
                    >
                      <ArrowUpToLine style={{ width: 14, height: 14 }} />
                    </button>
                  ) : (
                    <span style={{ color: "#d1d5db" }}>—</span>
                  )}
                </td>
                <td style={{ ...td, textAlign: "center", color: M.mute }}>{rowNumber}</td>
                <td style={{ ...td, textAlign: "center" }}>
                  {/* 학점연계 = 오피스 자동발급, 나머지는 후납 (과정별 통계와 같은 기준) */}
                  <span
                    style={{
                      display: "inline-block",
                      padding: "3px 8px",
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      color: item.isCreditLink ? M.accent : M.mute,
                      background: item.isCreditLink ? "#EAF2FE" : "#F2F4F6",
                    }}
                  >
                    {item.isCreditLink ? "학점연계" : "후납"}
                  </span>
                </td>
                <td style={{ ...td, color: M.ink, fontWeight: 600 }}>{item.certificateName}</td>
                <td style={td}>{formatApplicantWithId(item.applicantName, item.memberLoginId)}</td>
                <td style={{ ...td, color: M.mute }}>{formatOptionalText(item.phone)}</td>
                {/* 유입경로 — 회원목록과 같은 규칙: 파트너스 코드가 있으면 코드, 아니면 경로, 없으면 - */}
                <td
                  style={{ ...td, color: M.mute, whiteSpace: "nowrap", maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis" }}
                  title={item.partnerCode ?? item.referralSource ?? undefined}
                >
                  {item.partnerCode ? (
                    <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: 6, background: "#EBF3FE", color: "#3182F6", fontSize: 11.5, fontWeight: 700 }}>
                      {item.partnerCode}
                    </span>
                  ) : item.referralSource ? (
                    item.referralSource.replace("_", " › ")
                  ) : (
                    "-"
                  )}
                </td>
                <td style={{ ...td, color: M.mute }}>
                  {formatFullAddress(item.postalCode, item.address, item.addressDetail)}
                </td>
                <td style={{ ...td, textAlign: "center" }}>
                  <CertificatePhotoCell item={item} onToggleNoPhoto={onToggleNoPhoto} />
                </td>
                <td style={{ ...td, textAlign: "right", color: M.ink, fontWeight: 600 }}>
                  {/* 실제 받은 금액 — 상세 창 「실결제금액」을 고치면 여기도 바뀝니다 (무료·할인 건이 100,000원으로 보이던 것) */}
                  {formatCertificateAmount(item.actualPaymentAmount)}
                </td>
                {/* 결제방법 — 값이 없으면 무통장입금 안내 상태입니다. 단 결제방법 없이 0원 결제완료는 무료 발급(행사 등) */}
                <td style={{ ...td, textAlign: "center" }}>
                  {!item.paymentMethod &&
                  item.actualPaymentAmount === 0 &&
                  (item.paymentStatus === "paid" || item.paymentStatus === "prepaid") ? (
                    "무료"
                  ) : onChangePaymentMethod ? (
                    <PaymentMethodSelect item={item} onChange={onChangePaymentMethod} />
                  ) : item.paymentMethod ? (
                    getPaymentMethodLabel(item.paymentMethod)
                  ) : (
                    "무통장"
                  )}
                </td>
                {/* 상태 — 라벨 + 체크박스. 체크하면 입금완료, 해제하면 대기중 */}
                <td style={{ ...td, textAlign: "center" }}>
                  {item.paymentStatus === "unpaid" || item.paymentStatus === "paid" ? (
                    <label
                      style={{ display: "inline-flex", alignItems: "center", gap: 7, cursor: "pointer", whiteSpace: "nowrap" }}
                    >
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: item.paymentStatus === "paid" ? "#3182F6" : M.danger,
                        }}
                      >
                        {item.paymentStatus === "paid" ? "입금완료" : "대기중"}
                      </span>
                      <input
                        type="checkbox"
                        checked={item.paymentStatus === "paid"}
                        onChange={(event) => onTogglePaid?.(item, event.target.checked)}
                        style={{ width: 15, height: 15, cursor: "pointer", accentColor: "#3182F6" }}
                      />
                    </label>
                  ) : (
                    <PaymentStatusBadge status={item.paymentStatus} />
                  )}
                </td>
                {/* 배송 — 체크하면 발송완료, 해제하면 발송예정 */}
                <td style={{ ...td, textAlign: "center" }}>
                  {item.deliveryStatus === "pending" || item.deliveryStatus === "shipped" ? (
                    <label
                      style={{ display: "inline-flex", alignItems: "center", gap: 7, cursor: "pointer", whiteSpace: "nowrap" }}
                    >
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: item.deliveryStatus === "shipped" ? "#3182F6" : M.danger,
                        }}
                      >
                        {item.deliveryStatus === "shipped" ? "발송완료" : "발송예정"}
                      </span>
                      <input
                        type="checkbox"
                        checked={item.deliveryStatus === "shipped"}
                        onChange={(event) => onToggleShipped?.(item, event.target.checked)}
                        style={{ width: 15, height: 15, cursor: "pointer", accentColor: "#3182F6" }}
                      />
                    </label>
                  ) : (
                    <CertificateDeliveryStatusBadge status={item.deliveryStatus} />
                  )}
                </td>
                <td style={{ ...td, textAlign: "center", color: M.mute }}>{paymentFilter === "unpaid" ? formatDate(item.appliedAt) : formatDate(item.paidAt ? toKstDate(item.paidAt) : null)}</td>
                <td style={{ ...td, width: 180 }}>
                  <MemoCell item={item} onSave={onSaveMemo} />
                </td>
                <td style={{ ...td, textAlign: "center" }}>
                  <button
                    type="button"
                    onClick={() => onDetailClick?.(item)}
                    style={{ ...iconBtn, margin: "0 auto", border: `1px solid ${M.border}`, color: M.text }}
                  >
                    <Eye style={{ width: 14, height: 14 }} />
                    보기
                  </button>
                </td>
                <td style={{ ...td, textAlign: "center" }}>
                  <button
                    type="button"
                    onClick={() => onDeleteClick?.(item)}
                    style={{ ...iconBtn, margin: "0 auto", border: "1px solid #f4c9cd", color: M.danger }}
                  >
                    <Trash2 style={{ width: 14, height: 14 }} />
                    삭제
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** 메모 칸(admin_memo) — 누르면 바로 고치는 입력칸으로 바뀝니다. 길면 두 줄까지 보이고 마우스를 올리면 전체가 보입니다.
 *  학생 배송 메모·자동발급 표식이 든 memo 칸과는 별개입니다. */
function MemoCell({
  item,
  onSave,
}: {
  item: CertificateListItem;
  onSave?: (item: CertificateListItem, memo: string) => Promise<boolean>;
}) {
  const current = item.adminMemo ?? "";
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(current);
  const [saving, setSaving] = useState(false);
  // 방금 저장한 값 — 목록 새로고침이 끝날 때까지 옛 메모가 잠깐 보이지 않게
  // base = 저장할 때의 서버 값. 새로고침으로 서버 값이 바뀌면(내 저장이든 남의 수정이든) 서버 값을 그대로 씁니다
  const [optimistic, setOptimistic] = useState<{ value: string; base: string } | null>(null);
  // Enter 저장 뒤 따라오는 blur, Esc 취소 뒤 blur 가 한 번 더 저장하지 않도록
  const busyRef = useRef(false);
  const cancelledRef = useRef(false);

  const shown = optimistic && optimistic.base === current ? optimistic.value : current;

  async function commit() {
    if (busyRef.current || cancelledRef.current) return;
    const next = draft.trim();
    if (next === shown.trim()) {
      setEditing(false);
      return;
    }
    busyRef.current = true;
    setSaving(true);
    try {
      const ok = (await onSave?.(item, next)) ?? false;
      // 실패하면 편집칸을 열어 둔 채로 — 쓴 글이 사라지지 않게
      if (ok) {
        setOptimistic({ value: next, base: current });
        setEditing(false);
      }
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <textarea
        autoFocus
        value={draft}
        readOnly={saving}
        maxLength={1000}
        rows={3}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(event) => {
          // Enter 저장, Shift+Enter 줄바꿈, Esc 취소 (한글 조합 중 Enter 는 무시 — Safari 는 keyCode 229)
          const composing = event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229;
          if (event.key === "Enter" && !event.shiftKey && !composing) {
            event.preventDefault();
            void commit();
          } else if (event.key === "Escape") {
            cancelledRef.current = true;
            setDraft(current);
            setEditing(false);
          }
        }}
        style={{
          width: "100%",
          minWidth: 160,
          padding: "6px 8px",
          fontSize: 12,
          lineHeight: 1.5,
          border: `1px solid ${M.accent}`,
          borderRadius: 7,
          resize: "vertical",
          fontFamily: "inherit",
        }}
      />
    );
  }

  return (
    <button
      type="button"
      title={shown ? `${shown}\n\n(눌러서 고치기)` : "눌러서 메모 쓰기"}
      onClick={() => {
        cancelledRef.current = false;
        setDraft(shown);
        setEditing(true);
      }}
      style={{
        display: "-webkit-box",
        WebkitLineClamp: 2,
        WebkitBoxOrient: "vertical",
        overflow: "hidden",
        width: "100%",
        minWidth: 160,
        minHeight: 30,
        padding: "5px 8px",
        textAlign: "left",
        fontSize: 12,
        lineHeight: 1.5,
        color: shown ? M.body : M.mute,
        background: "transparent",
        border: `1px dashed ${M.border}`,
        borderRadius: 7,
        cursor: "text",
        whiteSpace: "pre-wrap",
        wordBreak: "break-all",
      }}
    >
      {shown || "메모"}
    </button>
  );
}

/**
 * 결제방법 칸 — 고르면 바로 저장합니다 (2026-12-11 요청).
 * 값이 없는 옛 건은 무통장입금으로 보여 줍니다(목록이 원래 「무통장」으로 보이던 것과 같음).
 * 가상계좌·휴대폰처럼 세 가지 밖의 값은 그대로 보이게 한 줄 더 둡니다(고르면 세 가지 중 하나로 바뀜).
 */
function PaymentMethodSelect({
  item,
  onChange,
}: {
  item: CertificateListItem;
  onChange: (item: CertificateListItem, method: CertificateEditablePaymentMethod) => Promise<unknown> | void;
}) {
  // 저장하는 동안 막아 둡니다 — 연달아 바꾸면 늦게 끝난 요청 값이 남아 마지막 고른 값과 달라질 수 있어서
  const [saving, setSaving] = useState(false);
  const current = item.paymentMethod ?? "cash";
  const isEditable = CERTIFICATE_EDITABLE_PAYMENT_METHODS.some((option) => option.value === current);

  return (
    <select
      aria-label={`${item.applicantName} 결제방법`}
      value={current}
      disabled={saving}
      onChange={(event) => {
        const next = event.target.value as CertificateEditablePaymentMethod;
        // 원래 값(null 포함)과 비교 — 비어 있던 옛 건에서 「무통장입금」을 골라도 cash 로 확정 저장되게
        if (next === item.paymentMethod) return;
        setSaving(true);
        void Promise.resolve(onChange(item, next)).finally(() => setSaving(false));
      }}
      style={{
        fontSize: 12,
        padding: "4px 6px",
        border: `1px solid ${M.line}`,
        borderRadius: 6,
        background: "#fff",
        color: M.ink,
        maxWidth: 118,
        cursor: saving ? "wait" : "pointer",
        opacity: saving ? 0.6 : 1,
      }}
    >
      {!isEditable && item.paymentMethod ? (
        <option value={item.paymentMethod} disabled>
          {getPaymentMethodLabel(item.paymentMethod)}
        </option>
      ) : null}
      {CERTIFICATE_EDITABLE_PAYMENT_METHODS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
