"use client";
import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Undo2, RefreshCw, Trophy, Cpu, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BotDifficulty, GameMode } from "./types";
import {
  PIECE_VALUES,
  applyChessMove,
  createInitialChessState,
  getGameStatus,
  getLegalMoves,
  isInCheck,
  pickBestChessMove,
  type ChessMove,
  type ChessState,
  type Color,
} from "./chessEngine";
import { ChessPieceSvg } from "./ChessPieces";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

const PROMO_NAMES: Record<"q" | "r" | "b" | "n", string> = {
  q: "Hậu",
  r: "Xe",
  b: "Tượng",
  n: "Mã",
};

export function ChessGame({
  mode,
  difficulty,
}: {
  mode: GameMode;
  difficulty: BotDifficulty;
}) {
  const [history, setHistory] = useState<ChessState[]>(() => [createInitialChessState()]);
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [playerColor, setPlayerColor] = useState<Color>("w");
  const [manualFlip, setManualFlip] = useState(false);
  const [autoFlipPvp, setAutoFlipPvp] = useState(false);
  const [pendingPromo, setPendingPromo] = useState<ChessMove[] | null>(null);

  const state = history[history.length - 1];
  const status = useMemo(() => getGameStatus(state), [state]);
  const gameEnded = status === "checkmate" || status === "stalemate" || status === "insufficient";
  const isBotTurn = mode === "bot" && !gameEnded && state.turn !== playerColor;
  const lastMove = state.moveHistory[state.moveHistory.length - 1] ?? null;

  const isFlipped = useMemo(() => {
    if (mode === "bot") {
      return playerColor === "b" ? !manualFlip : manualFlip;
    }
    if (autoFlipPvp) {
      return state.turn === "b";
    }
    return manualFlip;
  }, [mode, playerColor, manualFlip, autoFlipPvp, state.turn]);

  const legalForSelected = useMemo(() => {
    if (!selected || isBotTurn || gameEnded) return [];
    return getLegalMoves(state, selected.r, selected.c);
  }, [selected, state, isBotTurn, gameEnded]);

  const resetGame = (nextPlayerColor: Color = playerColor) => {
    setPlayerColor(nextPlayerColor);
    setHistory([createInitialChessState()]);
    setSelected(null);
    setPendingPromo(null);
  };

  useEffect(() => {
    resetGame(playerColor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Bot thinking turn
  useEffect(() => {
    if (!isBotTurn) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      const move = pickBestChessMove(state, difficulty);
      if (move && !cancelled) {
        const next = applyChessMove(state, move, true);
        setHistory((prev) => [...prev, next]);
        setSelected(null);
      }
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isBotTurn, state, difficulty]);

  const handleSquareClick = (r: number, c: number) => {
    if (gameEnded || isBotTurn || pendingPromo) return;

    if (selected) {
      if (selected.r === r && selected.c === c) {
        setSelected(null);
        return;
      }

      const matching = legalForSelected.filter((m) => m.toR === r && m.toC === c);
      if (matching.length > 0) {
        if (matching.length > 1 && matching[0].promotion) {
          setPendingPromo(matching);
          return;
        }
        setHistory((prev) => [...prev, applyChessMove(state, matching[0], true)]);
        setSelected(null);
        return;
      }
    }

    const piece = state.board[r][c];
    if (piece && piece.color === state.turn) {
      setSelected({ r, c });
    } else {
      setSelected(null);
    }
  };

  const handleUndo = () => {
    if (history.length <= 1 || isBotTurn) return;
    setPendingPromo(null);
    setSelected(null);
    if (mode === "bot" && state.turn === playerColor && history.length >= 3) {
      setHistory((prev) => prev.slice(0, prev.length - 2));
    } else {
      setHistory((prev) => prev.slice(0, prev.length - 1));
    }
  };

  const materialScore = useMemo(() => {
    const whiteCap = state.captured.w.reduce((s, t) => s + PIECE_VALUES[t], 0);
    const blackCap = state.captured.b.reduce((s, t) => s + PIECE_VALUES[t], 0);
    return Math.round((whiteCap - blackCap) / 100);
  }, [state.captured]);

  const whiteKingChecked = isInCheck(state.board, "w");
  const blackKingChecked = isInCheck(state.board, "b");

  const displayRows = isFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const displayCols = isFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const movePairs: { num: number; w?: string; b?: string }[] = [];
  for (let i = 0; i < state.moveHistory.length; i += 2) {
    movePairs.push({
      num: Math.floor(i / 2) + 1,
      w: state.moveHistory[i]?.san,
      b: state.moveHistory[i + 1]?.san,
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Chessboard */}
      <div className="card relative flex flex-col items-center p-4 sm:p-5 lg:col-span-7">
        {/* Status Banner */}
        <div
          className={cn(
            "mb-4 flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold sm:text-sm",
            status === "checkmate"
              ? "border-accent-300 bg-accent-50 text-accent-800"
              : status === "check"
                ? "border-rose-300 bg-rose-50 text-rose-700"
                : gameEnded
                  ? "border-slate-300 bg-slate-100 text-slate-800"
                  : "border-slate-200 bg-slate-50 text-slate-800",
          )}
        >
          <span className="inline-flex items-center gap-2">
            {status === "checkmate" ? (
              <>
                <Trophy className="h-4 w-4 text-accent-600" aria-hidden="true" />
                Chiếu hết! {state.turn === "w" ? "Quân Đen" : "Quân Trắng"} thắng!
              </>
            ) : status === "stalemate" ? (
              "Hòa cờ (Hết nước đi hợp lệ)!"
            ) : status === "insufficient" ? (
              "Hòa cờ (Không đủ lực lượng chiếu hết)!"
            ) : isBotTurn ? (
              "Bot đang suy nghĩ nước đi…"
            ) : (
              <span>
                Lượt:{" "}
                <strong className={state.turn === "w" ? "text-brand-700" : "text-slate-900"}>
                  {state.turn === "w" ? "Quân Trắng" : "Quân Đen"}
                </strong>
                {status === "check" ? " · Đang bị chiếu!" : ""}
              </span>
            )}
          </span>
          <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-slate-500">
            Nước #{state.fullMoveNumber}
          </span>
        </div>

        {/* Captured by Black */}
        <div className="mb-2 flex min-h-[26px] w-full max-w-[464px] items-center justify-between text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-0.5">
            {state.captured.b.map((t, i) => (
              <ChessPieceSvg key={`cb-${i}`} type={t} color="w" className="h-5 w-5" />
            ))}
          </div>
          {materialScore < 0 && <span className="font-mono font-bold text-slate-700">+{Math.abs(materialScore)}</span>}
        </div>

        {/* 8x8 Board */}
        <div className="relative w-full max-w-[464px] overflow-hidden rounded-xl border-2 border-slate-800 shadow-md">
          <div className="grid grid-cols-8">
            {displayRows.map((r) =>
              displayCols.map((c) => {
                const piece = state.board[r][c];
                const isDarkSquare = (r + c) % 2 === 1;
                const isSelected = selected?.r === r && selected?.c === c;
                const isLegalTarget = legalForSelected.some((m) => m.toR === r && m.toC === c);
                const isLastSquare =
                  lastMove &&
                  ((lastMove.fromR === r && lastMove.fromC === c) || (lastMove.toR === r && lastMove.toC === c));
                const isCheckedKing =
                  piece?.type === "k" &&
                  ((piece.color === "w" && whiteKingChecked) || (piece.color === "b" && blackKingChecked));

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleSquareClick(r, c)}
                    aria-label={`${FILES[c]}${8 - r}`}
                    className={cn(
                      "relative flex aspect-square w-full items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500",
                      isDarkSquare ? "bg-[#0f766e]/25" : "bg-[#f8fafc]",
                      isLastSquare && "bg-amber-200/70",
                      isSelected && "bg-brand-300/80 ring-2 ring-inset ring-brand-700",
                      isCheckedKing && "bg-rose-400/75 ring-2 ring-inset ring-rose-700",
                    )}
                  >
                    {/* Coordinates on edges */}
                    {c === displayCols[0] && (
                      <span className="pointer-events-none absolute left-0.5 top-0.5 text-[9px] font-bold text-slate-500">
                        {8 - r}
                      </span>
                    )}
                    {r === displayRows[7] && (
                      <span className="pointer-events-none absolute bottom-0.5 right-1 text-[9px] font-bold text-slate-500">
                        {FILES[c]}
                      </span>
                    )}

                    {/* Piece */}
                    {piece && (
                      <ChessPieceSvg
                        type={piece.type}
                        color={piece.color}
                        className="h-[82%] w-[82%] drop-shadow-sm"
                      />
                    )}

                    {/* Legal move indicator */}
                    {isLegalTarget && !piece && (
                      <span className="pointer-events-none h-3 w-3 rounded-full bg-brand-600/55" />
                    )}
                    {isLegalTarget && piece && (
                      <span className="pointer-events-none absolute inset-1 rounded-full border-[3px] border-brand-600/70" />
                    )}
                  </button>
                );
              }),
            )}
          </div>

          {/* Promotion Picker Overlay */}
          {pendingPromo && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/60 p-4">
              <div className="w-full max-w-xs rounded-2xl bg-white p-4 text-center shadow-xl">
                <div className="mb-3 text-sm font-bold text-slate-900">Chọn quân phong cấp</div>
                <div className="grid grid-cols-4 gap-2">
                  {pendingPromo.map((mv) => {
                    const promo = (mv.promotion || "q") as "q" | "r" | "b" | "n";
                    return (
                      <button
                        key={promo}
                        type="button"
                        onClick={() => {
                          setHistory((prev) => [...prev, applyChessMove(state, mv, true)]);
                          setSelected(null);
                          setPendingPromo(null);
                        }}
                        className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-slate-200 p-2 hover:border-brand-500 hover:bg-brand-50"
                      >
                        <ChessPieceSvg type={promo} color={state.turn} className="h-9 w-9" />
                        <span className="text-[11px] font-bold text-slate-700">{PROMO_NAMES[promo]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Captured by White */}
        <div className="mt-2 flex min-h-[26px] w-full max-w-[464px] items-center justify-between text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-0.5">
            {state.captured.w.map((t, i) => (
              <ChessPieceSvg key={`cw-${i}`} type={t} color="b" className="h-5 w-5" />
            ))}
          </div>
          {materialScore > 0 && <span className="font-mono font-bold text-brand-700">+{materialScore}</span>}
        </div>

        {/* Action Buttons */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length <= 1 || isBotTurn}
            className="btn-secondary py-2 text-xs disabled:opacity-50"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" /> Đi lại
          </button>
          <button
            type="button"
            onClick={() => setManualFlip((f) => !f)}
            className="btn-secondary py-2 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Xoay bàn cờ
          </button>
          <button type="button" onClick={() => resetGame(playerColor)} className="btn-primary py-2 text-xs">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Ván mới
          </button>
        </div>
      </div>

      {/* Right: Settings & Move Log */}
      <div className="space-y-4 lg:col-span-5">
        <div className="card space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">Thiết lập bàn cờ</h3>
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

          {mode === "bot" ? (
            <div>
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Chọn phe thi đấu</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => resetGame("w")}
                  className={cn(
                    "cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold transition",
                    playerColor === "w"
                      ? "border-brand-600 bg-brand-50 text-brand-700"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                  )}
                >
                  Quân Trắng (Đi trước)
                </button>
                <button
                  type="button"
                  onClick={() => resetGame("b")}
                  className={cn(
                    "cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold transition",
                    playerColor === "b"
                      ? "border-brand-600 bg-brand-50 text-brand-700"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                  )}
                >
                  Quân Đen (Đi sau)
                </button>
              </div>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
              <span>Tự xoay bàn cờ sau mỗi nước đi</span>
              <input
                type="checkbox"
                checked={autoFlipPvp}
                onChange={(e) => setAutoFlipPvp(e.target.checked)}
                className="h-4 w-4 accent-brand-600"
              />
            </label>
          )}
        </div>

        {/* Move History */}
        <div className="card flex flex-col p-5">
          <h3 className="mb-3 font-display text-sm font-bold text-slate-900">Biên bản nước đi</h3>
          {movePairs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
              Chưa có nước đi nào. Chọn quân cờ để bắt đầu ván đấu!
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 border-b border-slate-200 bg-white text-slate-500">
                  <tr>
                    <th className="w-10 px-3 py-2">#</th>
                    <th className="px-3 py-2">Trắng</th>
                    <th className="px-3 py-2">Đen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 font-mono">
                  {movePairs.map((pair) => (
                    <tr key={pair.num}>
                      <td className="px-3 py-1.5 text-slate-400">{pair.num}.</td>
                      <td className="px-3 py-1.5 font-semibold text-slate-800">{pair.w || ""}</td>
                      <td className="px-3 py-1.5 font-semibold text-slate-800">{pair.b || ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
