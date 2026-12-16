"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  MessageSquareText,
  Send,
  X,
  RotateCcw,
  Loader2,
  Sparkles,
  Lock,
  LogIn,
  Minus,
  Maximize2,
  ChevronRight,
  ChevronLeft,
  Crown,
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
    "Chào bạn! Mình là **Trợ lý AI học Tiếng Anh** của ToeicPulse.\nBạn có thể hỏi bất kỳ điều gì về từ vựng, từ đồng nghĩa, dịch câu, ngữ pháp hoặc luyện thi TOEIC Part 1–7 nhé!",
};

function renderFormattedText(text: string) {
  return text.split("\n").map((rawLine, i) => {
    const line = rawLine.replace(/^(\s*)[-*]\s+/, "$1• ");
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
  const { open, minimized, draft, context, pendingAutoSend, setOpen, setMinimized, setDraft, clearContext, consumePendingSend } =
    useChatStore();
  const token = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const hydrated = useAuthStore((s) => s.hydrated);
  const isLoggedIn = Boolean(token && user);
  const [authRequired, setAuthRequired] = useState(false);
  const [proRequiredMsg, setProRequiredMsg] = useState("");
  const [compactFab, setCompactFab] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MSG]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try {
      if (window.localStorage.getItem("toeicpulse-chat-fab-compact") === "1") {
        setCompactFab(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const toggleCompactFab = (next: boolean) => {
    setCompactFab(next);
    try {
      window.localStorage.setItem("toeicpulse-chat-fab-compact", next ? "1" : "0");
    } catch {
      // Ignore storage access errors
    }
  };

  useEffect(() => {
    if (isLoggedIn) setAuthRequired(false);
  }, [isLoggedIn]);

  useEffect(() => {
    if (open && !minimized) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open, minimized]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open && !minimized) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, minimized, setOpen]);

  useEffect(() => {
    if (!open || minimized) return;
    const isStreaming = messages.some((m) => m.streaming);
    endRef.current?.scrollIntoView({ behavior: isStreaming ? "auto" : "smooth" });
  }, [messages, loading, open, minimized]);

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? draft).trim();
    if (!text || loading) return;

    setError("");
    setProRequiredMsg("");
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
          requiresAuth?: boolean;
          code?: string;
        };
        if (res.status === 401 || data.requiresAuth) {
          setAuthRequired(true);
          setError("");
        } else if (res.status === 403 && data.code === "PRO_REQUIRED") {
          setProRequiredMsg(
            data.error || "Bạn đã hết lượt hỏi AI miễn phí hôm nay. Nâng cấp PRO để hỏi không giới hạn!",
          );
          setError("");
        } else if (!res.ok) {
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
    if (open && isLoggedIn && pendingAutoSend && draft.trim() && !loading) {
      consumePendingSend();
      void sendMessage(draft);
      setDraft("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isLoggedIn, pendingAutoSend]);

  const resetChat = () => {
    setMessages([WELCOME_MSG]);
    clearContext();
    setError("");
  };

  const userTurnsCount = messages.filter((m) => m.id !== "welcome").length;

  return (
    <div className="fixed bottom-4 right-4 z-40 sm:bottom-6 sm:right-6">
      {!open ? (
        compactFab ? (
          <div className="group flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => toggleCompactFab(false)}
              title="Mở rộng nhãn nút"
              aria-label="Hiện đầy đủ nút Hỏi AI TOEIC"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-500 opacity-85 shadow-sm transition hover:border-brand-300 hover:text-brand-700 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(true)}
              title="Mở Trợ lý AI TOEIC"
              aria-label="Mở Trợ lý AI TOEIC"
              className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-brand-600 text-white shadow-lg ring-2 ring-white/90 transition-all duration-200 hover:scale-105 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            >
              <MessageSquareText className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="inline-flex items-center rounded-full bg-brand-600 text-white shadow-lg ring-1 ring-brand-700/20 transition-all duration-200 hover:shadow-xl">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Mở Trợ lý AI TOEIC"
              className="flex cursor-pointer items-center gap-2 rounded-l-full py-3 pl-4 pr-3 text-sm font-bold transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            >
              <MessageSquareText className="h-5 w-5" aria-hidden="true" />
              <span>Hỏi AI TOEIC</span>
            </button>
            <span className="h-5 w-px bg-white/25" aria-hidden="true" />
            <button
              type="button"
              onClick={() => toggleCompactFab(true)}
              title="Thu gọn nút"
              aria-label="Thu gọn nút Trợ lý AI"
              className="flex cursor-pointer items-center justify-center rounded-r-full py-3 pl-2 pr-2.5 text-brand-100 transition hover:bg-brand-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )
      ) : minimized ? (
        <div
          role="region"
          aria-label="Thanh thu gọn Trợ lý AI TOEIC"
          className="animate-chat-pop flex w-[min(304px,calc(100vw-2rem))] items-center justify-between gap-2 rounded-2xl border border-brand-600/30 bg-brand-700 px-3.5 py-2.5 text-white shadow-xl"
        >
          <button
            type="button"
            onClick={() => setMinimized(false)}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <BrandMark theme="dark" size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-extrabold">Trợ lý AI TOEIC</div>
              <div className="flex items-center gap-1.5 truncate text-[11px] text-brand-100">
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-block h-2 w-2 shrink-0 rounded-full",
                    loading ? "animate-pulse bg-amber-300" : "bg-emerald-300",
                  )}
                />
                <span className="truncate">
                  {loading
                    ? "Đang trả lời…"
                    : userTurnsCount > 0
                      ? `${userTurnsCount} tin nhắn · Bấm để mở`
                      : "Đang thu gọn · Bấm để mở"}
                </span>
              </div>
            </div>
          </button>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setMinimized(false)}
              title="Mở rộng"
              aria-label="Mở rộng Trợ lý AI TOEIC"
              className="cursor-pointer rounded-lg p-1.5 text-brand-100 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              title="Đóng"
              aria-label="Đóng Trợ lý AI TOEIC"
              className="cursor-pointer rounded-lg p-1.5 text-brand-100 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <section
          role="dialog"
          aria-label="Trợ lý AI TOEIC ToeicPulse"
          className="animate-chat-pop flex h-[min(560px,calc(100vh-2rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 bg-brand-700 px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <BrandMark theme="dark" size="sm" />
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold">Trợ lý AI TOEIC</div>
                <div className="flex items-center gap-1 truncate text-[11px] text-brand-100">
                  <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>
                    {hydrated && (!isLoggedIn || authRequired)
                      ? "Đăng nhập để sử dụng Trợ lý AI"
                      : "Gia sư AI học Tiếng Anh & TOEIC"}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {isLoggedIn && !authRequired && (
                <button
                  type="button"
                  onClick={resetChat}
                  aria-label="Bắt đầu hội thoại mới"
                  title="Làm mới đoạn chat"
                  className="cursor-pointer rounded-lg p-1.5 text-brand-100 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setMinimized(true)}
                aria-label="Thu gọn Trợ lý AI TOEIC"
                title="Thu gọn"
                className="cursor-pointer rounded-lg p-1.5 text-brand-100 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng Trợ lý AI TOEIC"
                title="Đóng"
                className="cursor-pointer rounded-lg p-1.5 text-brand-100 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {hydrated && (!isLoggedIn || authRequired) ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-[var(--color-canvas)] p-6 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
                <Lock className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900">
                Đăng nhập để trò chuyện với Trợ lý AI
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Tài khoản khách (Guest) cần đăng nhập miễn phí để hỏi bài, tra từ vựng và bảo vệ tốc độ hệ thống cho học viên.
              </p>
              <ul className="mt-4 w-full space-y-1.5 rounded-xl border border-slate-200 bg-white p-3 text-left text-xs text-slate-700">
                <li>• Tra từ vựng, từ đồng nghĩa &amp; dịch câu Tiếng Anh</li>
                <li>• Chấm đáp án &amp; giải thích bẫy TOEIC Part 1–7</li>
                <li>• Đăng nhập nhanh bằng Google hoặc Email miễn phí</li>
              </ul>
              <div className="mt-5 flex w-full flex-col gap-2">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="btn-primary w-full justify-center"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Đăng nhập ngay
                </Link>
                <Link
                  href="/register"
                  onClick={() => setOpen(false)}
                  className="btn-outline w-full justify-center"
                >
                  Tạo tài khoản miễn phí
                </Link>
              </div>
            </div>
          ) : (
            <>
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
                        "max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-sm",
                        m.role === "user"
                          ? "rounded-br-sm bg-brand-600 text-white"
                          : "rounded-bl-sm border border-slate-200 bg-white text-slate-700",
                      )}
                    >
                      <div className={m.role === "user" ? "whitespace-pre-wrap" : undefined}>
                        {m.role === "user" ? m.content : renderFormattedText(m.content)}
                        {m.streaming && (
                          <span
                            aria-hidden="true"
                            className="ml-0.5 inline-block h-3 w-1.5 animate-pulse rounded-sm bg-brand-500 align-middle"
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
                      Đang phân tích…
                    </div>
                  </div>
                )}
                <div ref={endRef} />
              </div>

              {proRequiredMsg && (
                <div role="alert" className="border-t border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <div className="font-semibold">{proRequiredMsg}</div>
                  <Link
                    href="/pricing"
                    onClick={() => setOpen(false)}
                    className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-accent-500 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-accent-600"
                  >
                    <Crown className="h-3.5 w-3.5" aria-hidden="true" /> Nâng cấp PRO ngay
                  </Link>
                </div>
              )}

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
                  placeholder="Hỏi từ vựng, đồng nghĩa, dịch câu hoặc TOEIC Part 1–7..."
                  aria-label="Nhập câu hỏi học Tiếng Anh"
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
            </>
          )}
        </section>
      )}
    </div>
  );
}
