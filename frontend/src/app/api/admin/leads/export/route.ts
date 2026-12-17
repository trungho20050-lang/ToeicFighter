import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { dbListLeadCrm } from "@/server/db/repo";
import { buildAdminLeads, sanitizeCsvCell, type LeadScopeFilter } from "@/server/leads";
import { getAuthUserFromStore, getStoreAsync } from "@/server/store";

export const runtime = "nodejs";

const STATUS_LABEL_VI: Record<string, string> = {
  NEW: "Mới",
  CONTACTED: "Đã liên hệ",
  INTERESTED: "Quan tâm gói học",
  ENROLLED: "Đã chốt gói học",
  CLOSED: "Ngừng theo dõi",
};

const SCOPE_LABEL_VI: Record<LeadScopeFilter, string> = {
  has_phone: "Tất cả có SĐT",
  verified: "Đã xác thực OTP",
  all: "Tất cả học viên",
};

const CONSULT_BADGE_STYLES: Record<string, { bg: string; fg: string }> = {
  "Mới": { bg: "FFF1F5F9", fg: "FF334155" },
  "Đã liên hệ": { bg: "FFE0F2FE", fg: "FF075985" },
  "Quan tâm gói học": { bg: "FFFEF3C7", fg: "FF92400E" },
  "Đã chốt gói học": { bg: "FFDCFCE7", fg: "FF166534" },
  "Ngừng theo dõi": { bg: "FFFFE4E6", fg: "FF9F1239" },
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFCBD5E1" } },
  left: { style: "thin", color: { argb: "FFCBD5E1" } },
  bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
  right: { style: "thin", color: { argb: "FFCBD5E1" } },
};

