import type { BotDifficulty } from "./types";

export type Color = "w" | "b";
export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";

export interface Piece {
  type: PieceType;
  color: Color;
}

export type ChessBoard = (Piece | null)[][];

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  promotion?: PieceType;
  isCastling?: "K" | "Q";
  isEnPassant?: boolean;
}

export interface ChessMoveRecord {
  san: string;
  color: Color;
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
}

export interface ChessState {
  board: ChessBoard;
  turn: Color;
  castling: CastlingRights;
  enPassant: { r: number; c: number } | null;
  halfMoveClock: number;
  fullMoveNumber: number;
  moveHistory: ChessMoveRecord[];
  captured: { w: PieceType[]; b: PieceType[] };
}

export type ChessGameStatus = "playing" | "check" | "checkmate" | "stalemate" | "insufficient";

const FILES = "abcdefgh";

export const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 25, 25, 10, 5, 5],
  [0, 0, 0, 20, 20, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 10, 10, 5, 0, -10],
  [-10, 5, 5, 10, 10, 5, 5, -10],
  [-10, 0, 10, 10, 10, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 5, 0, 0, 0, 0, 5, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 10, 10, 10, 10, 10, 10, 5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 5, 5, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_MID_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

export function opponentOf(c: Color): Color {
  return c === "w" ? "b" : "w";
}

export function cloneChessBoard(board: ChessBoard): ChessBoard {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function createInitialChessState(): ChessState {
  const back: PieceType[] = ["r", "n", "b", "q", "k", "b", "n", "r"];
  const board: ChessBoard = Array.from({ length: 8 }, () => Array<Piece | null>(8).fill(null));
  for (let c = 0; c < 8; c++) {
    board[0][c] = { type: back[c], color: "b" };
    board[1][c] = { type: "p", color: "b" };
    board[6][c] = { type: "p", color: "w" };
    board[7][c] = { type: back[c], color: "w" };
  }
  return {
    board,
    turn: "w",
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    moveHistory: [],
    captured: { w: [], b: [] },
  };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function findKing(board: ChessBoard, color: Color): { r: number; c: number } | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === "k") return { r, c };
    }
  }
  return null;
}

export function isSquareAttacked(board: ChessBoard, r: number, c: number, byColor: Color): boolean {
  // Pawn attacks
  const pawnDir = byColor === "w" ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = r + pawnDir;
    const pc = c + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === byColor && p.type === "p") return true;
    }
  }

  // Knight attacks
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = r + dr;
    const nc = c + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === "n") return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = r + dr;
      const kc = c + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === byColor && p.type === "k") return true;
      }
    }
  }

  // Rook / Queen orthogonal rays
  const orthoDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of orthoDirs) {
    let cr = r + dr;
    let cc = c + dc;
    while (inBounds(cr, cc)) {
      const p = board[cr][cc];
      if (p) {
        if (p.color === byColor && (p.type === "r" || p.type === "q")) return true;
        break;
      }
      cr += dr;
      cc += dc;
    }
  }

  // Bishop / Queen diagonal rays
  const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diagDirs) {
    let cr = r + dr;
    let cc = c + dc;
    while (inBounds(cr, cc)) {
      const p = board[cr][cc];
      if (p) {
        if (p.color === byColor && (p.type === "b" || p.type === "q")) return true;
        break;
      }
      cr += dr;
      cc += dc;
    }
  }

  return false;
}

export function isInCheck(board: ChessBoard, color: Color): boolean {
  const k = findKing(board, color);
  if (!k) return false;
  return isSquareAttacked(board, k.r, k.c, opponentOf(color));
}

