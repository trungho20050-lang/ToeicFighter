"use client";
import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Undo2, Trophy, Cpu, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BotDifficulty, GameMode } from "./types";

type Mark = "X" | "O" | null;
type BoardSize = 3 | 5;

function generateWinningLines(size: BoardSize): number[][] {
  const winLen = size === 3 ? 3 : 4;
  const lines: number[][] = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      // Horizontal
      if (c + winLen <= size) {
        lines.push(Array.from({ length: winLen }, (_, k) => r * size + (c + k)));
      }
      // Vertical
      if (r + winLen <= size) {
        lines.push(Array.from({ length: winLen }, (_, k) => (r + k) * size + c));
      }
      // Diagonal down-right
      if (r + winLen <= size && c + winLen <= size) {
        lines.push(Array.from({ length: winLen }, (_, k) => (r + k) * size + (c + k)));
      }
      // Diagonal down-left
      if (r + winLen <= size && c - winLen + 1 >= 0) {
        lines.push(Array.from({ length: winLen }, (_, k) => (r + k) * size + (c - k)));
      }
    }
  }
  return lines;
}

function checkWinner(
  board: Mark[],
  lines: number[][],
): { winner: "X" | "O" | "DRAW" | null; line: number[] } {
  for (const line of lines) {
    const first = board[line[0]];
    if (first && line.every((idx) => board[idx] === first)) {
      return { winner: first, line };
    }
  }
  if (board.every((c) => c !== null)) {
    return { winner: "DRAW", line: [] };
  }
  return { winner: null, line: [] };
}

function minimax3x3(
  board: Mark[],
  lines: number[][],
  isMax: boolean,
  botMark: "X" | "O",
  humanMark: "X" | "O",
  depth: number,
  alpha: number,
  beta: number,
): number {
  const { winner } = checkWinner(board, lines);
  if (winner === botMark) return 10 - depth;
  if (winner === humanMark) return depth - 10;
  if (winner === "DRAW") return 0;

  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] !== null) continue;
      board[i] = botMark;
      const val = minimax3x3(board, lines, false, botMark, humanMark, depth + 1, alpha, beta);
      board[i] = null;
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (let i = 0; i < 9; i++) {
    if (board[i] !== null) continue;
    board[i] = humanMark;
    const val = minimax3x3(board, lines, true, botMark, humanMark, depth + 1, alpha, beta);
    board[i] = null;
    if (val < best) best = val;
    if (val < beta) beta = val;
    if (beta <= alpha) break;
  }
  return best;
}

function evaluateBoard5x5(board: Mark[], lines: number[][], botMark: "X" | "O", humanMark: "X" | "O"): number {
  let score = 0;
  for (const line of lines) {
    let botCount = 0;
    let humanCount = 0;
    for (const idx of line) {
      if (board[idx] === botMark) botCount++;
      else if (board[idx] === humanMark) humanCount++;
    }
    if (botCount > 0 && humanCount > 0) continue;
    if (botCount === 4) return 10000;
    if (humanCount === 4) return -10000;
    if (botCount === 3) score += 140;
    else if (botCount === 2) score += 20;
    else if (botCount === 1) score += 3;
    if (humanCount === 3) score -= 180;
    else if (humanCount === 2) score -= 24;
    else if (humanCount === 1) score -= 3;
  }
  return score;
}

function pickBotMove(
  board: Mark[],
  size: BoardSize,
  lines: number[][],
  botMark: "X" | "O",
  difficulty: BotDifficulty,
): number {
  const humanMark: "X" | "O" = botMark === "X" ? "O" : "X";
  const emptyIndices: number[] = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] === null) emptyIndices.push(i);
  }
  if (emptyIndices.length === 0) return -1;

  // Easy: mostly random, occasionally finishes immediate win
  if (difficulty === "easy") {
    if (Math.random() < 0.4) {
      for (const idx of emptyIndices) {
        const copy = [...board];
        copy[idx] = botMark;
        if (checkWinner(copy, lines).winner === botMark) return idx;
      }
    }
    return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
  }

  // Immediate win or block check for both medium and hard
  for (const idx of emptyIndices) {
    const copy = [...board];
    copy[idx] = botMark;
    if (checkWinner(copy, lines).winner === botMark) return idx;
  }
  if (difficulty === "hard" || Math.random() < 0.7) {
    for (const idx of emptyIndices) {
      const copy = [...board];
      copy[idx] = humanMark;
      if (checkWinner(copy, lines).winner === humanMark) return idx;
    }
  }

  if (size === 3) {
    if (difficulty === "medium" && Math.random() < 0.32) {
      return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
    }
    if (emptyIndices.length === 9) return 4;
    let bestScore = -Infinity;
    let bestIdx = emptyIndices[0];
    const work = [...board];
    for (const idx of emptyIndices) {
      work[idx] = botMark;
      const sc = minimax3x3(work, lines, false, botMark, humanMark, 0, -Infinity, Infinity);
      work[idx] = null;
      if (sc > bestScore) {
        bestScore = sc;
        bestIdx = idx;
      }
    }
    return bestIdx;
  }

  // 5x5 heuristic lookahead (2-ply)
  let bestScore = -Infinity;
  let candidates: number[] = [];
  const center = 12;

  for (const idx of emptyIndices) {
    const copy = [...board];
    copy[idx] = botMark;
    let worstReply = Infinity;
    const rem = emptyIndices.filter((x) => x !== idx);
    if (rem.length === 0 || difficulty === "medium") {
      worstReply = evaluateBoard5x5(copy, lines, botMark, humanMark);
    } else {
      // Sample top heuristic replies to keep 5x5 instantaneous
      for (const rIdx of rem) {
        copy[rIdx] = humanMark;
        const val = evaluateBoard5x5(copy, lines, botMark, humanMark);
        copy[rIdx] = null;
        if (val < worstReply) worstReply = val;
      }
    }
    const centerBonus = idx === center ? 4 : 0;
    const total = worstReply + centerBonus;
    if (total > bestScore) {
      bestScore = total;
      candidates = [idx];
    } else if (total === bestScore) {
      candidates.push(idx);
    }
  }

  return candidates[Math.floor(Math.random() * candidates.length)] ?? emptyIndices[0];
}

