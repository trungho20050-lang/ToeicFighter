"use client";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check, CheckCircle2, Copy, Download, ExternalLink, FileSpreadsheet, Loader2, Mail, MessageCircle,
  Phone, PhoneCall, Search, ShieldAlert, Sparkles, Target, Users,
} from "lucide-react";
import { API_BASE, api } from "@/lib/api";
import { ErrorBox, PageHeader, Spinner } from "@/components/ui";
import { useAuthStore } from "@/stores/authStore";
import { cn, errMsg } from "@/lib/utils";
import type { AdminLead, AdminLeadsResponse, LeadStatus } from "@/types/toeic";

const STATUS_OPTIONS: { value: LeadStatus; label: string; cls: string }[] = [
  { value: "NEW", label: "Mới", cls: "bg-slate-100 text-slate-700" },
  { value: "CONTACTED", label: "Đã liên hệ", cls: "bg-sky-100 text-sky-800" },
  { value: "INTERESTED", label: "Quan tâm gói học", cls: "bg-amber-100 text-amber-800" },
  { value: "ENROLLED", label: "Đã chốt học", cls: "bg-emerald-100 text-emerald-800" },
  { value: "CLOSED", label: "Ngừng theo dõi", cls: "bg-rose-100 text-rose-700" },
];

const OTP_CHANNEL_LABELS: Record<string, string> = {
  esms: "Đang dùng cổng SMS thật: eSMS.vn",
  speedsms: "Đang dùng cổng SMS thật: SpeedSMS.vn",
  twilio: "Đang dùng cổng SMS thật: Twilio",
  "email-fallback": "Đang dùng Gmail OTP miễn phí (0đ) — tự động chuyển SMS ngay khi gắn key eSMS / SpeedSMS / Twilio",
  none: "Chưa cấu hình cổng gửi OTP",
};

function LeadNoteEditor({
  lead,
  saving,
  onSave,
}: {
  lead: AdminLead;
  saving: boolean;
  onSave: (userId: number, leadStatus: LeadStatus, notes: string) => void;
}) {
  const [note, setNote] = useState(lead.notes);
  useEffect(() => {
    setNote(lead.notes);
  }, [lead.notes]);
  const dirty = note !== lead.notes;

  return (
    <div className="space-y-1.5">
      <select
        aria-label={`Trạng thái tư vấn của ${lead.fullName}`}
        value={lead.leadStatus}
        disabled={saving}
        onChange={(e) => onSave(lead.userId, e.target.value as LeadStatus, note)}
        className="input h-8 py-1 text-xs font-semibold"
      >
        {STATUS_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ghi chú nhu cầu, lịch gọi…"
          aria-label={`Ghi chú cho ${lead.fullName}`}
          className="input h-8 flex-1 py-1 text-xs"
        />
        {dirty && (
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(lead.userId, lead.leadStatus, note)}
            className="btn-primary h-8 shrink-0 px-2.5 text-xs"
          >
            {saving ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : "Lưu"}
          </button>
        )}
      </div>
    </div>
  );
}