function generatePseudoMoves(state: ChessState, onlyR?: number, onlyC?: number): ChessMove[] {
  const { board, turn, castling, enPassant } = state;
  const moves: ChessMove[] = [];
  const opp = opponentOf(turn);

  const rStart = onlyR !== undefined ? onlyR : 0;
  const rEnd = onlyR !== undefined ? onlyR : 7;
  const cStart = onlyC !== undefined ? onlyC : 0;
  const cEnd = onlyC !== undefined ? onlyC : 7;

  for (let r = rStart; r <= rEnd; r++) {
    for (let c = cStart; c <= cEnd; c++) {
      const p = board[r][c];
      if (!p || p.color !== turn) continue;

      if (p.type === "p") {
        const dir = turn === "w" ? -1 : 1;
        const startRow = turn === "w" ? 6 : 1;
        const promoRow = turn === "w" ? 0 : 7;
        const oneR = r + dir;

        if (inBounds(oneR, c) && !board[oneR][c]) {
          if (oneR === promoRow) {
            for (const promo of ["q", "r", "b", "n"] as PieceType[]) {
              moves.push({ fromR: r, fromC: c, toR: oneR, toC: c, promotion: promo });
            }
          } else {
            moves.push({ fromR: r, fromC: c, toR: oneR, toC: c });
            const twoR = r + dir * 2;
            if (r === startRow && inBounds(twoR, c) && !board[twoR][c]) {
              moves.push({ fromR: r, fromC: c, toR: twoR, toC: c });
            }
          }
        }

        for (const dc of [-1, 1]) {
          const capR = r + dir;
          const capC = c + dc;
          if (!inBounds(capR, capC)) continue;
          const target = board[capR][capC];
          if (target && target.color === opp) {
            if (capR === promoRow) {
              for (const promo of ["q", "r", "b", "n"] as PieceType[]) {
                moves.push({ fromR: r, fromC: c, toR: capR, toC: capC, promotion: promo });
              }
            } else {
              moves.push({ fromR: r, fromC: c, toR: capR, toC: capC });
            }
          } else if (enPassant && enPassant.r === capR && enPassant.c === capC) {
            moves.push({ fromR: r, fromC: c, toR: capR, toC: capC, isEnPassant: true });
          }
        }
      } else if (p.type === "n") {
        const offsets = [
          [-2, -1], [-2, 1], [-1, -2], [-1, 2],
          [1, -2], [1, 2], [2, -1], [2, 1],
        ];
        for (const [dr, dc] of offsets) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const target = board[nr][nc];
          if (!target || target.color === opp) {
            moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
          }
        }
      } else if (p.type === "b" || p.type === "r" || p.type === "q") {
        const dirs: [number, number][] = [];
        if (p.type === "b" || p.type === "q") dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        if (p.type === "r" || p.type === "q") dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc)) {
            const target = board[nr][nc];
            if (!target) {
              moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
            } else {
              if (target.color === opp) {
                moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (p.type === "k") {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const target = board[nr][nc];
            if (!target || target.color === opp) {
              moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
            }
          }
        }

        const homeRow = turn === "w" ? 7 : 0;
        if (r === homeRow && c === 4 && !isInCheck(board, turn)) {
          const canShort = turn === "w" ? castling.wK : castling.bK;
          const canLong = turn === "w" ? castling.wQ : castling.bQ;

          if (
            canShort &&
            !board[homeRow][5] &&
            !board[homeRow][6] &&
            board[homeRow][7]?.type === "r" &&
            board[homeRow][7]?.color === turn &&
            !isSquareAttacked(board, homeRow, 5, opp) &&
            !isSquareAttacked(board, homeRow, 6, opp)
          ) {
            moves.push({ fromR: homeRow, fromC: 4, toR: homeRow, toC: 6, isCastling: "K" });
          }

          if (
            canLong &&
            !board[homeRow][3] &&
            !board[homeRow][2] &&
            !board[homeRow][1] &&
            board[homeRow][0]?.type === "r" &&
            board[homeRow][0]?.color === turn &&
            !isSquareAttacked(board, homeRow, 3, opp) &&
            !isSquareAttacked(board, homeRow, 2, opp)
          ) {
            moves.push({ fromR: homeRow, fromC: 4, toR: homeRow, toC: 2, isCastling: "Q" });
          }
        }
      }
    }
  }

  return moves;
}

function applyBoardMoveOnly(board: ChessBoard, move: ChessMove): ChessBoard {
  const next = cloneChessBoard(board);
  const moving = next[move.fromR][move.fromC];
  if (!moving) return next;

  next[move.fromR][move.fromC] = null;
  if (move.isEnPassant) {
    next[move.fromR][move.toC] = null;
  }
  if (move.isCastling === "K") {
    next[move.fromR][5] = next[move.fromR][7];
    next[move.fromR][7] = null;
  } else if (move.isCastling === "Q") {
    next[move.fromR][3] = next[move.fromR][0];
    next[move.fromR][0] = null;
  }
  next[move.toR][move.toC] = move.promotion ? { type: move.promotion, color: moving.color } : moving;
  return next;
}

