"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Trash2, Upload, ShieldAlert, CheckCircle2, ImagePlus } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";
import { ErrorBox, PageHeader, Spinner } from "@/components/ui";
import type { AdminExam } from "@/types/toeic";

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

export default function AdminExamsPage() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [jsonText, setJsonText] = useState("");
  const [valErrors, setValErrors] = useState<string[]>([]);
  const [successMsg, setSuccessMsg] = useState("");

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

  if (user?.role !== "ADMIN") {
    return (
      <div className="card mx-auto max-w-lg text-center space-y-3 py-10">
        <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" />
        <h2 className="text-lg font-bold">Khu vực dành riêng cho Quản trị viên</h2>
        <p className="text-sm text-slate-500">Đăng nhập bằng tài khoản ADMIN (`admin@toeicpulse.vn`) để nạp hoặc quản lý bộ đề.</p>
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

  const downloadTemplate = () => {
    const blob = new Blob([JSON.stringify(SAMPLE_TEMPLATE, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "toeicpulse-exam-template.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin CMS — Quản lý kho đề"
        subtitle="Nạp bộ đề TOEIC chuẩn JSON và quản trị danh sách đề thi trên hệ thống."
        action={
          <button onClick={downloadTemplate} className="btn-secondary">
            <Download className="h-4 w-4" /> Tải JSON mẫu
          </button>
        }
      />

      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Nạp đề thi mới từ JSON</h2>
          <label className="btn-secondary cursor-pointer text-xs">
            <Upload className="h-3.5 w-3.5" /> Chọn tệp .json
            <input type="file" accept=".json,application/json" onChange={handleFile} className="hidden" />
          </label>
        </div>
        <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-3.5 text-xs leading-relaxed text-brand-950">
          <div className="mb-1 flex items-center gap-1.5 font-bold text-brand-800">
            <ImagePlus className="h-4 w-4" aria-hidden="true" /> Quy chuẩn hình ảnh thật cho Reading (Part 6–7)
          </div>
          <p>
            Phần Reading chỉ dùng <strong>ảnh thật</strong> (`.jpg`, `.png`, `.webp`) bạn tự thêm vào thư mục{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">frontend/public/media/images/reading/</code>{" "}
            — hệ thống không tự sinh ảnh SVG giả lập. Gắn qua trường{" "}
            <code className="rounded bg-white px-1 font-mono text-[11px]">imageFile</code> (1 ảnh) hoặc{" "}
            <code className="rounded bg-white px-1 font-mono text-[11px]">imageFiles: [...]</code> (đoạn văn nhiều ảnh).
          </p>
        </div>
        <textarea
          rows={8}
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          className="input font-mono text-xs"
          placeholder="Dán nội dung JSON bộ đề theo định dạng ToeicPulse tại đây..."
        />
        {successMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4" /> {successMsg}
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
        <button disabled={!jsonText.trim() || importMut.isPending} onClick={handleImport} className="btn-primary">
          <Upload className="h-4 w-4" /> {importMut.isPending ? "Đang nạp..." : "Import bộ đề"}
        </button>
      </div>

      <div className="card p-0 overflow-x-auto">
        <div className="border-b px-5 py-3 font-bold">Danh sách bộ đề hiện có</div>
        {q.isLoading ? <Spinner /> : q.isError ? <ErrorBox error={q.error} /> : (
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Mã đề</th>
                <th className="px-4 py-3">Tên đề thi</th>
                <th className="px-4 py-3">Loại</th>
                <th className="px-4 py-3">Số câu</th>
                <th className="px-4 py-3">Ngày tạo</th>
                <th className="px-4 py-3 text-right">Xóa</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {q.data?.map((e) => (
                <tr key={String(e.id)} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-brand-700">{e.code}</td>
                  <td className="px-4 py-3 font-medium">{e.title}</td>
                  <td className="px-4 py-3"><span className="badge bg-slate-100 text-slate-700">{e.type}</span></td>
                  <td className="px-4 py-3">{e.totalQuestions} câu</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{new Date(e.createdAt).toLocaleDateString("vi-VN")}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => delMut.mutate(e.id)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50" aria-label="Xóa đề">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
