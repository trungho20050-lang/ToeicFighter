"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download, Trash2, Upload, ShieldAlert, CheckCircle2, ImagePlus, Database,
  HardDrive, Sparkles, Copy, Check, Loader2, Music, Crown,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";
import { ErrorBox, PageHeader, Spinner } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { AdminExam } from "@/types/toeic";

interface HealthStatus {
  status: string;
  database: "postgresql" | "memory";
  databaseConnected: boolean;
  storage: "cloudflare-r2" | "local";
  ai: "gemini" | "openai" | "rules";
  geminiModel?: string;
}

interface MediaAssetItem {
  objectKey: string;
  publicUrl: string;
  folder: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

const SAMPLE_TEMPLATE = {
  code: "TP-CUSTOM-01",
  title: "Đề tự tạo mẫu (Part 5)",
  type: "MINI",
  durationSec: 600,
  parts: [
    {
      partNumber: 5,
      instruction: "Chọn đáp án đúng nhất để hoàn thành câu.",
      groups: [
        {
          key: "p5-g1",
          passageHtml: null,
          imageFile: null,
          imageFiles: [],
          audioFile: null,
          accent: null,
          transcript: [],
          questions: [
            {
              orderNo: 1,
              content: "All department heads must submit their quarterly forecasts ______ Friday at 5:00 P.M.",
              options: ["until", "by", "during", "since"],
              correctOption: "B",
              skillTag: "PREPOSITION",
              trapTags: ["PREPOSITION"],
              targetBand: "650",
              difficultyLevel: 2,
              translationVi: "Tất cả trưởng phòng phải nộp dự báo hằng quý trước 5 giờ chiều thứ Sáu.",
              explanationBase: "Dùng 'by + mốc thời gian' để diễn tả hạn chót hoàn thành một hành động.",
            },
          ],
        },
      ],
    },
  ],
};

function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AdminExamsPage() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [jsonText, setJsonText] = useState("");
  const [valErrors, setValErrors] = useState<string[]>([]);
  const [successMsg, setSuccessMsg] = useState("");

  const [mediaFolder, setMediaFolder] = useState<"reading" | "audio">("reading");
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [mediaErr, setMediaErr] = useState("");
  const [mediaMsg, setMediaMsg] = useState("");
  const [copiedKey, setCopiedKey] = useState("");

  const healthQ = useQuery({
    queryKey: ["infra-health"],
    queryFn: () => api.get<HealthStatus>("/health"),
    enabled: user?.role === "ADMIN",
  });

  const mediaQ = useQuery({
    queryKey: ["admin-media"],
    queryFn: () => api.get<{ configured: boolean; items: MediaAssetItem[] }>("/admin/media"),
    enabled: user?.role === "ADMIN",
  });

  const q = useQuery({
    queryKey: ["admin-exams"],
    queryFn: () => api.get<AdminExam[]>("/admin/exams"),
    enabled: user?.role === "ADMIN",
  });

  const importMut = useMutation({
    mutationFn: (payload: unknown) => api.post<{ id: number; code: string; totalQuestions: number }>("/admin/exams/import", payload),
    onSuccess: (res) => {
      setValErrors([]);
      setSuccessMsg(`Đã nạp thành công đề ${res.code} (${res.totalQuestions} câu hỏi).`);
      setJsonText("");
      void qc.invalidateQueries({ queryKey: ["admin-exams"] });
      void qc.invalidateQueries({ queryKey: ["exams"] });
    },
    onError: (err) => {
      setSuccessMsg("");
      if (err instanceof ApiError && err.data && typeof err.data === "object" && "errors" in err.data) {
        setValErrors(((err.data as { errors?: string[] }).errors) ?? [err.message]);
      } else {
        setValErrors([err instanceof Error ? err.message : "Lỗi import JSON"]);
      }
    },
  });

