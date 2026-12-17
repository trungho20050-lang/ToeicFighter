"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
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
  type Piece,
} from "./chessEngine";
import { ChessPieceSvg } from "./ChessPieces";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

const PROMO_NAMES: Record<"q" | "r" | "b" | "n", string> = {
  q: "Hậu",
  r: "Xe",
  b: "Tượng",
  n: "Mã",
};

const CAPTURE_SPARKS = [
  { sx: "26px", sy: "-10px" },
  { sx: "14px", sy: "-24px" },
  { sx: "-16px", sy: "-22px" },
  { sx: "-26px", sy: "8px" },
  { sx: "-12px", sy: "24px" },
  { sx: "20px", sy: "20px" },
];

interface MoveFx {
  id: number;
  piece: Piece;
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  rookMove?: { piece: Piece; fromR: number; fromC: number; toR: number; toC: number } | null;
  capturedPiece?: Piece | null;
  capturedR?: number;
  capturedC?: number;
  isCapture: boolean;
  heavyImpact: boolean;
}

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
  const [moveFx, setMoveFx] = useState<MoveFx | null>(null);
  const [gliding, setGliding] = useState(false);
  const [shakeMode, setShakeMode] = useState<"none" | "light" | "heavy">("none");

  const fxIdRef = useRef(0);
  const glideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shakeDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);

  const clearFxTimers = useCallback(() => {
    if (glideTimerRef.current) clearTimeout(glideTimerRef.current);
    if (fxTimerRef.current) clearTimeout(fxTimerRef.current);
    if (shakeDelayTimerRef.current) clearTimeout(shakeDelayTimerRef.current);
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
  }, []);

  useEffect(() => clearFxTimers, [clearFxTimers]);

  const commitMove = useCallback(
    (currentState: ChessState, mv: ChessMove) => {
      const movingPiece = currentState.board[mv.fromR][mv.fromC];
      if (!movingPiece) return;

      const oppColor: Color = movingPiece.color === "w" ? "b" : "w";
      const capturedPiece = mv.isEnPassant
        ? ({ type: "p", color: oppColor } as Piece)
        : currentState.board[mv.toR][mv.toC];
      const capturedR = mv.isEnPassant ? mv.fromR : mv.toR;
      const capturedC = mv.toC;
      const isCapture = Boolean(capturedPiece);

      let rookMove: MoveFx["rookMove"] = null;
      if (mv.isCastling === "K") {
        const rook = currentState.board[mv.fromR][7];
        if (rook) rookMove = { piece: rook, fromR: mv.fromR, fromC: 7, toR: mv.fromR, toC: 5 };
      } else if (mv.isCastling === "Q") {
        const rook = currentState.board[mv.fromR][0];
        if (rook) rookMove = { piece: rook, fromR: mv.fromR, fromC: 0, toR: mv.fromR, toC: 3 };
      }

      const nextState = applyChessMove(currentState, mv, true);
      const arrivedPiece: Piece = mv.promotion
        ? { type: mv.promotion, color: movingPiece.color }
        : movingPiece;
      const checksOpp = isInCheck(nextState.board, nextState.turn);
      const heavyImpact =
        capturedPiece?.type === "q" || capturedPiece?.type === "r" || checksOpp;

      clearFxTimers();
      fxIdRef.current += 1;
      const fxId = fxIdRef.current;

      setHistory((prev) => [...prev, nextState]);
      setSelected(null);
      setPendingPromo(null);
      setMoveFx({
        id: fxId,
        piece: arrivedPiece,
        fromR: mv.fromR,
        fromC: mv.fromC,
        toR: mv.toR,
        toC: mv.toC,
        rookMove,
        capturedPiece,
        capturedR,
        capturedC,
        isCapture,
        heavyImpact,
      });
      setGliding(true);

      if (isCapture || heavyImpact) {
        const targetShake = heavyImpact ? "heavy" : "light";
        setShakeMode("none");
        shakeDelayTimerRef.current = setTimeout(() => {
          rafRef.current = requestAnimationFrame(() => {
            setShakeMode(targetShake);
          });
        }, 105);
        shakeTimerRef.current = setTimeout(() => setShakeMode("none"), 415);
      } else {
        setShakeMode("none");
      }

      glideTimerRef.current = setTimeout(() => setGliding(false), 190);
      fxTimerRef.current = setTimeout(() => setMoveFx(null), 430);
    },
    [clearFxTimers],
  );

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
    clearFxTimers();
    setMoveFx(null);
    setGliding(false);
    setShakeMode("none");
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
        commitMove(state, move);
      }
    }, 380);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isBotTurn, state, difficulty, commitMove]);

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
        commitMove(state, matching[0]);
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
    clearFxTimers();
    setMoveFx(null);
    setGliding(false);
    setShakeMode("none");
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
  const dispRow = (r: number) => (isFlipped ? 7 - r : r);
  const dispCol = (c: number) => (isFlipped ? 7 - c : c);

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
        <div
          className={cn(
            "relative w-full max-w-[464px] rounded-xl border-2 border-slate-800 shadow-md",
            shakeMode === "heavy"
              ? "animate-chess-shake-heavy"
              : shakeMode === "light"
                ? "animate-chess-shake"
                : undefined,
          )}
        >
          <div className="grid grid-cols-8 overflow-hidden rounded-[10px]">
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
                const hideDuringGlide =
                  gliding &&
                  moveFx &&
                  ((moveFx.toR === r && moveFx.toC === c) ||
                    (moveFx.rookMove && moveFx.rookMove.toR === r && moveFx.rookMove.toC === c));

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
                        className={cn(
                          "h-[82%] w-[82%] drop-shadow-sm transition-transform duration-150",
                          isSelected && "-translate-y-0.5 scale-110 drop-shadow-md",
                          hideDuringGlide && "opacity-0",
                        )}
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

          {/* Smooth Move & Capture VFX Overlay */}
          {moveFx && (
            <div key={moveFx.id} className="pointer-events-none absolute inset-0 z-20 overflow-visible">
              {/* Vanishing captured piece */}
              {moveFx.capturedPiece && moveFx.capturedR !== undefined && moveFx.capturedC !== undefined && (
                <div
                  className="absolute flex items-center justify-center"
                  style={{
                    left: `${dispCol(moveFx.capturedC) * 12.5}%`,
                    top: `${dispRow(moveFx.capturedR) * 12.5}%`,
                    width: "12.5%",
                    height: "12.5%",
                  }}
                >
                  <ChessPieceSvg
                    type={moveFx.capturedPiece.type}
                    color={moveFx.capturedPiece.color}
                    className="animate-chess-captured h-[82%] w-[82%]"
                  />
                </div>
              )}

              {/* Capture shockwave & sparks */}
              {moveFx.isCapture && (
                <div
                  className="absolute flex items-center justify-center"
                  style={{
                    left: `${dispCol(moveFx.toC) * 12.5}%`,
                    top: `${dispRow(moveFx.toR) * 12.5}%`,
                    width: "12.5%",
                    height: "12.5%",
                  }}
                >
                  <span
                    className={cn(
                      "animate-chess-ring absolute inset-1 rounded-full border-[3px]",
                      moveFx.heavyImpact ? "border-rose-500" : "border-accent-500",
                    )}
                  />
                  {CAPTURE_SPARKS.map((sp, idx) => (
                    <span
                      key={idx}
                      className={cn(
                        "animate-chess-spark absolute h-2 w-2 rounded-full",
                        idx % 2 === 0 ? "bg-accent-500" : "bg-rose-500",
                      )}
                      style={{ "--sx": sp.sx, "--sy": sp.sy } as CSSProperties}
                    />
                  ))}
                </div>
              )}

              {/* Gliding moving piece */}
              {gliding && (
                <div
                  className="animate-chess-glide absolute flex items-center justify-center"
                  style={
                    {
                      left: `${dispCol(moveFx.toC) * 12.5}%`,
                      top: `${dispRow(moveFx.toR) * 12.5}%`,
                      width: "12.5%",
                      height: "12.5%",
                      "--from-x": `${(dispCol(moveFx.fromC) - dispCol(moveFx.toC)) * 100}%`,
                      "--from-y": `${(dispRow(moveFx.fromR) - dispRow(moveFx.toR)) * 100}%`,
                    } as CSSProperties
                  }
                >
                  <div className="animate-chess-settle flex h-[82%] w-[82%] items-center justify-center">
                    <ChessPieceSvg
                      type={moveFx.piece.type}
                      color={moveFx.piece.color}
                      className="h-full w-full drop-shadow-md"
                    />
                  </div>
                </div>
              )}

              {/* Gliding castling rook */}
              {gliding && moveFx.rookMove && (
                <div
                  className="animate-chess-glide absolute flex items-center justify-center"
                  style={
                    {
                      left: `${dispCol(moveFx.rookMove.toC) * 12.5}%`,
                      top: `${dispRow(moveFx.rookMove.toR) * 12.5}%`,
                      width: "12.5%",
                      height: "12.5%",
                      "--from-x": `${(dispCol(moveFx.rookMove.fromC) - dispCol(moveFx.rookMove.toC)) * 100}%`,
                      "--from-y": `${(dispRow(moveFx.rookMove.fromR) - dispRow(moveFx.rookMove.toR)) * 100}%`,
                    } as CSSProperties
                  }
                >
                  <div className="animate-chess-settle flex h-[82%] w-[82%] items-center justify-center">
                    <ChessPieceSvg
                      type={moveFx.rookMove.piece.type}
                      color={moveFx.rookMove.piece.color}
                      className="h-full w-full drop-shadow-md"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Promotion Picker Overlay */}
          {pendingPromo && (
            <div className="absolute inset-0 z-30 flex items-center justify-center rounded-[10px] bg-slate-900/60 p-4">
              <div className="w-full max-w-xs rounded-2xl bg-white p-4 text-center shadow-xl">
                <div className="mb-3 text-sm font-bold text-slate-900">Chọn quân phong cấp</div>
                <div className="grid grid-cols-4 gap-2">
                  {pendingPromo.map((mv) => {
                    const promo = (mv.promotion || "q") as "q" | "r" | "b" | "n";
                    return (
                      <button
                        key={promo}
                        type="button"
                        onClick={() => commitMove(state, mv)}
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
