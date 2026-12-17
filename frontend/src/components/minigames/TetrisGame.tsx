"use client";
import { useCallback, useEffect, useRef, useState } from "react";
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
  movePiece,
  rotatePiece,
  stepGravity,
  type ActivePiece,
  type CellValue,
  type TetrisState,
  type TetrominoType,
} from "./tetrisEngine";

interface MatchState {
  p1: TetrisState;
  p2: TetrisState;
  atk1: number;
  atk2: number;
}

function NextPiecePreview({ type }: { type: TetrominoType }) {
  const mat = SHAPES[type];
  const color = PIECE_COLORS[type];
  return (
    <div className="flex h-14 w-16 items-center justify-center rounded-lg border border-slate-200 bg-slate-900 p-1.5">
      <div
        className="grid gap-0.5"
        style={{ gridTemplateColumns: `repeat(${mat[0].length}, minmax(0, 1fr))` }}
      >
        {mat.flatMap((row, r) =>
          row.map((val, c) => (
            <div
              key={`${r}-${c}`}
              className="h-2.5 w-2.5 rounded-[2px]"
              style={{ backgroundColor: val ? color : "transparent" }}
            />
          )),
        )}
      </div>
    </div>
  );
}

function TetrisBoardView({
  title,
  badge,
  state,
  attackFlash,
  accent,
  isCompact,
}: {
  title: string;
  badge: string;
  state: TetrisState;
  attackFlash: number;
  accent: "brand" | "accent";
  isCompact?: boolean;
}) {
  const ghostY = computeGhostY(state.board, state.active);
  const activeColor = PIECE_COLORS[state.active.type];

  const renderCell = (r: number, c: number): { color: string | null; isGhost: boolean } => {
    const fixed: CellValue = state.board[r][c];
    if (fixed) return { color: PIECE_COLORS[fixed], isGhost: false };

    const ar = r - state.active.y;
    const ac = c - state.active.x;
    if (
      ar >= 0 &&
      ar < state.active.matrix.length &&
      ac >= 0 &&
      ac < state.active.matrix[0].length &&
      state.active.matrix[ar][ac]
    ) {
      return { color: activeColor, isGhost: false };
    }

    const gr = r - ghostY;
    if (
      gr >= 0 &&
      gr < state.active.matrix.length &&
      ac >= 0 &&
      ac < state.active.matrix[0].length &&
      state.active.matrix[gr][ac]
    ) {
      return { color: activeColor, isGhost: true };
    }

    return { color: null, isGhost: false };
  };

  return (
    <div className="card flex flex-col items-center gap-3 p-4">
      <div className="flex w-full items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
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
          {attackFlash > 0 && (
            <div className="mt-1 inline-flex items-center gap-1 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
              <Swords className="h-3 w-3" aria-hidden="true" /> Đã gửi +{attackFlash} dòng rác!
            </div>
          )}
        </div>
        <NextPiecePreview type={state.next} />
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

      {/* 10x20 Grid */}
      <div className="relative rounded-xl border-2 border-slate-800 bg-slate-950 p-1.5 shadow-inner">
        <div
          className="grid gap-[1px] bg-slate-900"
          style={{ gridTemplateColumns: `repeat(${BOARD_COLS}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: BOARD_ROWS }).map((_, r) =>
            Array.from({ length: BOARD_COLS }).map((__, c) => {
              const { color, isGhost } = renderCell(r, c);
              return (
                <div
                  key={`${r}-${c}`}
                  className={cn(
                    "rounded-[2px]",
                    isCompact ? "h-4 w-4 sm:h-[22px] sm:w-[22px]" : "h-5 w-5 sm:h-6 sm:w-6",
                    !color && "bg-slate-950/90",
                  )}
                  style={
                    color
                      ? isGhost
                        ? {
                            border: `1px dashed ${color}`,
                            backgroundColor: "rgba(255,255,255,0.06)",
                          }
                        : {
                            backgroundColor: color,
                            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35)",
                          }
                      : undefined
                  }
                />
              );
            }),
          )}
        </div>
        {state.gameOver && (
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-xl bg-slate-950/75 text-white">
            <div className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-extrabold uppercase tracking-wide">
              Kịch trần (KO)
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function TetrisGame({
  mode,
  difficulty,
}: {
  mode: GameMode;
  difficulty: BotDifficulty;
}) {
  const [match, setMatch] = useState<MatchState>(() => ({
    p1: createInitialTetrisState(),
    p2: createInitialTetrisState(),
    atk1: 0,
    atk2: 0,
  }));
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);

  const botPlanRef = useRef<{
    pieceRef: ActivePiece | null;
    targetRot: number;
    targetX: number;
  }>({ pieceRef: null, targetRot: 0, targetX: 0 });

  const matchEnded = match.p1.gameOver || match.p2.gameOver;

  const startNewGame = useCallback(() => {
    botPlanRef.current = { pieceRef: null, targetRot: 0, targetX: 0 };
    setMatch({
      p1: createInitialTetrisState(),
      p2: createInitialTetrisState(),
      atk1: 0,
      atk2: 0,
    });
    setPaused(false);
    setRunning(true);
  }, []);

  useEffect(() => {
    botPlanRef.current = { pieceRef: null, targetRot: 0, targetX: 0 };
    setMatch({
      p1: createInitialTetrisState(),
      p2: createInitialTetrisState(),
      atk1: 0,
      atk2: 0,
    });
    setRunning(false);
    setPaused(false);
  }, [mode]);

  const actP1 = useCallback(
    (action: "left" | "right" | "rotate" | "down" | "drop") => {
      if (!running || paused) return;
      setMatch((prev) => {
        if (prev.p1.gameOver || prev.p2.gameOver) return prev;
        let nextP1 = prev.p1;
        let nextP2 = prev.p2;
        let atk1 = prev.atk1;

        if (action === "left") nextP1 = movePiece(prev.p1, -1, 0);
        else if (action === "right") nextP1 = movePiece(prev.p1, 1, 0);
        else if (action === "rotate") nextP1 = rotatePiece(prev.p1);
        else if (action === "down") {
          const step = stepGravity(prev.p1);
          nextP1 = step.nextState;
          if (step.garbageSent > 0) {
            nextP2 = addGarbageLines(prev.p2, step.garbageSent);
            atk1 = step.garbageSent;
          }
        } else if (action === "drop") {
          const drop = hardDrop(prev.p1);
          nextP1 = drop.nextState;
          if (drop.garbageSent > 0) {
            nextP2 = addGarbageLines(prev.p2, drop.garbageSent);
            atk1 = drop.garbageSent;
          }
        }

        return { ...prev, p1: nextP1, p2: nextP2, atk1 };
      });
    },
    [running, paused],
  );

  const actP2 = useCallback(
    (action: "left" | "right" | "rotate" | "down" | "drop") => {
      if (!running || paused || mode !== "pvp") return;
      setMatch((prev) => {
        if (prev.p1.gameOver || prev.p2.gameOver) return prev;
        let nextP1 = prev.p1;
        let nextP2 = prev.p2;
        let atk2 = prev.atk2;

        if (action === "left") nextP2 = movePiece(prev.p2, -1, 0);
        else if (action === "right") nextP2 = movePiece(prev.p2, 1, 0);
        else if (action === "rotate") nextP2 = rotatePiece(prev.p2);
        else if (action === "down") {
          const step = stepGravity(prev.p2);
          nextP2 = step.nextState;
          if (step.garbageSent > 0) {
            nextP1 = addGarbageLines(prev.p1, step.garbageSent);
            atk2 = step.garbageSent;
          }
        } else if (action === "drop") {
          const drop = hardDrop(prev.p2);
          nextP2 = drop.nextState;
          if (drop.garbageSent > 0) {
            nextP1 = addGarbageLines(prev.p1, drop.garbageSent);
            atk2 = drop.garbageSent;
          }
        }

        return { ...prev, p1: nextP1, p2: nextP2, atk2 };
      });
    },
    [running, paused, mode],
  );

  // Gravity loop for P1
  useEffect(() => {
    if (!running || paused || matchEnded) return;
    const ms = Math.max(140, 720 - (match.p1.level - 1) * 55);
    const timer = setInterval(() => {
      setMatch((prev) => {
        if (prev.p1.gameOver || prev.p2.gameOver) return prev;
        const step = stepGravity(prev.p1);
        const nextP2 = step.garbageSent > 0 ? addGarbageLines(prev.p2, step.garbageSent) : prev.p2;
        return {
          ...prev,
          p1: step.nextState,
          p2: nextP2,
          atk1: step.garbageSent > 0 ? step.garbageSent : prev.atk1,
        };
      });
    }, ms);
    return () => clearInterval(timer);
  }, [running, paused, matchEnded, match.p1.level]);

  // Gravity loop for P2 (PvP mode) or Bot AI loop (Bot mode)
  useEffect(() => {
    if (!running || paused || matchEnded) return;

    if (mode === "pvp") {
      const ms = Math.max(140, 720 - (match.p2.level - 1) * 55);
      const timer = setInterval(() => {
        setMatch((prev) => {
          if (prev.p1.gameOver || prev.p2.gameOver) return prev;
          const step = stepGravity(prev.p2);
          const nextP1 = step.garbageSent > 0 ? addGarbageLines(prev.p1, step.garbageSent) : prev.p1;
          return {
            ...prev,
            p1: nextP1,
            p2: step.nextState,
            atk2: step.garbageSent > 0 ? step.garbageSent : prev.atk2,
          };
        });
      }, ms);
      return () => clearInterval(timer);
    }

    // Bot AI loop
    const botTickMs = difficulty === "easy" ? 280 : difficulty === "medium" ? 165 : 95;
    const timer = setInterval(() => {
      setMatch((prev) => {
        if (prev.p1.gameOver || prev.p2.gameOver) return prev;
        let p2 = prev.p2;
        let p1 = prev.p1;
        let atk2 = prev.atk2;

        const plan = botPlanRef.current;
        if (!plan.pieceRef || plan.pieceRef.type !== p2.active.type || p2.active.y === 0 && plan.pieceRef !== p2.active) {
          // Only re-plan when a brand new piece spawns
          if (plan.pieceRef !== p2.active && (p2.active.y === 0 || plan.pieceRef === null)) {
            const best = findBestBotPlacement(p2.board, p2.active, difficulty);
            botPlanRef.current = {
              pieceRef: p2.active,
              targetRot: best.targetRot,
              targetX: best.targetX,
            };
          }
        }

        const target = botPlanRef.current;
        if (p2.active.rot !== target.targetRot) {
          const rotated = rotatePiece(p2);
          if (rotated !== p2) {
            p2 = rotated;
            botPlanRef.current.pieceRef = p2.active;
          } else {
            const step = stepGravity(p2);
            p2 = step.nextState;
            if (step.garbageSent > 0) {
              p1 = addGarbageLines(p1, step.garbageSent);
              atk2 = step.garbageSent;
            }
          }
        } else if (p2.active.x < target.targetX) {
          const moved = movePiece(p2, 1, 0);
          p2 = moved;
          botPlanRef.current.pieceRef = p2.active;
        } else if (p2.active.x > target.targetX) {
          const moved = movePiece(p2, -1, 0);
          p2 = moved;
          botPlanRef.current.pieceRef = p2.active;
        } else if (difficulty === "hard") {
          const drop = hardDrop(p2);
          p2 = drop.nextState;
          botPlanRef.current.pieceRef = null;
          if (drop.garbageSent > 0) {
            p1 = addGarbageLines(p1, drop.garbageSent);
            atk2 = drop.garbageSent;
          }
        } else {
          const step = stepGravity(p2);
          p2 = step.nextState;
          if (step.nextState.active !== prev.p2.active && step.nextState.active.y === 0) {
            botPlanRef.current.pieceRef = null;
          } else {
            botPlanRef.current.pieceRef = p2.active;
          }
          if (step.garbageSent > 0) {
            p1 = addGarbageLines(p1, step.garbageSent);
            atk2 = step.garbageSent;
          }
        }

        return { ...prev, p1, p2, atk2 };
      });
    }, botTickMs);

    return () => clearInterval(timer);
  }, [running, paused, matchEnded, mode, difficulty, match.p2.level]);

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

      if (
        ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)
      ) {
        e.preventDefault();
      }

      if (mode === "bot") {
        if (e.code === "ArrowLeft" || e.code === "KeyA") actP1("left");
        else if (e.code === "ArrowRight" || e.code === "KeyD") actP1("right");
        else if (e.code === "ArrowUp" || e.code === "KeyW") actP1("rotate");
        else if (e.code === "ArrowDown" || e.code === "KeyS") actP1("down");
        else if (e.code === "Space") actP1("drop");
      } else {
        // PvP shared keyboard
        if (e.code === "KeyA") actP1("left");
        else if (e.code === "KeyD") actP1("right");
        else if (e.code === "KeyW") actP1("rotate");
        else if (e.code === "KeyS") actP1("down");
        else if (e.code === "Space" || e.code === "ShiftLeft") actP1("drop");
        else if (e.code === "ArrowLeft") actP2("left");
        else if (e.code === "ArrowRight") actP2("right");
        else if (e.code === "ArrowUp") actP2("rotate");
        else if (e.code === "ArrowDown") actP2("down");
        else if (e.code === "Enter" || e.code === "ShiftRight") actP2("drop");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [running, paused, matchEnded, mode, actP1, actP2]);

  const winnerBanner = matchEnded
    ? match.p1.gameOver && match.p2.gameOver
      ? "Cả hai bên cùng kịch trần!"
      : match.p1.gameOver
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
        </div>

        <div className="text-xs text-slate-600">
          {mode === "bot" ? (
            <span>
              Phím: <kbd className="rounded border bg-slate-50 px-1.5 py-0.5 font-mono">← → ↑ ↓</kbd> hoặc{" "}
              <kbd className="rounded border bg-slate-50 px-1.5 py-0.5 font-mono">WASD</kbd> · Thả nhanh:{" "}
              <kbd className="rounded border bg-slate-50 px-1.5 py-0.5 font-mono">Space</kbd>
            </span>
          ) : (
            <span>
              <b>P1:</b> <kbd className="rounded border bg-slate-50 px-1 font-mono">WASD</kbd> +{" "}
              <kbd className="rounded border bg-slate-50 px-1 font-mono">Space</kbd> · <b>P2:</b>{" "}
              <kbd className="rounded border bg-slate-50 px-1 font-mono">← ↑ → ↓</kbd> +{" "}
              <kbd className="rounded border bg-slate-50 px-1 font-mono">Enter</kbd>
            </span>
          )}
        </div>
      </div>

      {winnerBanner && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-accent-300 bg-accent-50 px-4 py-3 text-sm font-extrabold text-accent-800">
          <Trophy className="h-5 w-5 text-accent-600" aria-hidden="true" />
          {winnerBanner}
        </div>
      )}

      {/* Dual Boards */}
      <div className="grid gap-5 md:grid-cols-2">
        <TetrisBoardView
          title={mode === "bot" ? "Bàn của bạn" : "Người chơi 1"}
          badge={mode === "bot" ? "WASD / Phím mũi tên" : "WASD + Space"}
          state={match.p1}
          attackFlash={match.atk1}
          accent="brand"
          isCompact={true}
        />
        <TetrisBoardView
          title={mode === "bot" ? "Bot AI Tetris" : "Người chơi 2"}
          badge={mode === "bot" ? `Mức ${difficulty === "easy" ? "Dễ" : difficulty === "medium" ? "Trung bình" : "Khó"}` : "Mũi tên + Enter"}
          state={match.p2}
          attackFlash={match.atk2}
          accent="accent"
          isCompact={true}
        />
      </div>

      {/* Touch Controls for single player */}
      {mode === "bot" && (
        <div className="card flex flex-wrap items-center justify-center gap-2 p-3 sm:hidden">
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
