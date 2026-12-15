"use client";
import { useEffect, useRef, useState } from "react";
import {
  MessageSquareText, Send, X, RotateCcw, ShieldCheck, Loader2, ShieldAlert, Sparkles,
} from "lucide-react";
import { useChatStore } from "@/stores/chatStore";
import { useAuthStore } from "@/stores/authStore";
import { BrandMark } from "@/components/BrandLogo";
import { cn } from "@/lib/utils";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  inScope?: boolean;
  streaming?: boolean;
}

const STARTER_PROMPTS = [
  "Phân biệt by và until trong Part 5?",
  "Từ reimburse nghĩa là gì và cách dùng?",
  "Mẹo tránh bẫy đồng âm ở Part 1 & Part 2?",
  "Cách chia thời gian làm Part 5–6–7 kịp giờ?",
];

const WELCOME_MSG: ChatMessage = {
  id: "welcome",
  role: "assistant",
  inScope: true,
  content:
    "Chào bạn! Mình là **Trợ lý AI chuyên biệt TOEIC**.\nBạn có thể hỏi đáp án câu Part 1–7, mẹo né bẫy ngữ pháp hoặc tra 600 từ vựng TOEIC. *(Mình chỉ trả lời các nội dung liên quan đến TOEIC.)*",
};

function renderFormattedText(text: string) {
  return text.split("\n").map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g);
    return (
      <p key={i} className={i > 0 ? "mt-1.5" : undefined}>
        {parts.map((seg, j) => {
          if (seg.startsWith("**") && seg.endsWith("**") && seg.length > 4) {
            return <strong key={j} className="font-bold text-slate-900">{seg.slice(2, -2)}</strong>;
          }
          if (seg.startsWith("*") && seg.endsWith("*") && seg.length > 2) {
            return <em key={j} className="italic">{seg.slice(1, -1)}</em>;
          }
          if (seg.startsWith("`") && seg.endsWith("`") && seg.length > 2) {
            return (
              <code key={j} className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[11px] text-brand-800">
                {seg.slice(1, -1)}
              </code>
            );
          }
          return <span key={j}>{seg}</span>;
        })}
      </p>
    );
  });
}