export function TicTacToeGame({
  mode,
  difficulty,
}: {
  mode: GameMode;
  difficulty: BotDifficulty;
}) {
  const [size, setSize] = useState<BoardSize>(3);
  const [playerMark, setPlayerMark] = useState<"X" | "O">("X");
  const [history, setHistory] = useState<Mark[][]>(() => [Array<Mark>(9).fill(null)]);
  const [scores, setScores] = useState({ X: 0, O: 0, draw: 0 });
  const [scoredTurnCount, setScoredTurnCount] = useState<number | null>(null);

  const lines = useMemo(() => generateWinningLines(size), [size]);
  const board = history[history.length - 1];
  const moveCount = history.length - 1;
  const turn: "X" | "O" = moveCount % 2 === 0 ? "X" : "O";
  const outcome = useMemo(() => checkWinner(board, lines), [board, lines]);
  const botMark: "X" | "O" = playerMark === "X" ? "O" : "X";
  const isBotThinking = mode === "bot" && !outcome.winner && turn === botMark;

  const resetRound = (nextSize: BoardSize = size) => {
    setSize(nextSize);
    setHistory([Array<Mark>(nextSize * nextSize).fill(null)]);
    setScoredTurnCount(null);
  };

  useEffect(() => {
    resetRound(size);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, playerMark]);

  useEffect(() => {
    if (!outcome.winner || scoredTurnCount === moveCount) return;
    setScoredTurnCount(moveCount);
    setScores((prev) => {
      if (outcome.winner === "X") return { ...prev, X: prev.X + 1 };
      if (outcome.winner === "O") return { ...prev, O: prev.O + 1 };
      return { ...prev, draw: prev.draw + 1 };
    });
  }, [outcome.winner, moveCount, scoredTurnCount]);

  useEffect(() => {
    if (!isBotThinking) return;
    const timer = setTimeout(() => {
      const idx = pickBotMove(board, size, lines, botMark, difficulty);
      if (idx >= 0) {
        const next = [...board];
        next[idx] = botMark;
        setHistory((prev) => [...prev, next]);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [isBotThinking, board, size, lines, botMark, difficulty]);

  const handleCellClick = (idx: number) => {
    if (outcome.winner || board[idx] !== null || isBotThinking) return;
    const next = [...board];
    next[idx] = turn;
    setHistory((prev) => [...prev, next]);
  };

  const handleUndo = () => {
    if (history.length <= 1 || isBotThinking) return;
    const stepBack = mode === "bot" && history.length >= 3 && turn === playerMark ? 2 : 1;
    setHistory((prev) => prev.slice(0, Math.max(1, prev.length - stepBack)));
    setScoredTurnCount(null);
  };

  const labelX = mode === "bot" ? (playerMark === "X" ? "Bạn (X)" : "Bot (X)") : "Người chơi 1 (X)";
  const labelO = mode === "bot" ? (playerMark === "O" ? "Bạn (O)" : "Bot (O)") : "Người chơi 2 (O)";

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Main Board Area */}
      <div className="card flex flex-col items-center justify-center p-5 sm:p-6 lg:col-span-7">
        {/* Turn / Outcome Banner */}
        <div
          className={cn(
            "mb-5 flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm font-bold",
            outcome.winner === "X"
              ? "border-brand-300 bg-brand-50 text-brand-800"
              : outcome.winner === "O"
                ? "border-accent-300 bg-accent-50 text-accent-800"
                : outcome.winner === "DRAW"
                  ? "border-slate-300 bg-slate-100 text-slate-800"
                  : "border-slate-200 bg-slate-50 text-slate-700",
          )}
        >
          <span className="inline-flex items-center gap-2">
            {outcome.winner ? (
              <>
                <Trophy className="h-4 w-4 text-accent-600" aria-hidden="true" />
                {outcome.winner === "DRAW"
                  ? "Hòa nhau rồi!"
                  : outcome.winner === "X"
                    ? `${labelX} chiến thắng!`
                    : `${labelO} chiến thắng!`}
              </>
            ) : isBotThinking ? (
              <span>Bot đang suy nghĩ nước đi…</span>
            ) : (
              <span>
                Lượt hiện tại:{" "}
                <strong className={turn === "X" ? "text-brand-700" : "text-accent-600"}>
                  {turn === "X" ? labelX : labelO}
                </strong>
              </span>
            )}
          </span>
          <span className="rounded-lg bg-white px-2.5 py-0.5 font-mono text-xs text-slate-500">
            {size === 3 ? "3×3 · Nối 3" : "5×5 · Nối 4"}
          </span>
        </div>

        {/* Grid */}
        <div
          className={cn(
            "grid gap-2.5 rounded-2xl bg-slate-100 p-3 shadow-inner",
            size === 3 ? "grid-cols-3" : "grid-cols-5",
          )}
        >
          {board.map((cell, idx) => {
            const isWinCell = outcome.line.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                disabled={Boolean(outcome.winner) || cell !== null || isBotThinking}
                onClick={() => handleCellClick(idx)}
                aria-label={`Ô ${idx + 1}${cell ? ` (${cell})` : ""}`}
                className={cn(
                  "flex items-center justify-center rounded-xl border font-display font-extrabold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                  size === 3
                    ? "h-20 w-20 text-3xl sm:h-24 sm:w-24 sm:text-4xl"
                    : "h-12 w-12 text-xl sm:h-14 sm:w-14 sm:text-2xl",
                  isWinCell
                    ? cell === "X"
                      ? "border-brand-500 bg-brand-100 text-brand-700 shadow-md scale-[1.03]"
                      : "border-accent-500 bg-accent-100 text-accent-700 shadow-md scale-[1.03]"
                    : cell
                      ? "border-slate-200 bg-white"
                      : "cursor-pointer border-slate-200 bg-white hover:border-brand-300 hover:bg-brand-50/40",
                  cell === "X" && !isWinCell && "text-brand-600",
                  cell === "O" && !isWinCell && "text-accent-600",
                )}
              >
                {cell}
              </button>
            );
          })}
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length <= 1 || isBotThinking}
            className="btn-secondary py-2 text-xs disabled:opacity-50"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" /> Đi lại
          </button>
          <button type="button" onClick={() => resetRound(size)} className="btn-primary py-2 text-xs">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Chơi ván mới
          </button>
        </div>
      </div>

      {/* Sidebar Controls & Scoreboard */}
      <div className="space-y-4 lg:col-span-5">
        {/* Scoreboard */}
        <div className="card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">Bảng tỷ số</h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              {mode === "bot" ? (
                <>
                  <Cpu className="h-3 w-3" aria-hidden="true" /> 1 vs Bot
                </>
              ) : (
                <>
                  <Users className="h-3 w-3" aria-hidden="true" /> 2 Người chơi
                </>
              )}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl border border-brand-200 bg-brand-50/70 p-3">
              <div className="truncate text-xs font-bold text-brand-700">{labelX}</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-brand-800">{scores.X}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs font-bold text-slate-500">Hòa</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-slate-700">{scores.draw}</div>
            </div>
            <div className="rounded-xl border border-accent-200 bg-accent-50/70 p-3">
              <div className="truncate text-xs font-bold text-accent-700">{labelO}</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-accent-800">{scores.O}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setScores({ X: 0, O: 0, draw: 0 })}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            Đặt lại tỷ số về 0
          </button>
        </div>

        {/* Settings */}
        <div className="card space-y-4 p-5">
          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Kích thước bàn cờ</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => resetRound(3)}
                className={cn(
                  "cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold transition",
                  size === 3
                    ? "border-brand-600 bg-brand-50 text-brand-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                3 × 3 (Nối 3 ô)
              </button>
              <button
                type="button"
                onClick={() => resetRound(5)}
                className={cn(
                  "cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold transition",
                  size === 5
                    ? "border-brand-600 bg-brand-50 text-brand-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                5 × 5 (Nối 4 ô)
              </button>
            </div>
          </div>

          {mode === "bot" && (
            <div>
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Quân cờ của bạn</div>
              <div className="grid grid-cols-2 gap-2">
                {(["X", "O"] as const).map((mark) => (
                  <button
                    key={mark}
                    type="button"
                    onClick={() => setPlayerMark(mark)}
                    className={cn(
                      "cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold transition",
                      playerMark === mark
                        ? "border-brand-600 bg-brand-50 text-brand-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                    )}
                  >
                    Chơi {mark} {mark === "X" ? "(Đi trước)" : "(Đi sau)"}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
            <b>Mẹo nhanh:</b> Ở bàn 3×3 mức <b>Khó</b>, Bot sử dụng thuật toán Minimax Alpha-Beta gần như không thể
            bị đánh bại. Thử bàn <b>5×5 (Nối 4 ô)</b> để tạo nhiều thế gài song song thú vị hơn!
          </div>
        </div>
      </div>
    </div>
  );
}
