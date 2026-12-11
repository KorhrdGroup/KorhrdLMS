"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { AdminListPagination } from "@/components/admin/ui/admin-list-pagination";
import {
  bumpCertificateApplicationAction,
  updateCertificateApplicationAction,
} from "@/features/certificates/actions/certificate.actions";
import { M } from "@/features/courses/lib/course-design";
import { CertificateAddModal } from "@/features/certificates/components/certificate-add-modal";
import { CertificateDeleteConfirmModal } from "@/features/certificates/components/certificate-delete-confirm-modal";
import { CertificateDetailModal } from "@/features/certificates/components/certificate-detail-modal";
import { CertificateListTable } from "@/features/certificates/components/certificate-list-table";
import { CertificateListToolbar } from "@/features/certificates/components/certificate-list-toolbar";
import { CERTIFICATE_DELIVERY_STATUS_LABELS } from "@/features/certificates/constants";
import { CERTIFICATE_EDITABLE_PAYMENT_METHODS } from "@/features/certificates/types/certificate-form.types";
import {
  buildCertificateListQueryString,
  buildCertificatePageHref,
} from "@/features/certificates/lib/certificate-list-query";
import type {
  CertificateListItem,
  CertificateListQuery,
} from "@/features/certificates/types/certificate.types";
import type { PaginatedResult } from "@/lib/shared/list-query";

type CertificateListViewProps = {
  result: PaginatedResult<CertificateListItem>;
  query: CertificateListQuery;
  /** 필터 드롭다운용 자격증명 목록 */
  certNames: string[];
  /** 결제자 / 미결제자 칸 건수 (지금 필터 기준) */
  paymentCounts: { paid: number; unpaid: number };
  /** 발급신청 추가 버튼 — 아기관리자는 false 라 버튼이 안 보입니다 */
  canAdd: boolean;
};

