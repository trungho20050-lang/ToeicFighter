"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Trophy,
  ArrowLeft,
  ArrowRight,
  ArrowDown,
  RotateCw,
  ChevronsDown,
  Swords,
  Volume2,
  VolumeX,
  Flame,
  Archive,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { BotDifficulty, GameMode } from "./types";
import {
  BOARD_COLS,
  BOARD_ROWS,
  PIECE_COLORS,
  SHAPES,
  addGarbageLines,
  computeGhostY,
  createInitialTetrisState,
  findBestBotPlacement,
  hardDrop,
  holdActivePiece,
  movePiece,
  rotatePiece,
  stepGravity,
  type ActivePiece,
  type CellValue,
  type ClearBurstEvent,
  type PieceSetMode,
  type TetrisState,
  type TetrominoType,
} from "./tetrisEngine";

let sharedAudioCtx: AudioContext | null = null;

function playTetrisSfx(kind: "rotate" | "drop" | "hold" | "clear" | "tetris", enabled: boolean) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === "suspended") void sharedAudioCtx.resume();

    const ctx = sharedAudioCtx;
    const now = ctx.currentTime;

    const tone = (
      freqStart: number,
      freqEnd: number,
      duration: number,
      type: OscillatorType,
      gainPeak: number,
      delay = 0,
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + delay + duration);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(gainPeak, now + delay + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.02);
    };

    if (kind === "rotate") tone(420, 560, 0.055, "sine", 0.04);
    else if (kind === "hold") tone(330, 440, 0.07, "triangle", 0.05);
    else if (kind === "drop") tone(135, 52, 0.09, "triangle", 0.1);
    else if (kind === "clear") {
      tone(523.25, 659.25, 0.12, "triangle", 0.09, 0);
      tone(659.25, 783.99, 0.16, "triangle", 0.09, 0.06);
    } else if (kind === "tetris") {
      tone(523.25, 523.25, 0.1, "sawtooth", 0.07, 0);
      tone(659.25, 659.25, 0.1, "sawtooth", 0.07, 0.06);
      tone(783.99, 783.99, 0.12, "sawtooth", 0.08, 0.12);
      tone(1046.5, 1174.6, 0.24, "triangle", 0.11, 0.18);
    }
  } catch {
    // Ignore Web Audio errors when blocked or unsupported
  }
}

const MiniPieceBox = memo(function MiniPieceBox({
  type,
  label,
  dimmed,
}: {
  type: TetrominoType | null;
  label?: string;
  dimmed?: boolean;
}) {
  const mat = type ? SHAPES[type] : null;
  const color = type ? PIECE_COLORS[type] : "transparent";

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-900 p-1.5 transition-opacity",
        dimmed && "opacity-50",
      )}
    >
      {label && <span className="mb-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</span>}
      <div className="flex h-10 w-12 items-center justify-center">
        {mat ? (
          <div
            className="grid gap-[1px]"
            style={{ gridTemplateColumns: `repeat(${mat[0].length}, minmax(0, 1fr))` }}
          >
            {mat.flatMap((row, r) =>
              row.map((val, c) => (
                <div
                  key={`${r}-${c}`}
                  className={cn(
                    "rounded-[1px]",
                    mat.length >= 5 ? "h-1.5 w-1.5" : "h-2 w-2",
                  )}
                  style={{ backgroundColor: val ? color : "transparent" }}
                />
              )),
            )}
          </div>
        ) : (
          <span className="text-[10px] text-slate-600">—</span>
        )}
      </div>
    </div>
  );
});

interface ShardSpec {
  id: string;
  leftPct: number;
  topPct: number;
  color: string;
  px: string;
  py: string;
  rot: string;
  sizeClass: string;
}