export function ToeicChatWidget() {
  const { open, draft, context, pendingAutoSend, setOpen, setDraft, clearContext, consumePendingSend } = useChatStore();
  const token = useAuthStore((s) => s.accessToken);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MSG]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  useEffect(() => {
    const isStreaming = messages.some((m) => m.streaming);
    endRef.current?.scrollIntoView({ behavior: isStreaming ? "auto" : "smooth" });
  }, [messages, loading, open]);

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? draft).trim();
    if (!text || loading) return;

    setError("");
    const priorHistory = messages
      .filter((m) => m.id !== "welcome")
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setDraft("");
    setLoading(true);

    const assistantId = `a-${Date.now()}`;
    const patchAssistant = (updater: (m: ChatMessage) => ChatMessage) => {
      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === assistantId);
        if (idx === -1) {
          return [
            ...prev,
            updater({ id: assistantId, role: "assistant", content: "", inScope: true, streaming: true }),
          ];
        }
        const next = [...prev];
        next[idx] = updater(next[idx]);
        return next;
      });
    };

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "text/event-stream, application/json",
      };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers,
        body: JSON.stringify({
          message: text,
          history: priorHistory,
          context,
          stream: true,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (res.ok && contentType.includes("text/event-stream") && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const handleFrame = (rawFrame: string) => {
          const lines = rawFrame.split("\n");
          let evtName = "message";
          const dataLines: string[] = [];
          for (const line of lines) {
            if (line.startsWith("event:")) evtName = line.slice(6).trim();
            else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
          }
          if (!dataLines.length) return;
          try {
            const parsed = JSON.parse(dataLines.join("\n")) as {
              text?: string;
              inScope?: boolean;
            };
            if (evtName === "meta") {
              patchAssistant((m) => ({ ...m, inScope: parsed.inScope ?? true }));
            } else if (evtName === "delta" && typeof parsed.text === "string") {
              patchAssistant((m) => ({
                ...m,
                content: m.content + parsed.text,
                streaming: true,
              }));
            } else if (evtName === "done") {
              patchAssistant((m) => ({
                ...m,
                inScope: parsed.inScope ?? m.inScope ?? true,
                streaming: false,
              }));
            }
          } catch {
            // Ignore malformed SSE payload
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
          let sep = buffer.indexOf("\n\n");
          while (sep !== -1) {
            const frame = buffer.slice(0, sep).trim();
            buffer = buffer.slice(sep + 2);
            if (frame) handleFrame(frame);
            sep = buffer.indexOf("\n\n");
          }
        }
        if (buffer.trim()) handleFrame(buffer.trim());
        patchAssistant((m) => ({
          ...m,
          content: m.content || "Đã xử lý câu hỏi.",
          streaming: false,
        }));
      } else {
        const data = (await res.json().catch(() => ({}))) as {
          reply?: string;
          inScope?: boolean;
          error?: string;
        };
        if (!res.ok) {
          setError(data.error || "Không thể gửi tin nhắn lúc này.");
        } else {
          setMessages((prev) => [
            ...prev,
            {
              id: assistantId,
              role: "assistant",
              content: data.reply || "Đã xử lý câu hỏi.",
              inScope: data.inScope ?? true,
            },
          ]);
        }
      }
    } catch {
      setError("Mất kết nối tới máy chủ AI TOEIC. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && pendingAutoSend && draft.trim() && !loading) {
      consumePendingSend();
      void sendMessage(draft);
      setDraft("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pendingAutoSend]);

  const resetChat = () => {
    setMessages([WELCOME_MSG]);
    clearContext();
    setError("");
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 sm:bottom-6 sm:right-6">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Mở Trợ lý AI TOEIC"
          className="group flex cursor-pointer items-center gap-2.5 rounded-full bg-brand-600 px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          <MessageSquareText className="h-5 w-5" aria-hidden="true" />
          <span>Hỏi AI TOEIC</span>
        </button>
      ) : (
        <section
          role="dialog"
          aria-label="Trợ lý AI TOEIC ToeicPulse"
          className="flex h-[min(560px,calc(100vh-2rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 bg-brand-700 px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <BrandMark theme="dark" size="sm" />
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold">Trợ lý AI TOEIC</div>
                <div className="flex items-center gap-1 truncate text-[11px] text-brand-100">
                  <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Chỉ giải đáp phạm vi TOEIC</span>
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={resetChat}
                aria-label="Bắt đầu hội thoại mới"
                title="Làm mới đoạn chat"
                className="cursor-pointer rounded-lg p-1.5 text-brand-100 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng Trợ lý AI TOEIC"
                className="cursor-pointer rounded-lg p-1.5 text-brand-100 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Attached Question / Word Context */}
          {context && (
            <div className="flex items-center justify-between gap-2 border-b border-brand-100 bg-brand-50 px-3.5 py-2 text-xs text-brand-900">
              <span className="truncate font-semibold">
                {context.word
                  ? `Đang hỏi từ: ${context.word}`
                  : `Đang hỏi câu Part ${context.partNumber ?? "TOEIC"}`}
              </span>
              <button
                type="button"
                onClick={clearContext}
                className="cursor-pointer font-semibold text-brand-700 hover:underline"
              >
                Gỡ ngữ cảnh
              </button>
            </div>
          )}

          {/* Message Feed */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--color-canvas)] p-3.5 text-xs leading-relaxed">
            {messages.map((m) => (
              <div key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-2xs",
                    m.role === "user"
                      ? "rounded-br-sm bg-brand-600 text-white"
                      : m.inScope === false
                        ? "rounded-bl-sm border border-amber-300 bg-amber-50 text-amber-950"
                        : "rounded-bl-sm border border-slate-200 bg-white text-slate-700",
                  )}
                >
                  {m.role === "assistant" && m.inScope === false && (
                    <div className="mb-1.5 flex items-center gap-1 font-bold text-amber-800">
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> Ngoài phạm vi TOEIC
                    </div>
                  )}
                  <div className={m.role === "user" ? "whitespace-pre-wrap" : undefined}>
                    {m.role === "user" ? m.content : renderFormattedText(m.content)}
                    {m.streaming && (
                      <span
                        aria-hidden="true"
                        className="ml-0.5 inline-block h-3 w-1.5 animate-pulse rounded-xs bg-brand-500 align-middle"
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}

            {messages.length === 1 && !loading && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                  <Sparkles className="h-3 w-3 text-accent-600" aria-hidden="true" /> Gợi ý câu hỏi nhanh:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STARTER_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => void sendMessage(p)}
                      className="cursor-pointer rounded-xl border border-brand-200 bg-white px-2.5 py-1.5 text-left text-[11px] font-semibold text-brand-700 transition hover:bg-brand-50"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loading && !messages.some((m) => m.streaming && m.content.length > 0) && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-600" aria-hidden="true" />
                  Đang phân tích TOEIC…
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {error && (
            <div role="alert" className="border-t border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-end gap-2 border-t border-slate-200 bg-white p-3"
          >
            <textarea
              ref={inputRef}
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder="Hỏi đáp án TOEIC, từ vựng, bẫy Part 1–7..."
              aria-label="Nhập câu hỏi TOEIC"
              className="input min-h-[44px] flex-1 resize-none py-2 text-xs"
            />
            <button
              type="submit"
              disabled={!draft.trim() || loading}
              aria-label="Gửi câu hỏi"
              className="btn-primary h-10 shrink-0 px-3"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