export default function AdminLeadsPage() {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const qc = useQueryClient();

  const [qText, setQText] = useState("");
  const [scope, setScope] = useState<"has_phone" | "verified" | "all">("has_phone");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [copiedPhone, setCopiedPhone] = useState("");
  const [exportBusy, setExportBusy] = useState<"xlsx" | "csv" | null>(null);
  const [exportErr, setExportErr] = useState("");

  const queryKey = ["admin-leads", scope, statusFilter, qText];
  const leadsQ = useQuery({
    queryKey,
    queryFn: () => {
      const sp = new URLSearchParams({ scope, status: statusFilter });
      if (qText.trim()) sp.set("q", qText.trim());
      return api.get<AdminLeadsResponse>(`/admin/leads?${sp.toString()}`);
    },
    enabled: user?.role === "ADMIN",
  });

  const updateMut = useMutation({
    mutationFn: (payload: { userId: number; leadStatus: LeadStatus; notes: string }) =>
      api.patch("/admin/leads", payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-leads"] });
    },
  });

  if (user?.role !== "ADMIN") {
    return (
      <div className="card mx-auto max-w-lg space-y-3 py-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" aria-hidden="true" />
        <h2 className="text-lg font-bold">Khu vực dành riêng cho Quản trị viên</h2>
        <p className="text-sm text-slate-500">
          Đăng nhập bằng tài khoản ADMIN để xem danh sách số điện thoại khách hàng, điểm Test nhanh và xuất file Excel.
        </p>
      </div>
    );
  }

  const copyPhone = async (phoneLocal: string) => {
    await navigator.clipboard.writeText(phoneLocal);
    setCopiedPhone(phoneLocal);
    setTimeout(() => setCopiedPhone(""), 1800);
  };

  const handleExport = async (format: "xlsx" | "csv") => {
    setExportBusy(format);
    setExportErr("");
    try {
      const sp = new URLSearchParams({ scope, status: statusFilter, format });
      if (qText.trim()) sp.set("q", qText.trim());
      const res = await fetch(`${API_BASE}/api/admin/leads/export?${sp.toString()}`, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });
      if (!res.ok) throw new Error(`Không thể xuất file (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `toeicpulse-leads-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setExportErr(errMsg(e));
    } finally {
      setExportBusy(null);
    }
  };

  const summary = leadsQ.data?.summary;
  const otpChannel = leadsQ.data?.otpChannel || "email-fallback";
  const items = leadsQ.data?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Khách hàng tiềm năng (Leads)"
        subtitle="Tổng hợp học viên đã để lại số điện thoại, xác thực OTP và điểm Test nhanh TOEIC để tư vấn lộ trình học thêm."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportBusy !== null}
              onClick={() => void handleExport("xlsx")}
              className="btn-primary shrink-0"
            >
              {exportBusy === "xlsx" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              )}
              Xuất Excel (.xlsx)
            </button>
            <button
              type="button"
              disabled={exportBusy !== null}
              onClick={() => void handleExport("csv")}
              className="btn-secondary shrink-0"
              title="Tải bản CSV thô"
            >
              {exportBusy === "csv" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              CSV
            </button>
          </div>
        }
      />

      {exportErr && <ErrorBox error={exportErr} />}
      {leadsQ.error && <ErrorBox error={errMsg(leadsQ.error)} />}
      {updateMut.error && <ErrorBox error={errMsg(updateMut.error)} />}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
            <span>Lead có SĐT</span>
            <Phone className="h-4 w-4 text-brand-600" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary?.totalLeads ?? 0}
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
            <span>Đã xác thực OTP</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-emerald-700 tabular-nums">
            {summary?.verifiedPhones ?? 0}
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
            <span>Đã làm Test nhanh</span>
            <Sparkles className="h-4 w-4 text-accent-600" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary?.completedQuickTest ?? 0}
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
            <span>Đã chốt gói học</span>
            <Users className="h-4 w-4 text-brand-700" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-brand-700 tabular-nums">
            {summary?.enrolledCount ?? 0}
          </div>
        </div>
      </div>

      {/* Active OTP Channel Info */}
      <div className="flex items-center gap-2.5 rounded-2xl border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs font-medium text-brand-900">
        {otpChannel === "email-fallback" ? (
          <Mail className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
        ) : (
          <Phone className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
        )}
        <span>{OTP_CHANNEL_LABELS[otpChannel] || otpChannel}</span>
      </div>

      {/* Filters */}
      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={qText}
            onChange={(e) => setQText(e.target.value)}
            placeholder="Tìm theo tên, SĐT (09...), email hoặc ghi chú…"
            aria-label="Tìm kiếm khách hàng"
            className="input pl-9 text-sm"
          />
        </div>
        <select
          aria-label="Lọc theo số điện thoại"
          value={scope}
          onChange={(e) => setScope(e.target.value as "has_phone" | "verified" | "all")}
          className="input sm:w-48 text-sm"
        >
          <option value="has_phone">Tất cả có SĐT</option>
          <option value="verified">Đã xác thực OTP</option>
          <option value="all">Toàn bộ học viên</option>
        </select>
        <select
          aria-label="Lọc theo trạng thái tư vấn"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input sm:w-48 text-sm"
        >
          <option value="ALL">Mọi trạng thái</option>
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      {/* Leads Table */}
      <div className="card overflow-hidden p-0">
        {leadsQ.isLoading ? (
          <div className="p-8"><Spinner /></div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Chưa có khách hàng nào khớp bộ lọc hiện tại. Khi học viên đăng nhập Google và nhập SĐT ở trang Test nhanh, thông tin sẽ tự động hiện ở đây.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Học viên</th>
                  <th className="px-4 py-3">Số điện thoại</th>
                  <th className="px-4 py-3">Trình độ &amp; Điểm yếu</th>
                  <th className="px-4 py-3 w-64">Tư vấn &amp; Ghi chú</th>
                  <th className="px-4 py-3 text-right">Liên hệ nhanh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const statusMeta = STATUS_OPTIONS.find((s) => s.value === item.leadStatus) || STATUS_OPTIONS[0];
                  return (
                    <tr key={item.userId} className="align-top transition hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">{item.fullName}</div>
                        <div className="text-xs text-slate-500">{item.email}</div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className="badge bg-slate-100 text-[10px] text-slate-600">{item.authProvider}</span>
                          <span className={cn("badge text-[10px]", statusMeta.cls)}>{statusMeta.label}</span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        {item.phoneLocal ? (
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-sm font-bold text-slate-900">{item.phoneLocal}</span>
                              <button
                                type="button"
                                onClick={() => void copyPhone(item.phoneLocal!)}
                                title="Sao chép SĐT"
                                aria-label={`Sao chép SĐT ${item.phoneLocal}`}
                                className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              >
                                {copiedPhone === item.phoneLocal ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                              </button>
                            </div>
                            {item.phoneVerified ? (
                              <span className="badge bg-emerald-100 text-[11px] text-emerald-800">
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Đã xác thực OTP
                              </span>
                            ) : (
                              <span className="badge bg-amber-100 text-[11px] text-amber-800">
                                Chờ xác thực OTP
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Chưa để lại SĐT</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-xs">
                        {item.quickTestScore !== null ? (
                          <div className="space-y-1">
                            <div className="font-bold text-brand-700">
                              Test nhanh: <span className="font-mono text-sm">{item.quickTestScore}/990</span>
                            </div>
                            {item.quickTestBand && <div className="text-slate-600">{item.quickTestBand}</div>}
                            {item.topWeakPart && (
                              <div className="text-rose-700 font-medium">Yếu nhất: {item.topWeakPart}</div>
                            )}
                          </div>
                        ) : (
                          <div className="text-slate-400">Chưa hoàn thành Test nhanh</div>
                        )}
                        <div className="mt-1.5 flex items-center gap-1 text-slate-500">
                          <Target className="h-3 w-3 shrink-0 text-brand-600" aria-hidden="true" />
                          Mục tiêu: <b className="font-mono text-slate-700">{item.targetScore ?? 650}</b> · {item.attemptsCount} lượt làm bài
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <LeadNoteEditor
                          lead={item}
                          saving={updateMut.isPending}
                          onSave={(userId, leadStatus, notes) =>
                            updateMut.mutate({ userId, leadStatus, notes })
                          }
                        />
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        {item.phoneLocal ? (
                          <div className="flex flex-col items-end gap-1.5">
                            <a
                              href={`https://zalo.me/${item.phoneLocal}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-primary h-8 px-3 text-xs"
                            >
                              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              Zalo
                              <ExternalLink className="h-3 w-3 opacity-80" aria-hidden="true" />
                            </a>
                            <a
                              href={`tel:${item.phoneLocal}`}
                              className="btn-secondary h-8 px-3 text-xs"
                            >
                              <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                              Gọi ngay
                            </a>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