function buildBurstShards(burst: ClearBurstEvent): ShardSpec[] {
  const shards: ShardSpec[] = [];
  const step = burst.rows.length >= 3 ? 2 : 1;
  const accentColors = ["#fde047", "#f472b6", "#38bdf8", "#a855f7"];

  burst.rows.forEach((rowIdx, rPos) => {
    const colors = burst.rowColors[rPos] ?? [];
    for (let c = 0; c < BOARD_COLS; c += step) {
      const seed = rowIdx * 31 + c * 17 + burst.id * 13;
      const dxBase = (c - 4.5) * 14 + ((seed % 29) - 14);
      const dyBase = -18 - ((seed * 7) % 68) + (rPos - burst.rows.length / 2) * 12;
      const rot = `${((seed * 23) % 360) - 180}deg`;
      const baseColor =
        burst.count >= 3 && (seed % 3 === 0)
          ? accentColors[seed % accentColors.length]
          : colors[c] || "#fde047";

      shards.push({
        id: `${burst.id}-${rowIdx}-${c}-a`,
        leftPct: (c + 0.5) * 10,
        topPct: (rowIdx + 0.5) * 5,
        color: baseColor,
        px: `${Math.round(dxBase)}px`,
        py: `${Math.round(dyBase)}px`,
        rot,
        sizeClass: burst.count >= 3 ? "h-2.5 w-2.5" : "h-2 w-2",
      });
    }
  });

  return shards;
}