export function CertificateListView({ result, query, certNames, paymentCounts, canAdd }: CertificateListViewProps) {
  const router = useRouter();
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailApplicationId, setDetailApplicationId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CertificateListItem | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleActionSuccess(message: string) {
    setSuccessMessage(message);
    setErrorMessage(null);
    router.refresh();
  }

  /** 목록에서 바로 상태 처리 — 대기중 체크 → 입금완료, 발송예정 → 발송완료 */
  async function handleQuickUpdate(
    item: CertificateListItem,
    input: Parameters<typeof updateCertificateApplicationAction>[1],
    doneMessage: string,
  ): Promise<boolean> {
    setSuccessMessage(null);
    setErrorMessage(null);
    try {
      const result = await updateCertificateApplicationAction(item.id, input);
      if (!result.success) {
        setErrorMessage(result.message);
        return false;
      }
      handleActionSuccess(`${item.applicantName} — ${doneMessage}`);
      return true;
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "처리에 실패했습니다.");
      return false;
    }
  }

  /** 결제대기 건 끌어올리기 — 신청일을 오늘로 바꿔 맨 위로 (본사 2주 미확인 대응) */
  async function handleBump(item: CertificateListItem) {
    if (
      !window.confirm(
        `${item.applicantName} 님의 신청일을 오늘 날짜로 바꾸고 목록 맨 위로 끌어올릴까요?`,
      )
    ) {
      return;
    }
    setSuccessMessage(null);
    setErrorMessage(null);
    try {
      const result = await bumpCertificateApplicationAction(item.id);
      if (!result.success) {
        setErrorMessage(result.message);
        return;
      }
      handleActionSuccess(`${item.applicantName} — ${result.message}`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "처리에 실패했습니다.");
    }
  }

  function handleDetailClick(item: CertificateListItem) {
    setSuccessMessage(null);
    setErrorMessage(null);
    setDetailApplicationId(item.id);
    setDetailOpen(true);
  }

  function handleDeleteClick(item: CertificateListItem) {
    setSuccessMessage(null);
    setErrorMessage(null);
    setDeleteTarget(item);
    setDeleteOpen(true);
  }

  const description = query.deliveryStatus
    ? `배송상태 "${CERTIFICATE_DELIVERY_STATUS_LABELS[query.deliveryStatus]}" 신청건만 조회 중입니다.`
    : "학생이 프론트 자격증발급신청에서 접수한 신청 목록을 확인하고, 사진·배송정보·결제정보 확인 및 배송 여부를 관리할 수 있습니다.";

  return (
    <div
      style={{
        background: "#ffffff",
        color: M.text,
        margin: -24,
        padding: 24,
        minHeight: "calc(100% + 48px)",
      }}
    >
      <div style={{ marginBottom: 22, display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
        <div>
          <div style={{ fontSize: 12, color: M.mute, marginBottom: 8 }}>
            자격증신청 <span style={{ margin: "0 4px" }}>/</span>
            <span style={{ color: M.ink, fontWeight: 600 }}>발급신청</span>
          </div>
          <div style={{ fontSize: 26, fontWeight: 700, color: M.ink }}>발급신청</div>
          <div style={{ fontSize: 13, color: M.mute, marginTop: 4 }}>
            {description} · 총 {result.total}개
          </div>
        </div>
        {canAdd ? (
          <button
            type="button"
            onClick={() => {
              setSuccessMessage(null);
              setErrorMessage(null);
              setAddOpen(true);
            }}
            style={{
              flexShrink: 0,
              height: 38,
              padding: "0 18px",
              borderRadius: 8,
              border: "none",
              background: "#3182F6",
              color: "#fff",
              fontSize: 13.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            + 추가
          </button>
        ) : null}
      </div>

      {successMessage ? (
        <div style={{ marginBottom: 16, borderRadius: 8, background: M.weakBg, color: M.weakFg, padding: "10px 14px", fontSize: 13 }}>
          {successMessage}
        </div>
      ) : null}

      {errorMessage ? (
        <div style={{ marginBottom: 16, borderRadius: 8, background: "#fdecee", color: M.danger, padding: "10px 14px", fontSize: 13 }}>
          {errorMessage}
        </div>
      ) : null}

      {/* 분류 — 결제자 / 미결제자 두 칸 (2026-10-06). 미결제자에서 결제 체크하면 결제자로 넘어가
          결제자 칸 맨 위(1번)에 쌓입니다. 미결제자는 끌어올리기(신청일 갱신)로도 처리합니다. */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {[
          { value: "" as const, label: `결제자 ${paymentCounts.paid.toLocaleString()}` },
          { value: "unpaid" as const, label: `미결제자 ${paymentCounts.unpaid.toLocaleString()}` },
        ].map((tab) => {
          const active = (query.paymentFilter || "") === tab.value;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() =>
                router.push(
                  `/admin/certificates/applications${buildCertificateListQueryString(
                    { paymentFilter: tab.value, page: 1 },
                    query,
                  )}`,
                )
              }
              style={{
                padding: "9px 16px",
                borderRadius: 999,
                fontSize: 13.5,
                fontWeight: 600,
                cursor: "pointer",
                border: `1px solid ${active ? "#3182F6" : M.border}`,
                background: active ? "#EAF2FE" : "#fff",
                color: active ? "#3182F6" : M.body,
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <CertificateListToolbar
        query={query}
        certNames={certNames}
        onExportError={(message) => {
          setSuccessMessage(null);
          setErrorMessage(message);
        }}
      />

      <CertificateListTable
        result={result}
        paymentFilter={query.paymentFilter}
        onSaveMemo={(item, memo) =>
          handleQuickUpdate(item, { adminMemo: memo }, memo ? "메모를 저장했습니다." : "메모를 지웠습니다.")
        }
        onDetailClick={handleDetailClick}
        onDeleteClick={handleDeleteClick}
        onBumpClick={handleBump}
        onChangePaymentMethod={(item, method) =>
          handleQuickUpdate(
            item,
            { paymentMethod: method },
            `결제방법을 「${CERTIFICATE_EDITABLE_PAYMENT_METHODS.find((option) => option.value === method)?.label ?? method}」(으)로 바꿨습니다.`,
          )
        }
        onTogglePaid={(item, paid) =>
          handleQuickUpdate(
            item,
            { paymentStatus: paid ? "paid" : "unpaid" },
            paid ? "입금완료 처리했습니다." : "대기중으로 되돌렸습니다.",
          )
        }
        onToggleShipped={(item, shipped) =>
          handleQuickUpdate(
            item,
            { deliveryStatus: shipped ? "shipped" : "pending" },
            shipped ? "발송완료 처리했습니다." : "발송예정으로 되돌렸습니다.",
          )
        }
        onToggleNoPhoto={(item, noPhoto) =>
          handleQuickUpdate(
            item,
            { issueWithoutPhoto: noPhoto },
            noPhoto ? "사진 없이 발급으로 표시했습니다." : "사진 없이 발급 표시를 해제했습니다.",
          )
        }
      />

      <div style={{ marginTop: 20 }}>
        <AdminListPagination
          page={result.page}
          totalPages={result.totalPages}
          totalItems={result.total}
          pageSize={result.pageSize}
          query={{
            page: query.page,
            pageSize: query.pageSize,
            search: query.search,
            field: "all",
          }}
          buildPageHref={(page) => buildCertificatePageHref(page, query)}
          className="w-full"
        />
      </div>

      <CertificateDetailModal
        open={detailOpen}
        onOpenChange={setDetailOpen}
        applicationId={detailApplicationId}
        onUpdated={handleActionSuccess}
      />

      {canAdd ? (
        <CertificateAddModal
          open={addOpen}
          onOpenChange={setAddOpen}
          certNames={certNames}
          onCreated={(message, warning) => {
            handleActionSuccess(message);
            // 저장은 됐지만 담당자 오피스 알림을 못 보낸 경우 — 빨간 줄로 따로 (Opus 5.5 리뷰)
            if (warning) setErrorMessage(warning);
          }}
        />
      ) : null}

      <CertificateDeleteConfirmModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        target={deleteTarget}
        onDeleted={handleActionSuccess}
      />
    </div>
  );
}
