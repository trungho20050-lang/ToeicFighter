import type { AdminLead, AdminLeadsResponse, LeadStatus } from "@/types/toeic";
import type { LeadCrmRow } from "./db/repo";
import type { StoreState } from "./store";

export type LeadScopeFilter = "has_phone" | "verified" | "all";

export function detectActiveOtpChannel(): string {
  if (process.env.ESMS_API_KEY?.trim() && process.env.ESMS_SECRET_KEY?.trim()) return "esms";
  if (process.env.SPEEDSMS_ACCESS_TOKEN?.trim()) return "speedsms";
  if (
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
    process.env.TWILIO_AUTH_TOKEN?.trim() &&
    process.env.TWILIO_FROM?.trim()
  ) {
    return "twilio";
  }
  if (
    (process.env.GMAIL_USER?.trim() && process.env.GMAIL_APP_PASSWORD?.trim()) ||
    process.env.RESEND_API_KEY?.trim()
  ) {
    return "email-fallback";
  }
  return "none";
}

export function toVietnamLocalPhone(normalized: string | null | undefined): string | null {
  if (!normalized) return null;
  const trimmed = normalized.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("+84")) return "0" + trimmed.slice(3);
  if (trimmed.startsWith("84") && trimmed.length === 11) return "0" + trimmed.slice(2);
  return trimmed;
}

export function buildAdminLeads(
  store: StoreState,
  crmMap: Map<number, LeadCrmRow>,
  filters?: { q?: string; status?: string; scope?: LeadScopeFilter },
): AdminLeadsResponse {
  const latestOtpByUser = new Map<number, { phoneNumber: string; createdAt: number }>();
  for (const o of store.otps) {
    const prev = latestOtpByUser.get(o.userId);
    if (!prev || o.createdAt >= prev.createdAt) {
      latestOtpByUser.set(o.userId, { phoneNumber: o.phoneNumber, createdAt: o.createdAt });
    }
  }

  const allLeads: AdminLead[] = [];

  for (const u of store.users) {
    if (u.role === "ADMIN") continue;

    const fallbackPhone = latestOtpByUser.get(u.id)?.phoneNumber ?? null;
    const phoneNumber = u.phoneNumber || fallbackPhone;
    const phoneLocal = toVietnamLocalPhone(phoneNumber);

    const attempts = store.attempts.filter((a) => a.userId === u.id);
    const submittedPlacements = attempts
      .filter((a) => a.mode === "PLACEMENT" && a.status === "SUBMITTED" && a.placementResult)
      .sort((a, b) => (b.submittedAt || "").localeCompare(a.submittedAt || ""));
    const latestPlacement = submittedPlacements[0]?.placementResult ?? null;
    const topWeak = latestPlacement?.topWeaknesses?.[0];

    const submittedExams = attempts
      .filter(
        (a) =>
          a.mode !== "PLACEMENT" &&
          a.status === "SUBMITTED" &&
          (a.listenScore !== null || a.readScore !== null),
      )
      .sort((a, b) => (b.submittedAt || "").localeCompare(a.submittedAt || ""));
    const latestExam = submittedExams[0];
    const latestExamScore = latestExam
      ? (latestExam.listenScore ?? 0) + (latestExam.readScore ?? 0)
      : null;

    const crm = crmMap.get(u.id);
    allLeads.push({
      userId: u.id,
      fullName: u.fullName,
      email: u.email,
      authProvider: u.authProvider,
      phoneNumber,
      phoneLocal,
      phoneVerified: !!u.phoneVerified && !!u.phoneNumber,
      targetScore: u.targetScore ?? null,
      quickTestScore: latestPlacement?.estimatedTotal ?? null,
      quickTestBand: latestPlacement?.bandLabel ?? null,
      topWeakPart: topWeak ? `Part ${topWeak.part} — ${topWeak.label}` : null,
      latestExamScore,
      attemptsCount: attempts.length,
      leadStatus: (crm?.leadStatus ?? "NEW") as LeadStatus,
      notes: crm?.notes ?? "",
      updatedAt: crm?.updatedAt ?? null,
    });
  }

  const summary = {
    totalLeads: allLeads.filter((x) => !!x.phoneNumber).length,
    verifiedPhones: allLeads.filter((x) => x.phoneVerified).length,
    completedQuickTest: allLeads.filter((x) => x.quickTestScore !== null).length,
    enrolledCount: allLeads.filter((x) => x.leadStatus === "ENROLLED").length,
  };

  const scope: LeadScopeFilter = filters?.scope || "has_phone";
  const statusFilter = (filters?.status || "ALL").toUpperCase();
  const q = (filters?.q || "").trim().toLowerCase();

  const items = allLeads
    .filter((item) => {
      if (scope === "has_phone" && !item.phoneNumber) return false;
      if (scope === "verified" && !item.phoneVerified) return false;
      if (statusFilter !== "ALL" && item.leadStatus !== statusFilter) return false;
      if (q) {
        const hay = [item.fullName, item.email, item.phoneNumber || "", item.phoneLocal || "", item.notes]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (Number(b.phoneVerified) !== Number(a.phoneVerified)) {
        return Number(b.phoneVerified) - Number(a.phoneVerified);
      }
      if (Number(!!b.phoneNumber) !== Number(!!a.phoneNumber)) {
        return Number(!!b.phoneNumber) - Number(!!a.phoneNumber);
      }
      return b.userId - a.userId;
    });

  return {
    summary,
    otpChannel: detectActiveOtpChannel(),
    items,
  };
}

export function sanitizeCsvCell(val: unknown): string {
  const raw = val === null || val === undefined ? "" : String(val);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