  const delMut = useMutation({
    mutationFn: (id: string | number) => api.del<void>(`/admin/exams/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-exams"] });
      void qc.invalidateQueries({ queryKey: ["exams"] });
    },
  });

  const toggleProMut = useMutation({
    mutationFn: ({ id, isPro }: { id: string | number; isPro: boolean }) =>
      api.patch<{ id: number; isPro: boolean }>(`/admin/exams/${id}`, { isPro }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-exams"] });
      void qc.invalidateQueries({ queryKey: ["exams"] });
    },
  });

  const delMediaMut = useMutation({
    mutationFn: (key: string) => api.del<void>(`/admin/media?key=${encodeURIComponent(key)}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-media"] });
    },
  });

  if (user?.role !== "ADMIN") {
    return (
      <div className="card mx-auto max-w-lg text-center space-y-3 py-10">
        <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" aria-hidden="true" />
        <h2 className="text-lg font-bold">Khu vực dành riêng cho Quản trị viên</h2>
        <p className="text-sm text-slate-500">Đăng nhập bằng tài khoản ADMIN để nạp bộ đề, quản lý media R2 và kiểm tra hạ tầng.</p>
      </div>
    );
  }

  const handleImport = () => {
    setValErrors([]);
    setSuccessMsg("");
    try {
      const parsed = JSON.parse(jsonText);
      importMut.mutate(parsed);
    } catch {
      setValErrors(["JSON không hợp lệ. Vui lòng kiểm tra lại cú pháp dấu ngoặc/dấu phẩy."]);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setJsonText(await file.text());
  };

  const handleR2Upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setMediaErr("");
    setMediaMsg("");
    setUploadingMedia(true);
    try {
      const signed = await api.post<{
        objectKey: string;
        uploadUrl: string;
        publicUrl: string;
      }>("/admin/media/presign", {
        filename: file.name,
        contentType: file.type || (mediaFolder === "audio" ? "audio/mpeg" : "image/jpeg"),
        sizeBytes: file.size,
        folder: mediaFolder,
      });

      const putRes = await fetch(signed.uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": file.type || (mediaFolder === "audio" ? "audio/mpeg" : "image/jpeg"),
        },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error(`Upload R2 thất bại (HTTP ${putRes.status}). Hãy kiểm tra CORS của R2 bucket.`);
      }
      setMediaMsg(`Đã tải lên thành công: ${signed.objectKey}`);
      void qc.invalidateQueries({ queryKey: ["admin-media"] });
    } catch (err) {
      setMediaErr(err instanceof Error ? err.message : "Tải tệp lên Cloudflare R2 thất bại.");
    } finally {
      setUploadingMedia(false);
    }
  };

  const copyUrl = async (key: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1800);
    } catch { /* ignore */ }
  };

  const downloadTemplate = () => {
    const blob = new Blob([JSON.stringify(SAMPLE_TEMPLATE, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "toeicpulse-exam-template.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const h = healthQ.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin CMS — Kho đề & Hạ tầng Media"
        subtitle="Nạp bộ đề TOEIC, tải ảnh thật Reading / audio lên Cloudflare R2 và theo dõi kết nối PostgreSQL + Gemini."
        action={
          <button type="button" onClick={downloadTemplate} className="btn-secondary">
            <Download className="h-4 w-4" aria-hidden="true" /> Tải JSON mẫu
          </button>
        }
      />

      {/* Infrastructure Health Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card flex items-center gap-3 p-4">
          <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", h?.databaseConnected ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>
            <Database className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-500">Cơ sở dữ liệu</div>
            <div className="truncate text-sm font-bold text-slate-900">
              {!h ? "Đang kiểm tra…" : h.databaseConnected ? "PostgreSQL (Đã kết nối)" : h.database === "postgresql" ? "PostgreSQL (Lỗi kết nối)" : "Chế độ RAM (Chưa gắn DATABASE_URL)"}
            </div>
          </div>
        </div>

        <div className="card flex items-center gap-3 p-4">
          <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", h?.storage === "cloudflare-r2" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>
            <HardDrive className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-500">Lưu trữ Media</div>
            <div className="truncate text-sm font-bold text-slate-900">
              {!h ? "Đang kiểm tra…" : h.storage === "cloudflare-r2" ? "Cloudflare R2 (Sẵn sàng)" : "Local Static (Chưa gắn R2_*)"}
            </div>
          </div>
        </div>

        <div className="card flex items-center gap-3 p-4">
          <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", h?.ai === "gemini" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-700")}>
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-500">Động cơ AI</div>
            <div className="truncate text-sm font-bold text-slate-900">
              {!h ? "Đang kiểm tra…" : h.ai === "gemini" ? `Gemini (${h.geminiModel || "gemini-2.5-flash"})` : h.ai === "openai" ? "OpenAI" : "Rule-based (Chưa gắn GEMINI_API_KEY)"}
            </div>
          </div>
        </div>
      </div>

      {/* Cloudflare R2 Direct Media Uploader */}
      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Tải lên Ảnh thật &amp; Audio lên Cloudflare R2</h2>
            <p className="text-xs text-slate-500">
              Tệp đi thẳng từ trình duyệt lên R2 qua Presigned URL (không qua giới hạn 4.5MB của Vercel), dùng dán vào trường{" "}
              <code className="rounded bg-slate-100 px-1 font-mono">imageFile</code> /{" "}
              <code className="rounded bg-slate-100 px-1 font-mono">audioFile</code>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={mediaFolder}
              onChange={(e) => setMediaFolder(e.target.value as "reading" | "audio")}
              aria-label="Chọn thư mục R2"
              className="input w-auto py-2 text-xs font-semibold"
            >
              <option value="reading">Ảnh thật Reading (Part 6–7 · JPG/PNG/WebP)</option>
              <option value="audio">Audio Listening (Part 1–4 · MP3/WAV/M4A)</option>
            </select>

            <label
              className={cn(
                "btn-primary cursor-pointer py-2 text-xs",
                (uploadingMedia || mediaQ.data?.configured === false) && "pointer-events-none opacity-60",
              )}
            >
              {uploadingMedia ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
              {uploadingMedia ? "Đang tải lên R2…" : "Chọn tệp tải lên R2"}
              <input
                type="file"
                accept={mediaFolder === "audio" ? "audio/mpeg,audio/wav,audio/mp4,audio/ogg,.mp3,.wav,.m4a,.ogg" : "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"}
                onChange={handleR2Upload}
                className="hidden"
                disabled={uploadingMedia || mediaQ.data?.configured === false}
              />
            </label>
          </div>
        </div>

        {mediaQ.data?.configured === false && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <b>Chưa kích hoạt R2:</b> Thêm đủ 4 biến môi trường{" "}
            <code className="rounded bg-white px-1 font-mono">R2_ACCOUNT_ID</code>,{" "}
            <code className="rounded bg-white px-1 font-mono">R2_ACCESS_KEY_ID</code>,{" "}
            <code className="rounded bg-white px-1 font-mono">R2_SECRET_ACCESS_KEY</code>,{" "}
            <code className="rounded bg-white px-1 font-mono">R2_BUCKET_NAME</code> trên Vercel để mở khóa upload trực tiếp.
          </div>
        )}

        {mediaMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" /> {mediaMsg}
          </div>
        )}
        {mediaErr && <ErrorBox error={mediaErr} />}

        {mediaQ.data && mediaQ.data.items.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Loại</th>
                  <th className="px-3 py-2.5">Object Key</th>
                  <th className="px-3 py-2.5">Dung lượng</th>
                  <th className="px-3 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {mediaQ.data.items.map((item) => (
                  <tr key={item.objectKey} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                        {item.folder === "audio" ? <Music className="h-3 w-3 text-brand-600" aria-hidden="true" /> : <ImagePlus className="h-3 w-3 text-accent-600" aria-hidden="true" />}
                        {item.folder}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700">{item.objectKey}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-500">{fmtBytes(item.sizeBytes)}</td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void copyUrl(item.objectKey, item.publicUrl)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {copiedKey === item.objectKey ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                          {copiedKey === item.objectKey ? "Đã chép" : "Sao chép URL"}
                        </button>
                        <button
                          type="button"
                          onClick={() => delMediaMut.mutate(item.objectKey)}
                          aria-label="Xóa tệp R2"
                          className="cursor-pointer rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* JSON Exam Importer */}
      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Nạp đề thi mới từ JSON</h2>
          <label className="btn-secondary cursor-pointer text-xs">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" /> Chọn tệp .json
            <input type="file" accept=".json,application/json" onChange={handleFile} className="hidden" />
          </label>
        </div>
        <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-3.5 text-xs leading-relaxed text-brand-950">
          <div className="mb-1 flex items-center gap-1.5 font-bold text-brand-800">
            <ImagePlus className="h-4 w-4" aria-hidden="true" /> Quy chuẩn hình ảnh thật cho Reading (Part 6–7)
          </div>
          <p>
            Phần Reading chỉ dùng <strong>ảnh thật</strong> (`.jpg`, `.png`, `.webp`) từ R2 (dán URL vào{" "}
            <code className="rounded bg-white px-1 font-mono text-[11px]">imageFile</code> /{" "}
            <code className="rounded bg-white px-1 font-mono text-[11px]">imageFiles</code>) hoặc từ{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">frontend/public/media/images/reading/</code>{" "}
            — hệ thống tự chặn mọi ảnh SVG tự sinh ở Part 5–7.
          </p>
        </div>
        <textarea
          rows={8}
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          className="input font-mono text-xs"
          placeholder="Dán nội dung JSON bộ đề theo định dạng ToeicPulse tại đây…"
        />
        {successMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {successMsg}
          </div>
        )}
        {valErrors.length > 0 && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            <div className="font-semibold mb-1">Lỗi kiểm tra dữ liệu:</div>
            <ul className="list-disc pl-5 space-y-0.5">
              {valErrors.map((er, i) => <li key={i}>{er}</li>)}
            </ul>
          </div>
        )}
        <button type="button" disabled={!jsonText.trim() || importMut.isPending} onClick={handleImport} className="btn-primary">
          <Upload className="h-4 w-4" aria-hidden="true" /> {importMut.isPending ? "Đang nạp…" : "Import bộ đề"}
        </button>
      </div>

      {/* Existing Exams Table */}
      <div className="card p-0 overflow-x-auto">
        <div className="border-b px-5 py-3 font-bold">Danh sách bộ đề hiện có</div>
        {q.isLoading ? <Spinner /> : q.isError ? <ErrorBox error={q.error} /> : (
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Mã đề</th>
                <th className="px-4 py-3">Tên đề thi</th>
                <th className="px-4 py-3">Loại</th>
                <th className="px-4 py-3">Quyền truy cập</th>
                <th className="px-4 py-3">Số câu</th>
                <th className="px-4 py-3">Ngày tạo</th>
                <th className="px-4 py-3 text-right">Xóa</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {q.data?.map((e) => {
                const examIsPro = typeof e.isPro === "boolean" ? e.isPro : e.type === "FULL";
                return (
                  <tr key={String(e.id)} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-brand-700">{e.code}</td>
                    <td className="px-4 py-3 font-medium">{e.title}</td>
                    <td className="px-4 py-3"><span className="badge bg-slate-100 text-slate-700">{e.type}</span></td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={toggleProMut.isPending}
                        onClick={() => toggleProMut.mutate({ id: e.id, isPro: !examIsPro })}
                        title="Bấm để chuyển đổi FREE / PRO cho đề thi này"
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition",
                          examIsPro
                            ? "bg-accent-100 text-accent-800 hover:bg-accent-200"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200",
                        )}
                      >
                        {examIsPro && <Crown className="h-3 w-3" aria-hidden="true" />}
                        {examIsPro ? "PRO" : "FREE"}
                      </button>
                    </td>
                    <td className="px-4 py-3">{e.totalQuestions} câu</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{new Date(e.createdAt).toLocaleDateString("vi-VN")}</td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => delMut.mutate(e.id)} className="cursor-pointer rounded-lg p-1.5 text-rose-600 hover:bg-rose-50" aria-label="Xóa đề">
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
