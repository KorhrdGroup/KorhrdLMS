"use client";

import { Download } from "lucide-react";
import { useRouter } from "next/navigation";
import type { CSSProperties } from "react";
import { useTransition } from "react";

import { M } from "@/features/courses/lib/course-design";
import { exportCertificateApplicationsAction } from "@/features/certificates/actions/certificate.actions";
import { buildCertificateListQueryString } from "@/features/certificates/lib/certificate-list-query";
import type { CertificateListQuery } from "@/features/certificates/types/certificate.types";

const inputBox: CSSProperties = {
  height: 38,
  width: "100%",
  border: `1px solid ${M.border}`,
  borderRadius: 8,
  padding: "0 14px",
  fontSize: 13,
  color: M.text,
  outline: "none",
  background: "#fff",
};

const labelText: CSSProperties = {
  display: "block",
  fontSize: 13,
  fontWeight: 500,
  color: M.body,
  marginBottom: 6,
};

type CertificateListToolbarProps = {
  query: CertificateListQuery;
  /** 필터 드롭다운용 자격증명 목록 */
  certNames: string[];
  onExportError?: (message: string) => void;
};

export function CertificateListToolbar({ query, certNames, onExportError }: CertificateListToolbarProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isExporting, startExport] = useTransition();

  function navigate(next: Partial<CertificateListQuery>) {
    startTransition(() => {
      router.push(
        `/admin/certificates/applications${buildCertificateListQueryString(next, query)}`,
      );
    });
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const certName = String(formData.get("certName") ?? "").trim();
    const startDate = String(formData.get("startDate") ?? "").trim();
    const endDate = String(formData.get("endDate") ?? "").trim();
    const search = String(formData.get("search") ?? "").trim();
    const sourceValue = String(formData.get("source") ?? "");
    const source = sourceValue === "credit" || sourceValue === "postpaid" ? sourceValue : "";

    navigate({
      page: 1,
      certName,
      quickPeriod: "",
      startDate,
      endDate,
      search,
      source,
    });
  }

  function handleExcelDownload() {
    startExport(async () => {
      try {
        const result = await exportCertificateApplicationsAction(query);

        if (!result.success) {
          onExportError?.(result.message);
          return;
        }

        /* 서버 액션이 base64 로 넘겨준 .xlsx 를 파일로 되살립니다 */
        const bytes = Uint8Array.from(atob(result.xlsxBase64), (c) => c.charCodeAt(0));
        const blob = new Blob([bytes], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = result.filename;
        link.click();
        URL.revokeObjectURL(url);
      } catch (error) {
        onExportError?.(
          error instanceof Error ? error.message : "Excel 다운로드에 실패했습니다.",
        );
      }
    });
  }

  return (
    <form
      onSubmit={handleSearchSubmit}
      style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", paddingBottom: 16 }}
    >
      <label>
        <span style={labelText}>자격증 종류</span>
        <select name="certName" defaultValue={query.certName} disabled={isPending} style={{ ...inputBox, cursor: "pointer" }}>
          <option value="">전체</option>
          {certNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </label>

      <label>
        <span style={labelText}>구분</span>
        <select name="source" defaultValue={query.source} disabled={isPending} style={{ ...inputBox, cursor: "pointer" }}>
          <option value="">전체</option>
          <option value="credit">학점연계</option>
          <option value="postpaid">후납</option>
        </select>
      </label>

      <label>
        <span style={labelText}>시작일</span>
        <input name="startDate" type="date" defaultValue={query.startDate} disabled={isPending} style={inputBox} />
      </label>

      <label>
        <span style={labelText}>종료일</span>
        <input name="endDate" type="date" defaultValue={query.endDate} disabled={isPending} style={inputBox} />
      </label>

      <label style={{ gridColumn: "1 / -1" }}>
        <span style={labelText}>이름/아이디/연락처 검색</span>
        <input name="search" defaultValue={query.search} placeholder="이름, 아이디, 연락처" disabled={isPending} style={inputBox} />
      </label>

      <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
        <button
          type="submit"
          disabled={isPending}
          style={{
            height: 38,
            padding: "0 18px",
            borderRadius: 8,
            background: M.ink,
            color: "#fff",
            fontSize: 13,
            fontWeight: 600,
            border: "none",
            cursor: isPending ? "wait" : "pointer",
            opacity: isPending ? 0.7 : 1,
          }}
        >
          검색
        </button>
        <button
          type="button"
          disabled={isPending || isExporting}
          onClick={handleExcelDownload}
          style={{
            height: 38,
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "0 16px",
            borderRadius: 8,
            background: "#fff",
            color: M.text,
            fontSize: 13,
            fontWeight: 600,
            border: `1px solid ${M.border}`,
            cursor: isPending || isExporting ? "wait" : "pointer",
            opacity: isPending || isExporting ? 0.7 : 1,
          }}
        >
          <Download style={{ width: 14, height: 14 }} />
          {isExporting ? "다운로드 중..." : "Excel 다운로드"}
        </button>
      </div>
    </form>
  );
}