export function getLegalMoves(state: ChessState, fromR?: number, fromC?: number): ChessMove[] {
  const pseudo = generatePseudoMoves(state, fromR, fromC);
  return pseudo.filter((m) => {
    const nextBoard = applyBoardMoveOnly(state.board, m);
    return !isInCheck(nextBoard, state.turn);
  });
}

function toSquareName(r: number, c: number): string {
  return `${FILES[c]}${8 - r}`;
}

export function applyChessMove(state: ChessState, move: ChessMove, recordSan = true): ChessState {
  const moving = state.board[move.fromR][move.fromC];
  if (!moving) return state;

  const target = state.board[move.toR][move.toC];
  const capturedType = move.isEnPassant ? "p" : target?.type ?? null;
  const nextBoard = applyBoardMoveOnly(state.board, move);

  const nextCastling: CastlingRights = { ...state.castling };
  if (moving.type === "k") {
    if (moving.color === "w") {
      nextCastling.wK = false;
      nextCastling.wQ = false;
    } else {
      nextCastling.bK = false;
      nextCastling.bQ = false;
    }
  }
  if (moving.type === "r") {
    if (move.fromR === 7 && move.fromC === 7) nextCastling.wK = false;
    if (move.fromR === 7 && move.fromC === 0) nextCastling.wQ = false;
    if (move.fromR === 0 && move.fromC === 7) nextCastling.bK = false;
    if (move.fromR === 0 && move.fromC === 0) nextCastling.bQ = false;
  }
  if (target?.type === "r") {
    if (move.toR === 7 && move.toC === 7) nextCastling.wK = false;
    if (move.toR === 7 && move.toC === 0) nextCastling.wQ = false;
    if (move.toR === 0 && move.toC === 7) nextCastling.bK = false;
    if (move.toR === 0 && move.toC === 0) nextCastling.bQ = false;
  }

  let nextEnPassant: { r: number; c: number } | null = null;
  if (moving.type === "p" && Math.abs(move.toR - move.fromR) === 2) {
    nextEnPassant = { r: (move.fromR + move.toR) / 2, c: move.fromC };
  }

  const nextCaptured = {
    w: [...state.captured.w],
    b: [...state.captured.b],
  };
  if (capturedType) {
    nextCaptured[moving.color].push(capturedType);
  }

  const nextTurn = opponentOf(state.turn);
  const nextState: ChessState = {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassant: nextEnPassant,
    halfMoveClock: moving.type === "p" || capturedType ? 0 : state.halfMoveClock + 1,
    fullMoveNumber: state.turn === "b" ? state.fullMoveNumber + 1 : state.fullMoveNumber,
    moveHistory: state.moveHistory,
    captured: nextCaptured,
  };

  if (!recordSan) return nextState;

  let san = "";
  if (move.isCastling === "K") san = "O-O";
  else if (move.isCastling === "Q") san = "O-O-O";
  else {
    const pieceLetter = moving.type === "p" ? "" : moving.type.toUpperCase();
    const captureStr = capturedType ? (moving.type === "p" ? `${FILES[move.fromC]}x` : "x") : "";
    const promoStr = move.promotion ? `=${move.promotion.toUpperCase()}` : "";
    san = `${pieceLetter}${captureStr}${toSquareName(move.toR, move.toC)}${promoStr}`;
  }

  const oppChecked = isInCheck(nextBoard, nextTurn);
  if (oppChecked) {
    const oppMoves = getLegalMoves(nextState);
    san += oppMoves.length === 0 ? "#" : "+";
  }

  return {
    ...nextState,
    moveHistory: [
      ...state.moveHistory,
      {
        san,
        color: state.turn,
        fromR: move.fromR,
        fromC: move.fromC,
        toR: move.toR,
        toC: move.toC,
      },
    ],
  };
}

function hasInsufficientMaterial(board: ChessBoard): boolean {
  const pieces: { color: Color; type: PieceType; r: number; c: number }[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type !== "k") pieces.push({ ...p, r, c });
    }
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0].type === "n" || pieces[0].type === "b")) return true;
  if (
    pieces.length === 2 &&
    pieces[0].type === "b" &&
    pieces[1].type === "b" &&
    (pieces[0].r + pieces[0].c) % 2 === (pieces[1].r + pieces[1].c) % 2
  ) {
    return true;
  }
  return false;
}

