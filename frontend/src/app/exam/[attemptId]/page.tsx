"use client";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useExamStore } from "@/stores/examStore";
import { SplitScreenExam } from "@/components/SplitScreenExam";
import { ErrorBox, Spinner } from "@/components/ui";
import type { AttemptPayload, ReviewPayload } from "@/types/toeic";
import { errMsg } from "@/lib/utils";

const cacheKey = (id: string) => `toeicpulse-attempt-${id}`;

export default function ExamRoom() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const router = useRouter();
  const [attempt, setAttempt] = useState<AttemptPayload | null>(null);
  const [error, setError] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    (async () => {
      try {
        const r = await api.get<AttemptPayload | ReviewPayload>(`/attempts/${attemptId}`);
        if (r.status === "SUBMITTED") { router.replace(`/review/${attemptId}`); return; }
        try { localStorage.setItem(cacheKey(attemptId), JSON.stringify(r)); } catch { /* quota */ }
        useExamStore.getState().init(r);
        setAttempt(r);
      } catch (e) {
        const cached = localStorage.getItem(cacheKey(attemptId));
        if (cached) {
          const r = JSON.parse(cached) as AttemptPayload;
          useExamStore.getState().init(r);
          setAttempt(r);
        } else setError(errMsg(e));
      }
    })();
  }, [attemptId, router]);

  const onSubmit = useCallback(async (auto: boolean) => {
    const s = useExamStore.getState();
    setSubmitting(true);
    try {
      await api.post(`/attempts/${attemptId}/submit`, { answers: s.list() });
      s.clear();
      try { localStorage.removeItem(cacheKey(attemptId)); } catch { /* ignore */ }
      router.replace(`/review/${attemptId}`);
    } catch (e) {
      setSubmitting(false);
      alert(`${auto ? "Hết giờ nhưng " : ""}nộp bài thất bại: ${errMsg(e)}. Câu trả lời đã được lưu cục bộ, hãy thử lại khi có mạng.`);
    }
  }, [attemptId, router]);

  if (error) return <div className="mx-auto max-w-lg p-8"><ErrorBox error={error} /></div>;
  if (!attempt) return <Spinner label="Đang vào phòng thi…" />;
  return <SplitScreenExam attempt={attempt} onSubmit={onSubmit} submitting={submitting} />;
}
