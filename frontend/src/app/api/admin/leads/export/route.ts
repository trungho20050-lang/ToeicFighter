import { NextResponse } from "next/server";
import { dbListLeadCrm } from "@/server/db/repo";
import { buildAdminLeads, sanitizeCsvCell, type LeadScopeFilter } from "@/server/leads";
import { getAuthUserFromStore, getStoreAsync } from "@/server/store";

export const runtime = "nodejs";

const STATUS_LABEL_VI: Record<string, string> = {
  NEW: "Mới",
  CONTACTED: "Đã liên hệ",
  INTERESTED: "Quan tâm gói học",
  ENROLLED: "Đã đăng ký học",
  CLOSED: "Ngừng theo dõi",
};

export async function GET(req: Request) {
  const store = await getStoreAsync();
  const user = getAuthUserFromStore(req, store);
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ quản trị viên mới có quyền xuất dữ liệu." }, { status: 403 });
  }

  const url = new URL(req.url);
  const scopeRaw = url.searchParams.get("scope") || "has_phone";
  const scope: LeadScopeFilter =
    scopeRaw === "verified" || scopeRaw === "all" ? scopeRaw : "has_phone";
  const status = url.searchParams.get("status") || "ALL";
  const q = url.searchParams.get("q") || "";

  const crmMap = await dbListLeadCrm();
  const data = buildAdminLeads(store, crmMap, { q, status, scope });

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
    item.phoneVerified ? "Đã xác thực OTP" : item.phoneNumber ? "Chờ OTP" : "Chưa có SĐT",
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
  const dateTag = new Date().toISOString().slice(0, 10);

  return new Response(csvWithBom, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="toeicpulse-leads-${dateTag}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