const TetrisBoardView = memo(function TetrisBoardView({
  title,
  badge,
  state,
  attackFlash,
  thudSeq,
  accent,
  showHold,
}: {
  title: string;
  badge: string;
  state: TetrisState;
  attackFlash: number;
  thudSeq: number;
  accent: "brand" | "accent";
  showHold: boolean;
}) {
  const [activeFx, setActiveFx] = useState<ClearBurstEvent | null>(null);
  const [shakeTier, setShakeTier] = useState<"none" | "light" | "med" | "mega">("none");
  const [thudOn, setThudOn] = useState(false);

  const lastSeenFxId = useRef<number>(0);
  const lastSeenThud = useRef<number>(0);

  useEffect(() => {
    const burst = state.lastClear;
    if (!burst || burst.id === lastSeenFxId.current) return;
    lastSeenFxId.current = burst.id;

    setActiveFx(burst);
    const tier =
      burst.count >= 4 || burst.combo >= 4
        ? "mega"
        : burst.count >= 2 || burst.combo >= 2
          ? "med"
          : "light";
    setShakeTier("none");
    const raf = requestAnimationFrame(() => setShakeTier(tier));
    const shakeEnd = setTimeout(() => setShakeTier("none"), 430);
    const fxEnd = setTimeout(() => setActiveFx(null), 820);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(shakeEnd);
      clearTimeout(fxEnd);
    };
  }, [state.lastClear]);

  useEffect(() => {
    if (thudSeq <= 0 || thudSeq === lastSeenThud.current) return;
    lastSeenThud.current = thudSeq;
    setThudOn(false);
    const raf = requestAnimationFrame(() => setThudOn(true));
    const timer = setTimeout(() => setThudOn(false), 145);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [thudSeq]);

  const shards = useMemo(() => (activeFx ? buildBurstShards(activeFx) : []), [activeFx]);

  const projectedGrid = useMemo(() => {
    const ghostY = computeGhostY(state.board, state.active);
    const activeColor = PIECE_COLORS[state.active.type];
    const mat = state.active.matrix;
    const matRows = mat.length;
    const matCols = mat[0].length;

    const cells: { color: string | null; isGhost: boolean }[] = new Array(BOARD_ROWS * BOARD_COLS);
    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const idx = r * BOARD_COLS + c;
        const fixed: CellValue = state.board[r][c];
        if (fixed) {
          cells[idx] = { color: PIECE_COLORS[fixed], isGhost: false };
          continue;
        }
        const ar = r - state.active.y;
        const ac = c - state.active.x;
        if (ar >= 0 && ar < matRows && ac >= 0 && ac < matCols && mat[ar][ac]) {
          cells[idx] = { color: activeColor, isGhost: false };
          continue;
        }
        const gr = r - ghostY;
        if (gr >= 0 && gr < matRows && ac >= 0 && ac < matCols && mat[gr][ac]) {
          cells[idx] = { color: activeColor, isGhost: true };
          continue;
        }
        cells[idx] = { color: null, isGhost: false };
      }
    }
    return cells;
  }, [state.board, state.active]);

  const avgRowPct = useMemo(() => {
    if (!activeFx || activeFx.rows.length === 0) return 50;
    const avg = activeFx.rows.reduce((a, b) => a + b, 0) / activeFx.rows.length;
    return Math.min(82, Math.max(18, (avg + 0.5) * 5));
  }, [activeFx]);

  return (
    <div className="card flex flex-col gap-3 p-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-sm font-extrabold text-slate-900">{title}</h3>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-bold",
                accent === "brand" ? "bg-brand-100 text-brand-700" : "bg-accent-100 text-accent-700",
              )}
            >
              {badge}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {state.combo >= 2 && (
              <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-800">
                <Flame className="h-3 w-3 text-amber-600" aria-hidden="true" /> COMBO x{state.combo}
              </span>
            )}
            {attackFlash > 0 && (
              <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                <Swords className="h-3 w-3" aria-hidden="true" /> +{attackFlash} dòng rác!
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid w-full grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-slate-50 py-1.5">
          <div className="text-[10px] font-semibold text-slate-500">ĐIỂM</div>
          <div className="font-mono font-extrabold text-slate-900 tabular-nums">{state.score}</div>
        </div>
        <div className="rounded-lg bg-slate-50 py-1.5">
          <div className="text-[10px] font-semibold text-slate-500">DÒNG</div>
          <div className="font-mono font-extrabold text-slate-900 tabular-nums">{state.lines}</div>
        </div>
        <div className="rounded-lg bg-slate-50 py-1.5">
          <div className="text-[10px] font-semibold text-slate-500">CẤP</div>
          <div className="font-mono font-extrabold text-brand-700 tabular-nums">{state.level}</div>
        </div>
      </div>

      {/* Board + Side Queue */}
      <div className="flex items-start justify-center gap-2.5">
        {showHold && (
          <div className="hidden flex-col gap-2 sm:flex">
            <MiniPieceBox type={state.hold} label="Giữ (C)" dimmed={state.holdUsed} />
          </div>
        )}

        {/* 10x20 Grid with Shake + Explosion Overlay */}
        <div
          className={cn(
            "relative rounded-xl border-2 border-slate-800 bg-slate-950 p-1.5 shadow-inner",
            shakeTier === "mega"
              ? "animate-tetris-shake-mega"
              : shakeTier === "med"
                ? "animate-tetris-shake-med"
                : shakeTier === "light"
                  ? "animate-tetris-shake-light"
                  : thudOn
                    ? "animate-tetris-thud"
                    : undefined,
          )}
        >
          <div
            className="grid gap-[1px] bg-slate-900"
            style={{ gridTemplateColumns: `repeat(${BOARD_COLS}, minmax(0, 1fr))` }}
          >
            {projectedGrid.map((cell, idx) => (
              <div
                key={idx}
                className={cn(
                  "h-4 w-4 rounded-[2px] sm:h-[21px] sm:w-[21px]",
                  !cell.color && "bg-slate-950/90",
                )}
                style={
                  cell.color
                    ? cell.isGhost
                      ? {
                          border: `1px dashed ${cell.color}`,
                          backgroundColor: "rgba(255,255,255,0.06)",
                        }
                      : {
                          backgroundColor: cell.color,
                          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.4)",
                        }
                    : undefined
                }
              />
            ))}
          </div>

          {/* Explosive Line-Clear VFX Overlay */}
          {activeFx && (
            <div key={activeFx.id} className="pointer-events-none absolute inset-1.5 z-20 overflow-visible">
              {/* Sweeping Row Blast Lasers */}
              {activeFx.rows.map((r) => (
                <div
                  key={`blast-${r}`}
                  className={cn(
                    "animate-tetris-row-blast absolute left-0 right-0 rounded-sm",
                    activeFx.count >= 4
                      ? "bg-gradient-to-r from-amber-300 via-white to-fuchsia-400 shadow-[0_0_24px_rgba(251,191,36,0.95)]"
                      : activeFx.count >= 2
                        ? "bg-gradient-to-r from-cyan-300 via-white to-brand-400 shadow-[0_0_16px_rgba(34,211,238,0.85)]"
                        : "bg-white/90 shadow-[0_0_10px_rgba(255,255,255,0.75)]",
                  )}
                  style={{ top: `${r * 5}%`, height: "5%" }}
                />
              ))}

              {/* Supernova Shockwave Ring for Multi-line / Combo */}
              {(activeFx.count >= 2 || activeFx.combo >= 2) && (
                <div
                  className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2"
                  style={{ top: `${avgRowPct}%` }}
                >
                  <div
                    className={cn(
                      "animate-tetris-ring h-28 w-28 rounded-full border-4",
                      activeFx.count >= 4 ? "border-amber-300" : "border-cyan-300",
                    )}
                  />
                </div>
              )}

              {/* Flying Colored Shards */}
              {shards.map((s) => (
                <span
                  key={s.id}
                  className={cn("animate-tetris-shard absolute -translate-x-1/2 -translate-y-1/2 rounded-[2px]", s.sizeClass)}
                  style={
                    {
                      left: `${s.leftPct}%`,
                      top: `${s.topPct}%`,
                      backgroundColor: s.color,
                      boxShadow: `0 0 8px ${s.color}`,
                      "--px": s.px,
                      "--py": s.py,
                      "--rot": s.rot,
                    } as CSSProperties
                  }
                />
              ))}

              {/* Floating Callout Banner */}
              <div
                className="animate-tetris-callout absolute left-1/2 z-30 whitespace-nowrap"
                style={{ top: `${Math.max(10, avgRowPct - 6)}%` }}
              >
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wider shadow-lg",
                    activeFx.count >= 4
                      ? "bg-gradient-to-r from-amber-500 via-orange-500 to-fuchsia-600 text-white"
                      : activeFx.count >= 2 || activeFx.combo >= 2
                        ? "bg-brand-600 text-white"
                        : "bg-slate-800/95 text-white",
                  )}
                >
                  {activeFx.label}
                </span>
              </div>
            </div>
          )}

          {state.gameOver && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center rounded-xl bg-slate-950/80 text-white">
              <div className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-extrabold uppercase tracking-wide shadow">
                Kịch trần (KO)
              </div>
            </div>
          )}
        </div>

        {/* Next-3 Queue */}
        <div className="flex flex-col gap-1.5">
          {state.queue.slice(0, 3).map((t, idx) => (
            <MiniPieceBox key={`${idx}-${t}`} type={t} label={idx === 0 ? "Tiếp" : undefined} />
          ))}
        </div>
      </div>
    </div>
  );
});