function safeExcelText(raw: string | null | undefined): string {
  const s = (raw ?? "").trim();
  if (!s) return "";
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

function fitWidth(values: (string | number | null | undefined)[], header: string, min: number, max: number): number {
  let longest = header.length;
  for (const v of values) {
    const len = String(v ?? "").length;
    if (len > longest) longest = len;
  }
  return Math.min(max, Math.max(min, longest + 4));
}

export async function GET(req: Request) {
  const store = await getStoreAsync();
  const user = getAuthUserFromStore(req, store);
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ quản trị viên mới có quyền xuất dữ liệu." }, { status: 403 });
  }

  const url = new URL(req.url);
  const format = (url.searchParams.get("format") || "xlsx").toLowerCase();
  const scopeRaw = url.searchParams.get("scope") || "has_phone";
  const scope: LeadScopeFilter =
    scopeRaw === "verified" || scopeRaw === "all" ? scopeRaw : "has_phone";
  const status = url.searchParams.get("status") || "ALL";
  const q = url.searchParams.get("q") || "";

  const crmMap = await dbListLeadCrm();
  const data = buildAdminLeads(store, crmMap, { q, status, scope });
  const dateTag = new Date().toISOString().slice(0, 10);

  if (format === "csv") {
    const header = [
      "ID",
      "Họ tên",
      "SĐT (0xxx)",
      "Trạng thái SĐT",
      "Email",
      "Nguồn đăng nhập",
      "Điểm Test nhanh",
      "Band điểm",
      "Phần yếu nhất",
      "Mục tiêu điểm",
      "Số lượt làm bài",
      "Trạng thái tư vấn",
      "Ghi chú",
      "Link Zalo",
    ];
    const rows = data.items.map((item) => [
      item.userId,
      item.fullName,
      item.phoneLocal || "",
      item.phoneVerified ? "Đã xác thực OTP" : item.phoneNumber ? "Chờ xác thực OTP" : "Chưa có SĐT",
      item.email,
      item.authProvider,
      item.quickTestScore ?? "",
      item.quickTestBand ?? "",
      item.topWeakPart ?? "",
      item.targetScore ?? "",
      item.attemptsCount,
      STATUS_LABEL_VI[item.leadStatus] || item.leadStatus,
      item.notes,
      item.phoneLocal ? `https://zalo.me/${item.phoneLocal}` : "",
    ]);
    const csvBody = [header, ...rows].map((r) => r.map(sanitizeCsvCell).join(",")).join("\r\n");
    const csvWithBom = "\uFEFF" + csvBody;
    return new Response(csvWithBom, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="toeicpulse-leads-${dateTag}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // Build native multi-sheet XLSX workbook
  const wb = new ExcelJS.Workbook();
  wb.creator = "ToeicPulse";
  wb.created = new Date();
  wb.modified = new Date();

  const ws = wb.addWorksheet("Danh sách Leads", {
    views: [{ state: "frozen", ySplit: 8, showGridLines: false }],
    pageSetup: {
      orientation: "landscape",
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  // 1. Branded Banner (Rows 1-2)
  ws.mergeCells("A1:O2");
  const titleCell = ws.getCell("A1");
  titleCell.value = "TOEICPULSE — BÁO CÁO KHÁCH HÀNG TIỀM NĂNG (LEADS)";
  titleCell.font = { name: "Calibri", size: 16, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 22;
  ws.getRow(2).height = 22;

  // 2. Metadata Bar (Row 3)
  const vnTime = new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());
  const statusFilterText = status === "ALL" ? "Tất cả" : STATUS_LABEL_VI[status] || status;
  ws.mergeCells("A3:O3");
  const metaCell = ws.getCell("A3");
  metaCell.value = `Ngày xuất: ${vnTime} (GMT+7)   ·   Phạm vi: ${SCOPE_LABEL_VI[scope]}   ·   Trạng thái lọc: ${statusFilterText}${q.trim() ? `   ·   Từ khóa: "${safeExcelText(q)}"` : ""}   ·   Hiển thị: ${data.items.length} / ${data.summary.totalLeads} lead có SĐT`;
  metaCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF0F766E" } };
  metaCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FDFA" } };
  metaCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  metaCell.border = THIN_BORDER;
  ws.getRow(3).height = 24;
  ws.getRow(4).height = 10;

  // 3. KPI Cards (Rows 5-6)
  const kpis = [
    { rangeLabel: "A5:C5", rangeVal: "A6:C6", top: "A5", valCell: "A6", label: "LEAD CÓ SĐT", val: data.summary.totalLeads, bg: "FFCCFBF1", fg: "FF0F766E" },
    { rangeLabel: "D5:F5", rangeVal: "D6:F6", top: "D5", valCell: "D6", label: "ĐÃ XÁC THỰC OTP", val: data.summary.verifiedPhones, bg: "FFD1FAE5", fg: "FF047857" },
    { rangeLabel: "G5:J5", rangeVal: "G6:J6", top: "G5", valCell: "G6", label: "ĐÃ LÀM TEST NHANH", val: data.summary.completedQuickTest, bg: "FFFEF3C7", fg: "FFB45309" },
    { rangeLabel: "K5:O5", rangeVal: "K6:O6", top: "K5", valCell: "K6", label: "ĐÃ CHỐT GÓI HỌC", val: data.summary.enrolledCount, bg: "FFE0F2FE", fg: "FF0369A1" },
  ];

  ws.getRow(5).height = 18;
  ws.getRow(6).height = 26;
  ws.getRow(7).height = 10;

  for (const k of kpis) {
    ws.mergeCells(k.rangeLabel);
    ws.mergeCells(k.rangeVal);
    const lCell = ws.getCell(k.top);
    lCell.value = k.label;
    lCell.font = { name: "Calibri", size: 9, bold: true, color: { argb: k.fg } };
    lCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: k.bg } };
    lCell.alignment = { vertical: "middle", horizontal: "center" };

    const vCell = ws.getCell(k.valCell);
    vCell.value = k.val;
    vCell.font = { name: "Calibri", size: 15, bold: true, color: { argb: k.fg } };
    vCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: k.bg } };
    vCell.alignment = { vertical: "middle", horizontal: "center" };
    vCell.numFmt = "#,##0";
  }

  for (let col = 1; col <= 15; col++) {
    ws.getCell(5, col).border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
    ws.getCell(6, col).border = {
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  }

  // 4. Table Header (Row 8)
  const headers = [
    "STT",
    "Mã HV",
    "Họ và tên",
    "Số điện thoại",
    "Xác thực SĐT",
    "Email",
    "Nguồn",
    "Điểm Test nhanh",
    "Band điểm",
    "Phần yếu nhất",
    "Mục tiêu",
    "Lượt làm bài",
    "Trạng thái tư vấn",
    "Ghi chú tư vấn",
    "Liên hệ Zalo",
  ];

  const headerRow = ws.getRow(8);
  headerRow.height = 30;
  headers.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = h;
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF134E4A" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FF0F766E" } },
      left: { style: "thin", color: { argb: "FF0F766E" } },
      bottom: { style: "medium", color: { argb: "FF0F766E" } },
      right: { style: "thin", color: { argb: "FF0F766E" } },
    };
  });

  // 5. Data Rows (Row 9+)
  const startDataRow = 9;
  data.items.forEach((item, index) => {
    const rIdx = startDataRow + index;
    const row = ws.getRow(rIdx);
    const zebraBg = index % 2 === 1 ? "FFF8FAFC" : "FFFFFFFF";
    const phoneStatusText = item.phoneVerified
      ? "Đã xác thực OTP"
      : item.phoneNumber
        ? "Chờ xác thực OTP"
        : "Chưa có SĐT";
    const consultLabel = STATUS_LABEL_VI[item.leadStatus] || item.leadStatus;
    const noteLines = Math.max(1, Math.ceil((item.notes || "").length / 34));
    row.height = Math.max(24, Math.min(84, 14 + noteLines * 14));

    const vals: (string | number | null)[] = [
      index + 1,
      item.userId,
      safeExcelText(item.fullName),
      item.phoneLocal || "",
      phoneStatusText,
      safeExcelText(item.email),
      item.authProvider,
      item.quickTestScore ?? null,
      safeExcelText(item.quickTestBand) || "Chưa làm",
      safeExcelText(item.topWeakPart) || "—",
      item.targetScore ?? null,
      item.attemptsCount,
      consultLabel,
      safeExcelText(item.notes),
      item.phoneLocal ? "Nhắn Zalo ↗" : "",
    ];

    vals.forEach((val, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = val ?? "";
      cell.font = { name: "Calibri", size: 10, color: { argb: "FF1E293B" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebraBg } };
      cell.border = THIN_BORDER;
      cell.alignment = {
        vertical: "middle",
        horizontal:
          cIdx === 0 || cIdx === 1 || cIdx === 3 || cIdx === 4 || cIdx === 6 || cIdx === 7 || cIdx === 10 || cIdx === 11 || cIdx === 12 || cIdx === 14
            ? "center"
            : "left",
        wrapText: cIdx === 13 || cIdx === 9,
      };
    });

    // Preserve leading 0 on phone
    const phoneCell = row.getCell(4);
    phoneCell.numFmt = "@";
    if (item.phoneLocal) {
      phoneCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
    }

    // Badge color for Phone OTP Status (Col 5)
    const otpCell = row.getCell(5);
    if (item.phoneVerified) {
      otpCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
      otpCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF166534" } };
    } else if (item.phoneNumber) {
      otpCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
      otpCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF92400E" } };
    } else {
      otpCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
      otpCell.font = { name: "Calibri", size: 10, color: { argb: "FF64748B" } };
    }

    // Email hyperlink (Col 6)
    const emailCell = row.getCell(6);
    if (item.email) {
      emailCell.value = { text: safeExcelText(item.email), hyperlink: `mailto:${item.email.trim()}` };
      emailCell.font = { name: "Calibri", size: 10, underline: true, color: { argb: "FF0F766E" } };
    }

    // Numeric formats
    if (item.quickTestScore !== null) {
      row.getCell(8).numFmt = "#,##0";
      row.getCell(8).font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F766E" } };
    }
    if (item.targetScore !== null) row.getCell(11).numFmt = "#,##0";
    row.getCell(12).numFmt = "#,##0";

    // Badge color for Consultation Status (Col 13)
    const consultBadge = CONSULT_BADGE_STYLES[consultLabel];
    if (consultBadge) {
      const cCell = row.getCell(13);
      cCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: consultBadge.bg } };
      cCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: consultBadge.fg } };
    }

    // Zalo hyperlink (Col 15)
    const zaloCell = row.getCell(15);
    if (item.phoneLocal) {
      zaloCell.value = { text: "Nhắn Zalo ↗", hyperlink: `https://zalo.me/${item.phoneLocal}` };
      zaloCell.font = { name: "Calibri", size: 10, bold: true, underline: true, color: { argb: "FF0369A1" } };
    }
  });

  const lastDataRow = startDataRow + Math.max(0, data.items.length - 1);

  if (data.items.length > 0) {
    const totRowIdx = lastDataRow + 1;
    const totRow = ws.getRow(totRowIdx);
    totRow.height = 26;
    ws.mergeCells(`A${totRowIdx}:C${totRowIdx}`);

    for (let col = 1; col <= 15; col++) {
      const cell = totRow.getCell(col);
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFEFF" } };
      cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF134E4A" } };
      cell.border = {
        top: { style: "medium", color: { argb: "FF0D9488" } },
        bottom: { style: "medium", color: { argb: "FF0D9488" } },
        left: { style: "thin", color: { argb: "FFCBD5E1" } },
        right: { style: "thin", color: { argb: "FFCBD5E1" } },
      };
      cell.alignment = { vertical: "middle", horizontal: col === 1 ? "left" : "center" };
    }

    totRow.getCell(1).value = `TỔNG CỘNG (${data.items.length} học viên)`;
    totRow.getCell(4).value = { formula: `COUNTIF(D${startDataRow}:D${lastDataRow},"?*")&" SĐT"` };
    totRow.getCell(8).value = { formula: `IFERROR(ROUND(AVERAGE(H${startDataRow}:H${lastDataRow}),0),"-")` };
    totRow.getCell(11).value = { formula: `IFERROR(ROUND(AVERAGE(K${startDataRow}:K${lastDataRow}),0),"-")` };
    totRow.getCell(12).value = { formula: `SUM(L${startDataRow}:L${lastDataRow})` };
    totRow.getCell(12).numFmt = "#,##0";
  } else {
    ws.mergeCells("A9:O9");
    const emptyCell = ws.getCell("A9");
    emptyCell.value = "Không có khách hàng nào khớp bộ lọc hiện tại.";
    emptyCell.font = { name: "Calibri", size: 11, italic: true, color: { argb: "FF64748B" } };
    emptyCell.alignment = { vertical: "middle", horizontal: "center" };
    emptyCell.border = THIN_BORDER;
    ws.getRow(9).height = 36;
  }

  // Column Auto-Fit Widths
  ws.getColumn(1).width = 6;
  ws.getColumn(2).width = 10;
  ws.getColumn(3).width = fitWidth(data.items.map((x) => x.fullName), headers[2], 20, 30);
  ws.getColumn(4).width = 16;
  ws.getColumn(5).width = 19;
  ws.getColumn(6).width = fitWidth(data.items.map((x) => x.email), headers[5], 24, 36);
  ws.getColumn(7).width = 11;
  ws.getColumn(8).width = 16;
  ws.getColumn(9).width = fitWidth(data.items.map((x) => x.quickTestBand), headers[8], 14, 22);
  ws.getColumn(10).width = fitWidth(data.items.map((x) => x.topWeakPart), headers[9], 18, 30);
  ws.getColumn(11).width = 11;
  ws.getColumn(12).width = 13;
  ws.getColumn(13).width = 20;
  ws.getColumn(14).width = fitWidth(data.items.map((x) => x.notes), headers[13], 26, 42);
  ws.getColumn(15).width = 16;

  ws.autoFilter = { from: "A8", to: "O8" };

  // ==========================================================
  // Sheet 2: Tổng quan (Summary Analytics with Excel formulas)
  // ==========================================================
  const wsSum = wb.addWorksheet("Tổng quan", { views: [{ showGridLines: false }] });
  wsSum.mergeCells("A1:D2");
  const sumTitle = wsSum.getCell("A1");
  sumTitle.value = "TỔNG HỢP PHÂN BỔ LEADS TOEICPULSE";
  sumTitle.font = { name: "Calibri", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
  sumTitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
  sumTitle.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  wsSum.getRow(1).height = 20;
  wsSum.getRow(2).height = 20;

  const hasData = data.items.length > 0;
  const colRange = (colLetter: string) =>
    `'Danh sách Leads'!$${colLetter}$${startDataRow}:$${colLetter}$${lastDataRow}`;

  const renderSummaryTable = (
    startRow: number,
    tableTitle: string,
    colLetter: string,
    categories: string[],
  ): number => {
    wsSum.mergeCells(`A${startRow}:C${startRow}`);
    const secCell = wsSum.getCell(`A${startRow}`);
    secCell.value = tableTitle;
    secCell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0F766E" } };
    wsSum.getRow(startRow).height = 22;

    const hRowIdx = startRow + 1;
    const hRow = wsSum.getRow(hRowIdx);
    hRow.height = 24;
    ["Phân nhóm", "Số lượng", "Tỷ lệ"].forEach((lbl, idx) => {
      const c = hRow.getCell(idx + 1);
      c.value = lbl;
      c.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF134E4A" } };
      c.alignment = { vertical: "middle", horizontal: idx === 0 ? "left" : "center" };
      c.border = THIN_BORDER;
    });

    const firstRow = hRowIdx + 1;
    const endRow = firstRow + categories.length - 1;
    const totRow = endRow + 1;

    categories.forEach((cat, i) => {
      const r = wsSum.getRow(firstRow + i);
      r.height = 22;
      const bg = i % 2 === 1 ? "FFF8FAFC" : "FFFFFFFF";
      const c1 = r.getCell(1);
      const c2 = r.getCell(2);
      const c3 = r.getCell(3);

      c1.value = cat;
      c2.value = hasData ? { formula: `COUNTIF(${colRange(colLetter)},A${firstRow + i})` } : 0;
      c3.value = { formula: `IF($B$${totRow}=0,0,B${firstRow + i}/$B$${totRow})` };
      c2.numFmt = "#,##0";
      c3.numFmt = "0.0%";

      [c1, c2, c3].forEach((cell, cIdx) => {
        cell.font = { name: "Calibri", size: 10, color: { argb: "FF1E293B" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
        cell.border = THIN_BORDER;
        cell.alignment = { vertical: "middle", horizontal: cIdx === 0 ? "left" : "center" };
      });
    });

    const tr = wsSum.getRow(totRow);
    tr.height = 24;
    tr.getCell(1).value = "Tổng cộng";
    tr.getCell(2).value = { formula: `SUM(B${firstRow}:B${endRow})` };
    tr.getCell(3).value = { formula: `IF(B${totRow}=0,0,1)` };
    tr.getCell(2).numFmt = "#,##0";
    tr.getCell(3).numFmt = "0.0%";
    [1, 2, 3].forEach((idx) => {
      const c = tr.getCell(idx);
      c.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF134E4A" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FDFA" } };
      c.border = THIN_BORDER;
      c.alignment = { vertical: "middle", horizontal: idx === 1 ? "left" : "center" };
    });

    return totRow + 2;
  };

  let nextSectionRow = 4;
  nextSectionRow = renderSummaryTable(
    nextSectionRow,
    "1. Phân bổ theo Trạng thái tư vấn",
    "M",
    ["Mới", "Đã liên hệ", "Quan tâm gói học", "Đã chốt gói học", "Ngừng theo dõi"],
  );
  nextSectionRow = renderSummaryTable(
    nextSectionRow,
    "2. Phân bổ theo Xác thực Số điện thoại",
    "E",
    ["Đã xác thực OTP", "Chờ xác thực OTP", "Chưa có SĐT"],
  );
  renderSummaryTable(
    nextSectionRow,
    "3. Phân bổ theo Nguồn đăng nhập",
    "G",
    ["GOOGLE", "LOCAL"],
  );

  wsSum.getColumn(1).width = 28;
  wsSum.getColumn(2).width = 16;
  wsSum.getColumn(3).width = 16;
  wsSum.getColumn(4).width = 16;

  const buffer = await wb.xlsx.writeBuffer();
  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="toeicpulse-leads-${dateTag}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
