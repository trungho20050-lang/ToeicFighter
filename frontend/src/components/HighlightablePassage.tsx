"use client";
import { useEffect, useRef, useState } from "react";
import { Eraser } from "lucide-react";
import { applyHighlight, clearHighlight, type HlColor } from "@/lib/highlight";
import { sanitizeHtml } from "@/lib/sanitize";

interface Props {
  html?: string | null;
  text?: React.ReactNode; // alternative to html
  initialHtml?: string;
  onChange?: (html: string) => void;
  className?: string;
}

const COLORS: { c: HlColor; cls: string; label: string }[] = [
  { c: "yellow", cls: "bg-yellow-300", label: "Vàng" },
  { c: "green", cls: "bg-green-300", label: "Xanh" },
  { c: "pink", cls: "bg-pink-300", label: "Hồng" },
];

/** Passage with working yellow/green/pink text highlighter. Persist via onChange/initialHtml. */
export function HighlightablePassage({ html, initialHtml, onChange, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState<{ x: number; y: number } | null>(null);
  const rangeRef = useRef<Range | null>(null);

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = sanitizeHtml(initialHtml ?? html ?? "");
    setBar(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html]);

  const onUp = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0 || !ref.current) { setBar(null); return; }
    const r = sel.getRangeAt(0);
    if (!ref.current.contains(r.commonAncestorContainer)) { setBar(null); return; }
    rangeRef.current = r.cloneRange();
    const rect = r.getBoundingClientRect();
    const host = ref.current.getBoundingClientRect();
    setBar({ x: rect.left - host.left + rect.width / 2, y: rect.top - host.top });
  };

  const done = () => {
    window.getSelection()?.removeAllRanges();
    setBar(null);
    if (ref.current) onChange?.(ref.current.innerHTML);
  };
  const apply = (c: HlColor) => { if (rangeRef.current) applyHighlight(rangeRef.current, c); done(); };
  const clear = () => { if (ref.current) clearHighlight(ref.current, rangeRef.current); done(); };
  const clearAll = () => { if (ref.current) clearHighlight(ref.current); done(); };

  return (
    <div className="relative">
      <div ref={ref} onMouseUp={onUp} onTouchEnd={onUp} className={`passage ${className ?? ""}`} />
      {bar && (
        <div className="absolute z-20 flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
          style={{ left: Math.max(60, bar.x), top: bar.y - 6 }} onMouseDown={(e) => e.preventDefault()}>
          {COLORS.map((c) => (
            <button key={c.c} title={c.label} onClick={() => apply(c.c)} className={`h-6 w-6 rounded-full border border-slate-300 ${c.cls}`} />
          ))}
          <button title="Xóa highlight vùng chọn" onClick={clear} className="rounded-full p-1 text-slate-600 hover:bg-slate-100"><Eraser className="h-4 w-4" /></button>
        </div>
      )}
      <div className="mt-2 flex justify-end">
        <button onClick={clearAll} className="text-xs text-slate-500 hover:text-slate-800">Xóa tất cả highlight</button>
      </div>
    </div>
  );
}
