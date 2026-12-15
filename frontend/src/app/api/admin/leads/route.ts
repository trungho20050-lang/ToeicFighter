import { NextResponse } from "next/server";
import { dbListLeadCrm, dbUpsertLeadCrm, type LeadStatus } from "@/server/db/repo";
import { buildAdminLeads, type LeadScopeFilter } from "@/server/leads";
import { getAuthUserFromStore, getStoreAsync } from "@/server/store";

export const runtime = "nodejs";

const ALLOWED_STATUSES = new Set<LeadStatus>(["NEW", "CONTACTED", "INTERESTED", "ENROLLED", "CLOSED"]);

export async function GET(req: Request) {
  const store = await getStoreAsync();
  const user = getAuthUserFromStore(req, store);
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ quản trị viên mới có quyền truy cập." }, { status: 403 });
  }

  const url = new URL(req.url);
  const scopeRaw = url.searchParams.get("scope") || "has_phone";
  const scope: LeadScopeFilter =
    scopeRaw === "verified" || scopeRaw === "all" ? scopeRaw : "has_phone";
  const status = url.searchParams.get("status") || "ALL";
  const q = url.searchParams.get("q") || "";

  const crmMap = await dbListLeadCrm();
  return NextResponse.json(buildAdminLeads(store, crmMap, { q, status, scope }));
}

export async function PATCH(req: Request) {
  const store = await getStoreAsync();
  const user = getAuthUserFromStore(req, store);
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ quản trị viên mới có quyền cập nhật." }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    userId?: unknown;
    leadStatus?: unknown;
    notes?: unknown;
  };
  const userId = Number(body.userId);
  if (!Number.isFinite(userId) || userId <= 0) {
    return NextResponse.json({ error: "userId không hợp lệ." }, { status: 400 });
  }
  const targetUser = store.users.find((u) => u.id === userId && u.role !== "ADMIN");
  if (!targetUser) {
    return NextResponse.json({ error: "Không tìm thấy học viên." }, { status: 404 });
  }

  const leadStatus = String(body.leadStatus || "NEW").toUpperCase() as LeadStatus;
  if (!ALLOWED_STATUSES.has(leadStatus)) {
    return NextResponse.json({ error: "Trạng thái tư vấn không hợp lệ." }, { status: 422 });
  }
  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 500) : "";

  const updated = await dbUpsertLeadCrm(userId, leadStatus, notes);
  return NextResponse.json(updated);
}