export function TetrisGame({
  mode,
  difficulty,
}: {
  mode: GameMode;
  difficulty: BotDifficulty;
}) {
  const [pieceSet, setPieceSet] = useState<PieceSetMode>("extended");
  const [soundOn, setSoundOn] = useState(true);

  const [p1, setP1] = useState<TetrisState>(() => createInitialTetrisState("extended"));
  const [p2, setP2] = useState<TetrisState>(() => createInitialTetrisState("extended"));
  const [atk1, setAtk1] = useState(0);
  const [atk2, setAtk2] = useState(0);
  const [thud1, setThud1] = useState(0);
  const [thud2, setThud2] = useState(0);

  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);

  const p1Ref = useRef(p1);
  const p2Ref = useRef(p2);
  p1Ref.current = p1;
  p2Ref.current = p2;

  const botPlanRef = useRef<{
    pieceRef: ActivePiece | null;
    targetRot: number;
    targetX: number;
  }>({ pieceRef: null, targetRot: 0, targetX: 0 });

  const matchEnded = p1.gameOver || p2.gameOver;

  const resetBoards = useCallback(
    (nextSet: PieceSetMode, autoStart: boolean) => {
      botPlanRef.current = { pieceRef: null, targetRot: 0, targetX: 0 };
      const fresh1 = createInitialTetrisState(nextSet);
      const fresh2 = createInitialTetrisState(nextSet);
      p1Ref.current = fresh1;
      p2Ref.current = fresh2;
      setP1(fresh1);
      setP2(fresh2);
      setAtk1(0);
      setAtk2(0);
      setThud1(0);
      setThud2(0);
      setPaused(false);
      setRunning(autoStart);
    },
    [],
  );

  const startNewGame = useCallback(() => {
    resetBoards(pieceSet, true);
  }, [pieceSet, resetBoards]);

  useEffect(() => {
    resetBoards(pieceSet, false);
  }, [mode, pieceSet, resetBoards]);

  const triggerClearSfx = useCallback(
    (cleared: number, isHardDrop: boolean) => {
      if (cleared >= 3) playTetrisSfx("tetris", soundOn);
      else if (cleared > 0) playTetrisSfx("clear", soundOn);
      else if (isHardDrop) playTetrisSfx("drop", soundOn);
    },
    [soundOn],
  );

  const actP1 = useCallback(
    (action: "left" | "right" | "rotate" | "down" | "drop" | "hold") => {
      if (!running || paused) return;
      const cur1 = p1Ref.current;
      const cur2 = p2Ref.current;
      if (cur1.gameOver || cur2.gameOver) return;

      if (action === "left") {
        const next = movePiece(cur1, -1, 0);
        if (next !== cur1) {
          p1Ref.current = next;
          setP1(next);
        }
      } else if (action === "right") {
        const next = movePiece(cur1, 1, 0);
        if (next !== cur1) {
          p1Ref.current = next;
          setP1(next);
        }
      } else if (action === "rotate") {
        const next = rotatePiece(cur1);
        if (next !== cur1) {
          p1Ref.current = next;
          setP1(next);
          playTetrisSfx("rotate", soundOn);
        }
      } else if (action === "hold") {
        const next = holdActivePiece(cur1);
        if (next !== cur1) {
          p1Ref.current = next;
          setP1(next);
          playTetrisSfx("hold", soundOn);
        }
      } else if (action === "down") {
        const step = stepGravity(cur1);
        p1Ref.current = step.nextState;
        setP1(step.nextState);
        if (step.nextState.lastCleared > 0) triggerClearSfx(step.nextState.lastCleared, false);
        if (step.garbageSent > 0) {
          const next2 = addGarbageLines(cur2, step.garbageSent);
          p2Ref.current = next2;
          setP2(next2);
          setAtk1(step.garbageSent);
        }
      } else if (action === "drop") {
        const drop = hardDrop(cur1);
        p1Ref.current = drop.nextState;
        setP1(drop.nextState);
        setThud1((t) => t + 1);
        triggerClearSfx(drop.nextState.lastCleared, true);
        if (drop.garbageSent > 0) {
          const next2 = addGarbageLines(cur2, drop.garbageSent);
          p2Ref.current = next2;
          setP2(next2);
          setAtk1(drop.garbageSent);
        }
      }
    },
    [running, paused, soundOn, triggerClearSfx],
  );

  const actP2 = useCallback(
    (action: "left" | "right" | "rotate" | "down" | "drop" | "hold") => {
      if (!running || paused || mode !== "pvp") return;
      const cur1 = p1Ref.current;
      const cur2 = p2Ref.current;
      if (cur1.gameOver || cur2.gameOver) return;

      if (action === "left") {
        const next = movePiece(cur2, -1, 0);
        if (next !== cur2) {
          p2Ref.current = next;
          setP2(next);
        }
      } else if (action === "right") {
        const next = movePiece(cur2, 1, 0);
        if (next !== cur2) {
          p2Ref.current = next;
          setP2(next);
        }
      } else if (action === "rotate") {
        const next = rotatePiece(cur2);
        if (next !== cur2) {
          p2Ref.current = next;
          setP2(next);
          playTetrisSfx("rotate", soundOn);
        }
      } else if (action === "hold") {
        const next = holdActivePiece(cur2);
        if (next !== cur2) {
          p2Ref.current = next;
          setP2(next);
          playTetrisSfx("hold", soundOn);
        }
      } else if (action === "down") {
        const step = stepGravity(cur2);
        p2Ref.current = step.nextState;
        setP2(step.nextState);
        if (step.nextState.lastCleared > 0) triggerClearSfx(step.nextState.lastCleared, false);
        if (step.garbageSent > 0) {
          const next1 = addGarbageLines(cur1, step.garbageSent);
          p1Ref.current = next1;
          setP1(next1);
          setAtk2(step.garbageSent);
        }
      } else if (action === "drop") {
        const drop = hardDrop(cur2);
        p2Ref.current = drop.nextState;
        setP2(drop.nextState);
        setThud2((t) => t + 1);
        triggerClearSfx(drop.nextState.lastCleared, true);
        if (drop.garbageSent > 0) {
          const next1 = addGarbageLines(cur1, drop.garbageSent);
          p1Ref.current = next1;
          setP1(next1);
          setAtk2(drop.garbageSent);
        }
      }
    },
    [running, paused, mode, soundOn, triggerClearSfx],
  );

  // Gravity loop for P1
  useEffect(() => {
    if (!running || paused || matchEnded) return;
    const ms = Math.max(130, 700 - (p1.level - 1) * 55);
    const timer = setInterval(() => {
      const cur1 = p1Ref.current;
      const cur2 = p2Ref.current;
      if (cur1.gameOver || cur2.gameOver) return;
      const step = stepGravity(cur1);
      p1Ref.current = step.nextState;
      setP1(step.nextState);
      if (step.nextState.lastCleared > 0) triggerClearSfx(step.nextState.lastCleared, false);
      if (step.garbageSent > 0) {
        const next2 = addGarbageLines(cur2, step.garbageSent);
        p2Ref.current = next2;
        setP2(next2);
        setAtk1(step.garbageSent);
      }
    }, ms);
    return () => clearInterval(timer);
  }, [running, paused, matchEnded, p1.level, triggerClearSfx]);

  // Gravity / AI loop for P2
  useEffect(() => {
    if (!running || paused || matchEnded) return;

    if (mode === "pvp") {
      const ms = Math.max(130, 700 - (p2.level - 1) * 55);
      const timer = setInterval(() => {
        const cur1 = p1Ref.current;
        const cur2 = p2Ref.current;
        if (cur1.gameOver || cur2.gameOver) return;
        const step = stepGravity(cur2);
        p2Ref.current = step.nextState;
        setP2(step.nextState);
        if (step.nextState.lastCleared > 0) triggerClearSfx(step.nextState.lastCleared, false);
        if (step.garbageSent > 0) {
          const next1 = addGarbageLines(cur1, step.garbageSent);
          p1Ref.current = next1;
          setP1(next1);
          setAtk2(step.garbageSent);
        }
      }, ms);
      return () => clearInterval(timer);
    }

    // Bot AI loop
    const botTickMs = difficulty === "easy" ? 275 : difficulty === "medium" ? 160 : 90;
    const timer = setInterval(() => {
      const cur1 = p1Ref.current;
      const cur2 = p2Ref.current;
      if (cur1.gameOver || cur2.gameOver) return;

      let next2 = cur2;
      let garbage = 0;

      const plan = botPlanRef.current;
      if (plan.pieceRef !== next2.active && (next2.active.y <= 0 || plan.pieceRef === null)) {
        const best = findBestBotPlacement(next2.board, next2.active, difficulty);
        botPlanRef.current = {
          pieceRef: next2.active,
          targetRot: best.targetRot,
          targetX: best.targetX,
        };
      }

      const target = botPlanRef.current;
      if (next2.active.rot !== target.targetRot) {
        const rotated = rotatePiece(next2);
        if (rotated !== next2) {
          next2 = rotated;
          botPlanRef.current.pieceRef = next2.active;
        } else {
          const step = stepGravity(next2);
          next2 = step.nextState;
          garbage = step.garbageSent;
        }
      } else if (next2.active.x < target.targetX) {
        next2 = movePiece(next2, 1, 0);
        botPlanRef.current.pieceRef = next2.active;
      } else if (next2.active.x > target.targetX) {
        next2 = movePiece(next2, -1, 0);
        botPlanRef.current.pieceRef = next2.active;
      } else if (difficulty === "hard") {
        const drop = hardDrop(next2);
        next2 = drop.nextState;
        garbage = drop.garbageSent;
        botPlanRef.current.pieceRef = null;
        setThud2((t) => t + 1);
      } else {
        const step = stepGravity(next2);
        next2 = step.nextState;
        garbage = step.garbageSent;
        if (next2.active !== cur2.active && next2.active.y <= 0) {
          botPlanRef.current.pieceRef = null;
        } else {
          botPlanRef.current.pieceRef = next2.active;
        }
      }

      p2Ref.current = next2;
      setP2(next2);
      if (garbage > 0) {
        const next1 = addGarbageLines(cur1, garbage);
        p1Ref.current = next1;
        setP1(next1);
        setAtk2(garbage);
      }
    }, botTickMs);

    return () => clearInterval(timer);
  }, [running, paused, matchEnded, mode, difficulty, p2.level, triggerClearSfx]);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!running || matchEnded) return;
      if (e.code === "KeyP") {
        e.preventDefault();
        setPaused((p) => !p);
        return;
      }
      if (paused) return;

      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) {
        e.preventDefault();
      }

      if (mode === "bot") {
        if (e.code === "ArrowLeft" || e.code === "KeyA") actP1("left");
        else if (e.code === "ArrowRight" || e.code === "KeyD") actP1("right");
        else if (e.code === "ArrowUp" || e.code === "KeyW") actP1("rotate");
        else if (e.code === "ArrowDown" || e.code === "KeyS") actP1("down");
        else if (e.code === "Space") actP1("drop");
        else if (e.code === "KeyC") actP1("hold");
      } else {
        if (e.code === "KeyA") actP1("left");
        else if (e.code === "KeyD") actP1("right");
        else if (e.code === "KeyW") actP1("rotate");
        else if (e.code === "KeyS") actP1("down");
        else if (e.code === "Space" || e.code === "ShiftLeft") actP1("drop");
        else if (e.code === "KeyC") actP1("hold");
        else if (e.code === "ArrowLeft") actP2("left");
        else if (e.code === "ArrowRight") actP2("right");
        else if (e.code === "ArrowUp") actP2("rotate");
        else if (e.code === "ArrowDown") actP2("down");
        else if (e.code === "Enter" || e.code === "ShiftRight") actP2("drop");
        else if (e.code === "KeyM" || e.code === "Numpad0") actP2("hold");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [running, paused, matchEnded, mode, actP1, actP2]);

  const winnerBanner = matchEnded
    ? p1.gameOver && p2.gameOver
      ? "Cả hai bên cùng kịch trần!"
      : p1.gameOver
        ? `${mode === "bot" ? "Bot AI" : "Người chơi 2"} giành chiến thắng!`
        : `${mode === "bot" ? "Bạn" : "Người chơi 1"} giành chiến thắng!`
    : null;

  return (
    <div className="space-y-5">
      {/* Control Bar */}
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {!running || matchEnded ? (
            <button type="button" onClick={startNewGame} className="btn-primary py-2 text-xs">
              <Play className="h-4 w-4" aria-hidden="true" /> {matchEnded ? "Đấu lại ván mới" : "Bắt đầu đấu"}
            </button>
          ) : (
            <button type="button" onClick={() => setPaused((p) => !p)} className="btn-secondary py-2 text-xs">
              {paused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
              {paused ? "Tiếp tục (P)" : "Tạm dừng (P)"}
            </button>
          )}
          <button type="button" onClick={startNewGame} className="btn-secondary py-2 text-xs">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Làm mới
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className="btn-secondary py-2 text-xs"
            title={soundOn ? "Tắt âm thanh" : "Bật âm thanh"}
          >
            {soundOn ? <Volume2 className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" /> : <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />}
            {soundOn ? "Âm thanh: Bật" : "Âm thanh: Tắt"}
          </button>
        </div>

        {/* Piece Set Selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-accent-500" aria-hidden="true" /> Bộ khối:
          </span>
          {(
            [
              { id: "extended", label: "Mở rộng (13 khối)" },
              { id: "classic", label: "Cổ điển (7 khối)" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPieceSet(opt.id)}
              className={cn(
                "cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-bold transition",
                pieceSet === opt.id
                  ? "border-brand-600 bg-brand-50 text-brand-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Shortcuts Hint */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
        {mode === "bot" ? (
          <span>
            Phím: <kbd className="rounded border bg-white px-1.5 py-0.5 font-mono">← → ↑ ↓</kbd> hoặc{" "}
            <kbd className="rounded border bg-white px-1.5 py-0.5 font-mono">WASD</kbd> · Thả nhanh:{" "}
            <kbd className="rounded border bg-white px-1.5 py-0.5 font-mono">Space</kbd> · Giữ khối:{" "}
            <kbd className="rounded border bg-white px-1.5 py-0.5 font-mono">C</kbd>
          </span>
        ) : (
          <span>
            <b>P1:</b> <kbd className="rounded border bg-white px-1 font-mono">WASD</kbd> +{" "}
            <kbd className="rounded border bg-white px-1 font-mono">Space</kbd> +{" "}
            <kbd className="rounded border bg-white px-1 font-mono">C</kbd> · <b>P2:</b>{" "}
            <kbd className="rounded border bg-white px-1 font-mono">← ↑ → ↓</kbd> +{" "}
            <kbd className="rounded border bg-white px-1 font-mono">Enter</kbd> +{" "}
            <kbd className="rounded border bg-white px-1 font-mono">M</kbd>
          </span>
        )}
        <span>{pieceSet === "extended" ? "Gồm: Dấu +, Chữ U, L lớn, Thanh 5 ô, Chấm 1×1, Mini L" : "7 khối Tetromino chuẩn"}</span>
      </div>

      {winnerBanner && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-accent-300 bg-accent-50 px-4 py-3 text-sm font-extrabold text-accent-800">
          <Trophy className="h-5 w-5 text-accent-600" aria-hidden="true" />
          {winnerBanner}
        </div>
      )}

      {/* Dual Boards */}
      <div className="grid gap-5 lg:grid-cols-2">
        <TetrisBoardView
          title={mode === "bot" ? "Bàn của bạn" : "Người chơi 1"}
          badge={mode === "bot" ? "WASD / Mũi tên" : "WASD · Space · C"}
          state={p1}
          attackFlash={atk1}
          thudSeq={thud1}
          accent="brand"
          showHold={true}
        />
        <TetrisBoardView
          title={mode === "bot" ? "Bot AI Tetris" : "Người chơi 2"}
          badge={
            mode === "bot"
              ? `Mức ${difficulty === "easy" ? "Dễ" : difficulty === "medium" ? "Trung bình" : "Khó"}`
              : "Mũi tên · Enter · M"
          }
          state={p2}
          attackFlash={atk2}
          thudSeq={thud2}
          accent="accent"
          showHold={mode === "pvp"}
        />
      </div>

      {/* Touch Controls for single player */}
      {mode === "bot" && (
        <div className="card flex flex-wrap items-center justify-center gap-2 p-3 sm:hidden">
          <button type="button" onClick={() => actP1("hold")} className="btn-secondary px-3 py-3 text-xs font-bold" aria-label="Giữ khối">
            <Archive className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => actP1("left")} className="btn-secondary p-3" aria-label="Sang trái">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => actP1("rotate")} className="btn-secondary p-3" aria-label="Xoay khối">
            <RotateCw className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => actP1("down")} className="btn-secondary p-3" aria-label="Rơi xuống">
            <ArrowDown className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => actP1("right")} className="btn-secondary p-3" aria-label="Sang phải">
            <ArrowRight className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => actP1("drop")} className="btn-primary px-4 py-3 text-xs font-bold">
            <ChevronsDown className="h-4 w-4" /> Thả
          </button>
        </div>
      )}
    </div>
  );
}
