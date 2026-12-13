"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, Mic } from "lucide-react";
import { mediaUrl } from "@/lib/api";
import { cn } from "@/lib/utils";

export interface VoiceLine { speaker?: string; text: string }

interface Props {
  src: string | null | undefined;
  transcript?: VoiceLine[] | null;
  accent?: string | null;
  lockSpeed?: boolean; // exam mode
  hotkey?: boolean; // Space shortcut
  onLine?: (i: number | null) => void;
  seekRef?: React.MutableRefObject<((ms: number) => void) | null>;
  className?: string;
}

const SPEEDS = [0.8, 1, 1.25];

export function AudioPlayer({ src, transcript, accent, lockSpeed, hotkey, onLine, seekRef, className }: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [failed, setFailed] = useState(!src);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(0);
  const voiceIdx = useRef(0);
  const voiceActive = useRef(false);
  const url = mediaUrl(src);
  const canVoice = typeof window !== "undefined" && "speechSynthesis" in window && !!transcript?.length;
  const effSpeed = lockSpeed ? 1 : speed;

  useEffect(() => { setFailed(!src); setPlaying(false); setPos(0); }, [src]);

  const stopVoice = useCallback(() => {
    voiceActive.current = false;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    onLine?.(null);
  }, [onLine]);

  const speakFrom = useCallback((i: number) => {
    if (!transcript || i >= transcript.length) { voiceActive.current = false; setPlaying(false); onLine?.(null); return; }
    voiceIdx.current = i;
    onLine?.(i);
    const u = new SpeechSynthesisUtterance(transcript[i].text);
    u.lang = "en-US";
    u.rate = effSpeed;
    // alternate voices for different speakers when available
    const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
    if (voices.length > 1 && transcript[i].speaker) {
      const speakers = Array.from(new Set(transcript.map((t) => t.speaker)));
      u.voice = voices[speakers.indexOf(transcript[i].speaker) % voices.length];
    }
    u.onend = () => { if (voiceActive.current) speakFrom(i + 1); };
    u.onerror = () => { if (voiceActive.current) speakFrom(i + 1); };
    window.speechSynthesis.speak(u);
  }, [transcript, effSpeed, onLine]);

  const toggle = useCallback(() => {
    if (failed) {
      if (!canVoice) return;
      if (playing) { stopVoice(); setPlaying(false); }
      else { window.speechSynthesis.cancel(); voiceActive.current = true; setPlaying(true); speakFrom(0); }
      return;
    }
    const a = audioRef.current; if (!a) return;
    if (a.paused) { a.playbackRate = effSpeed; a.play().catch(() => setFailed(true)); } else a.pause();
  }, [failed, canVoice, playing, stopVoice, speakFrom, effSpeed]);

  useEffect(() => { if (audioRef.current) audioRef.current.playbackRate = effSpeed; }, [effSpeed]);
  useEffect(() => () => { stopVoice(); }, [stopVoice]);

  useEffect(() => {
    if (!hotkey) return;
    const h = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [hotkey, toggle]);

  useEffect(() => {
    if (!seekRef) return;
    seekRef.current = (ms: number) => {
      const a = audioRef.current;
      if (failed || !a) {
        if (!canVoice || !transcript) return;
        const idx = transcript.findIndex((t) => (t as { startMs?: number }).startMs !== undefined && (t as { startMs?: number }).startMs! >= ms);
        window.speechSynthesis.cancel(); voiceActive.current = true; setPlaying(true); speakFrom(Math.max(0, idx));
        return;
      }
      a.currentTime = ms / 1000; a.playbackRate = effSpeed; void a.play().catch(() => setFailed(true));
    };
    return () => { seekRef.current = null; };
  }, [seekRef, failed, canVoice, transcript, speakFrom, effSpeed]);

  if (failed && !canVoice) {
    return <div className={cn("rounded-xl bg-amber-50 p-3 text-sm text-amber-800", className)}>Không phát được âm thanh. Trình duyệt này không hỗ trợ giọng đọc dự phòng.</div>;
  }

  return (
    <div className={cn("rounded-2xl border border-slate-200 bg-slate-50 p-3", className)}>
      {!failed && url && (
        <audio ref={audioRef} src={url} preload="metadata"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
          onError={() => { setFailed(true); setPlaying(false); }}
          onLoadedMetadata={(e) => setDur(e.currentTarget.duration)}
          onTimeUpdate={(e) => setPos(e.currentTarget.currentTime)} />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={toggle} aria-label={playing ? "Tạm dừng" : "Phát"}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-white shadow hover:bg-brand-700">
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 translate-x-px" />}
        </button>
        <div className="min-w-[120px] flex-1">
          {failed ? (
            <div className="flex items-center gap-1.5 text-sm text-teal-700"><Mic className="h-4 w-4" /> Giọng đọc dự phòng (Web Speech)</div>
          ) : (
            <input type="range" min={0} max={dur || 0} step={0.1} value={pos} className="w-full accent-brand-600"
              onChange={(e) => { if (audioRef.current) audioRef.current.currentTime = Number(e.target.value); }} />
          )}
        </div>
        {accent && <span className="badge bg-slate-200 text-slate-700"><Volume2 className="h-3 w-3" />{accent}</span>}
        <div className="flex items-center gap-1">
          {SPEEDS.map((s) => (
            <button key={s} disabled={lockSpeed} onClick={() => setSpeed(s)}
              className={cn("rounded-lg px-2 py-1 text-xs font-semibold",
                effSpeed === s ? "bg-brand-600 text-white" : "bg-white text-slate-600 border border-slate-200",
                lockSpeed && "cursor-not-allowed opacity-60")}>{s}x</button>
          ))}
        </div>
      </div>
      {lockSpeed && <p className="mt-1 text-xs text-slate-500">Chế độ thi: tốc độ cố định 1.0x{hotkey ? " · Nhấn Space để phát/dừng" : ""}</p>}
      {!lockSpeed && hotkey && <p className="mt-1 text-xs text-slate-500">Nhấn Space để phát/dừng</p>}
    </div>
  );
}