export function getGameStatus(state: ChessState): ChessGameStatus {
  const legal = getLegalMoves(state);
  const inCheck = isInCheck(state.board, state.turn);
  if (legal.length === 0) {
    return inCheck ? "checkmate" : "stalemate";
  }
  if (hasInsufficientMaterial(state.board)) return "insufficient";
  return inCheck ? "check" : "playing";
}

function getPstBonus(type: PieceType, color: Color, r: number, c: number): number {
  const row = color === "w" ? r : 7 - r;
  switch (type) {
    case "p": return PAWN_PST[row][c];
    case "n": return KNIGHT_PST[row][c];
    case "b": return BISHOP_PST[row][c];
    case "r": return ROOK_PST[row][c];
    case "q": return QUEEN_PST[row][c];
    case "k": return KING_MID_PST[row][c];
  }
}

function evaluateBoardForWhite(board: ChessBoard): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const val = PIECE_VALUES[p.type] + getPstBonus(p.type, p.color, r, c);
      score += p.color === "w" ? val : -val;
    }
  }
  return score;
}

function orderMoves(board: ChessBoard, moves: ChessMove[]): ChessMove[] {
  return [...moves].sort((a, b) => {
    let scoreA = 0;
    let scoreB = 0;
    const capA = board[a.toR][a.toC];
    const capB = board[b.toR][b.toC];
    const srcA = board[a.fromR][a.fromC];
    const srcB = board[b.fromR][b.fromC];
    if (capA && srcA) scoreA += PIECE_VALUES[capA.type] * 10 - PIECE_VALUES[srcA.type];
    if (capB && srcB) scoreB += PIECE_VALUES[capB.type] * 10 - PIECE_VALUES[srcB.type];
    if (a.promotion) scoreA += PIECE_VALUES[a.promotion];
    if (b.promotion) scoreB += PIECE_VALUES[b.promotion];
    if (a.isCastling) scoreA += 60;
    if (b.isCastling) scoreB += 60;
    return scoreB - scoreA;
  });
}

function minimax(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
): number {
  const legal = getLegalMoves(state);
  if (legal.length === 0) {
    if (isInCheck(state.board, state.turn)) {
      return maximizingWhite ? -50000 - depth : 50000 + depth;
    }
    return 0;
  }
  if (depth === 0) {
    return evaluateBoardForWhite(state.board);
  }

  const ordered = orderMoves(state.board, legal);
  if (maximizingWhite) {
    let maxEval = -Infinity;
    for (const mv of ordered) {
      const next = applyChessMove(state, mv, false);
      const ev = minimax(next, depth - 1, alpha, beta, false);
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  }

  let minEval = Infinity;
  for (const mv of ordered) {
    const next = applyChessMove(state, mv, false);
    const ev = minimax(next, depth - 1, alpha, beta, true);
    if (ev < minEval) minEval = ev;
    if (ev < beta) beta = ev;
    if (beta <= alpha) break;
  }
  return minEval;
}

export function pickBestChessMove(state: ChessState, difficulty: BotDifficulty): ChessMove | null {
  const legal = getLegalMoves(state);
  if (legal.length === 0) return null;

  const depth = difficulty === "easy" ? 1 : difficulty === "medium" ? 2 : 3;
  const maximizingWhite = state.turn === "w";
  const ordered = orderMoves(state.board, legal);

  let bestMove = ordered[0];
  let bestScore = maximizingWhite ? -Infinity : Infinity;
  let alpha = -Infinity;
  let beta = Infinity;

  for (const mv of ordered) {
    const next = applyChessMove(state, mv, false);
    let score = minimax(next, depth - 1, alpha, beta, !maximizingWhite);
    if (difficulty === "easy") {
      score += (Math.random() - 0.5) * 90;
    } else if (difficulty === "medium") {
      score += (Math.random() - 0.5) * 14;
    }

    if (maximizingWhite) {
      if (score > bestScore) {
        bestScore = score;
        bestMove = mv;
      }
      if (score > alpha) alpha = score;
    } else {
      if (score < bestScore) {
        bestScore = score;
        bestMove = mv;
      }
      if (score < beta) beta = score;
    }
  }

  return bestMove;
}
