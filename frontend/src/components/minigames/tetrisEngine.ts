import type { BotDifficulty } from "./types";

export const BOARD_COLS = 10;
export const BOARD_ROWS = 20;

export type PieceSetMode = "extended" | "classic";

export type TetrominoType =
  | "I"
  | "O"
  | "T"
  | "S"
  | "Z"
  | "J"
  | "L"
  | "PLUS"
  | "U"
  | "BIG_L"
  | "I5"
  | "DOT"
  | "MINI_L";

export type CellValue = TetrominoType | "G" | null;
export type TetrisBoard = CellValue[][];

export interface ActivePiece {
  type: TetrominoType;
  matrix: number[][];
  x: number;
  y: number;
  rot: number;
}

export interface ClearBurstEvent {
  id: number;
  rows: number[];
  rowColors: (string | null)[][];
  count: number;
  combo: number;
  backToBack: boolean;
  garbageSent: number;
  label: string;
}

export interface TetrisState {
  pieceSet: PieceSetMode;
  board: TetrisBoard;
  active: ActivePiece;
  queue: TetrominoType[];
  bag: TetrominoType[];
  hold: TetrominoType | null;
  holdUsed: boolean;
  score: number;
  lines: number;
  level: number;
  combo: number;
  backToBack: boolean;
  gameOver: boolean;
  lastCleared: number;
  lastClear: ClearBurstEvent | null;
  eventSeq: number;
}

export const PIECE_COLORS: Record<TetrominoType | "G", string> = {
  I: "#06b6d4",
  O: "#eab308",
  T: "#8b5cf6",
  S: "#10b981",
  Z: "#ef4444",
  J: "#3b82f6",
  L: "#f97316",
  PLUS: "#d946ef",
  U: "#ec4899",
  BIG_L: "#f59e0b",
  I5: "#0ea5e9",
  DOT: "#facc15",
  MINI_L: "#84cc16",
  G: "#64748b",
};

export const SHAPES: Record<TetrominoType, number[][]> = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
  PLUS: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 1, 0],
  ],
  U: [
    [1, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
  BIG_L: [
    [1, 0, 0],
    [1, 0, 0],
    [1, 1, 1],
  ],
  I5: [
    [0, 0, 0, 0, 0],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
  ],
  DOT: [[1]],
  MINI_L: [
    [1, 0],
    [1, 1],
  ],
};

const CLASSIC_TYPES: TetrominoType[] = ["I", "O", "T", "S", "Z", "J", "L"];
const EXTENDED_TYPES: TetrominoType[] = [
  "I",
  "O",
  "T",
  "S",
  "Z",
  "J",
  "L",
  "PLUS",
  "U",
  "BIG_L",
  "I5",
  "DOT",
  "MINI_L",
];

export function createEmptyBoard(): TetrisBoard {
  return Array.from({ length: BOARD_ROWS }, () => Array<CellValue>(BOARD_COLS).fill(null));
}

export function cloneBoard(board: TetrisBoard): TetrisBoard {
  return board.map((row) => [...row]);
}

function shuffleBag(pieceSet: PieceSetMode): TetrominoType[] {
  const arr = [...(pieceSet === "extended" ? EXTENDED_TYPES : CLASSIC_TYPES)];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function fillQueue(
  existingQueue: TetrominoType[],
  existingBag: TetrominoType[],
  pieceSet: PieceSetMode,
  minSize = 4,
): { queue: TetrominoType[]; bag: TetrominoType[] } {
  const queue = [...existingQueue];
  let bag = existingBag.length > 0 ? [...existingBag] : shuffleBag(pieceSet);
  while (queue.length < minSize) {
    if (bag.length === 0) bag = shuffleBag(pieceSet);
    queue.push(bag.pop()!);
  }
  return { queue, bag };
}

export function rotateMatrixCW(matrix: number[][]): number[][] {
  const n = matrix.length;
  const res = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      res[c][n - 1 - r] = matrix[r][c];
    }
  }
  return res;
}

function spawnPiece(type: TetrominoType): ActivePiece {
  const matrix = SHAPES[type].map((r) => [...r]);
  const x = Math.floor((BOARD_COLS - matrix[0].length) / 2);
  const hasEmptyTop = matrix[0].every((v) => v === 0);
  return { type, matrix, x, y: hasEmptyTop ? -1 : 0, rot: 0 };
}

export function canPlace(board: TetrisBoard, matrix: number[][], offsetX: number, offsetY: number): boolean {
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const nx = offsetX + c;
      const ny = offsetY + r;
      if (nx < 0 || nx >= BOARD_COLS || ny >= BOARD_ROWS) return false;
      if (ny >= 0 && board[ny][nx] !== null) return false;
    }
  }
  return true;
}

export function createInitialTetrisState(pieceSet: PieceSetMode = "extended"): TetrisState {
  const firstBag = shuffleBag(pieceSet);
  const firstType = firstBag.pop()!;
  const filled = fillQueue([], firstBag, pieceSet, 4);
  return {
    pieceSet,
    board: createEmptyBoard(),
    active: spawnPiece(firstType),
    queue: filled.queue,
    bag: filled.bag,
    hold: null,
    holdUsed: false,
    score: 0,
    lines: 0,
    level: 1,
    combo: 0,
    backToBack: false,
    gameOver: false,
    lastCleared: 0,
    lastClear: null,
    eventSeq: 0,
  };
}

export function movePiece(state: TetrisState, dx: number, dy: number): TetrisState {
  if (state.gameOver) return state;
  const { active, board } = state;
  if (!canPlace(board, active.matrix, active.x + dx, active.y + dy)) {
    return state;
  }
  return {
    ...state,
    active: { ...active, x: active.x + dx, y: active.y + dy },
  };
}

export function rotatePiece(state: TetrisState): TetrisState {
  if (state.gameOver || state.active.type === "O" || state.active.type === "DOT" || state.active.type === "PLUS") {
    return state;
  }
  const rotated = rotateMatrixCW(state.active.matrix);
  const kicks = [
    [0, 0],
    [-1, 0],
    [1, 0],
    [-2, 0],
    [2, 0],
    [0, -1],
    [-1, -1],
    [1, -1],
    [0, -2],
  ];
  for (const [kx, ky] of kicks) {
    if (canPlace(state.board, rotated, state.active.x + kx, state.active.y + ky)) {
      return {
        ...state,
        active: {
          ...state.active,
          matrix: rotated,
          x: state.active.x + kx,
          y: state.active.y + ky,
          rot: (state.active.rot + 1) % 4,
        },
      };
    }
  }
  return state;
}

export function holdActivePiece(state: TetrisState): TetrisState {
  if (state.gameOver || state.holdUsed) return state;
  const currentType = state.active.type;
  if (state.hold) {
    const swapped = spawnPiece(state.hold);
    if (!canPlace(state.board, swapped.matrix, swapped.x, swapped.y)) {
      return state;
    }
    return {
      ...state,
      active: swapped,
      hold: currentType,
      holdUsed: true,
    };
  }

  const [nextType, ...restQueue] = state.queue;
  const filled = fillQueue(restQueue, state.bag, state.pieceSet, 4);
  const spawned = spawnPiece(nextType);
  if (!canPlace(state.board, spawned.matrix, spawned.x, spawned.y)) {
    return state;
  }
  return {
    ...state,
    active: spawned,
    queue: filled.queue,
    bag: filled.bag,
    hold: currentType,
    holdUsed: true,
  };
}

export function computeGhostY(board: TetrisBoard, active: ActivePiece): number {
  let y = active.y;
  while (canPlace(board, active.matrix, active.x, y + 1)) {
    y++;
  }
  return y;
}

export function garbageForClear(cleared: number, combo: number): number {
  let base = 0;
  if (cleared === 2) base = 1;
  else if (cleared === 3) base = 2;
  else if (cleared === 4) base = 4;
  else if (cleared >= 5) base = 6;
  if (cleared >= 1 && combo >= 4) base += 2;
  else if (cleared >= 1 && combo >= 2) base += 1;
  return base;
}

export function lockPieceAndClearLines(
  board: TetrisBoard,
  active: ActivePiece,
): {
  board: TetrisBoard;
  cleared: number;
  clearedRows: number[];
  clearedRowColors: (string | null)[][];
} {
  const nextBoard = cloneBoard(board);
  for (let r = 0; r < active.matrix.length; r++) {
    for (let c = 0; c < active.matrix[r].length; c++) {
      if (!active.matrix[r][c]) continue;
      const nx = active.x + c;
      const ny = active.y + r;
      if (ny >= 0 && ny < BOARD_ROWS && nx >= 0 && nx < BOARD_COLS) {
        nextBoard[ny][nx] = active.type;
      }
    }
  }

  const clearedRows: number[] = [];
  const clearedRowColors: (string | null)[][] = [];
  const remaining: TetrisBoard = [];

  for (let r = 0; r < BOARD_ROWS; r++) {
    if (nextBoard[r].every((cell) => cell !== null)) {
      clearedRows.push(r);
      clearedRowColors.push(nextBoard[r].map((cell) => (cell ? PIECE_COLORS[cell] : null)));
    } else {
      remaining.push(nextBoard[r]);
    }
  }

  const cleared = clearedRows.length;
  while (remaining.length < BOARD_ROWS) {
    remaining.unshift(Array<CellValue>(BOARD_COLS).fill(null));
  }
  return { board: remaining, cleared, clearedRows, clearedRowColors };
}

function buildClearLabel(cleared: number, combo: number, b2b: boolean): string {
  const base =
    cleared >= 5
      ? "PENTRIS!!!"
      : cleared === 4
        ? "TETRIS!!"
        : cleared === 3
          ? "TRIPLE!!"
          : cleared === 2
            ? "DOUBLE!"
            : "CLEAR";
  const parts: string[] = [];
  if (b2b && cleared >= 4) parts.push("B2B");
  parts.push(base);
  if (combo >= 2) parts.push(`COMBO x${combo}`);
  return parts.join(" · ");
}

function finalizeLock(
  state: TetrisState,
  lockedBoard: TetrisBoard,
  cleared: number,
  clearedRows: number[],
  clearedRowColors: (string | null)[][],
  dropBonus: number,
): { nextState: TetrisState; garbageSent: number } {
  const nextCombo = cleared > 0 ? state.combo + 1 : 0;
  const isQuadOrMore = cleared >= 4;
  const isB2B = cleared > 0 ? isQuadOrMore && state.backToBack : state.backToBack;
  const nextBackToBack = cleared > 0 ? isQuadOrMore : state.backToBack;

  const baseTable = [0, 100, 300, 500, 800, 1400];
  let linePoints = (baseTable[Math.min(5, cleared)] ?? 1400) * state.level;
  if (isB2B && isQuadOrMore) linePoints = Math.round(linePoints * 1.5);
  const comboPoints = nextCombo > 1 ? 50 * nextCombo * state.level : 0;

  const totalLines = state.lines + cleared;
  const level = Math.floor(totalLines / 10) + 1;
  const [nextType, ...restQueue] = state.queue;
  const filled = fillQueue(restQueue, state.bag, state.pieceSet, 4);
  const nextActive = spawnPiece(nextType);
  const canSpawn = canPlace(lockedBoard, nextActive.matrix, nextActive.x, nextActive.y);

  const garbageSent = garbageForClear(cleared, nextCombo);
  const nextSeq = cleared > 0 ? state.eventSeq + 1 : state.eventSeq;
  const lastClear: ClearBurstEvent | null =
    cleared > 0
      ? {
          id: nextSeq,
          rows: clearedRows,
          rowColors: clearedRowColors,
          count: cleared,
          combo: nextCombo,
          backToBack: isB2B && isQuadOrMore,
          garbageSent,
          label: buildClearLabel(cleared, nextCombo, isB2B),
        }
      : state.lastClear;

  return {
    nextState: {
      ...state,
      board: lockedBoard,
      active: nextActive,
      queue: filled.queue,
      bag: filled.bag,
      holdUsed: false,
      score: state.score + linePoints + comboPoints + dropBonus,
      lines: totalLines,
      level,
      combo: nextCombo,
      backToBack: nextBackToBack,
      gameOver: !canSpawn,
      lastCleared: cleared,
      lastClear,
      eventSeq: nextSeq,
    },
    garbageSent,
  };
}

export function stepGravity(state: TetrisState): { nextState: TetrisState; garbageSent: number } {
  if (state.gameOver) return { nextState: state, garbageSent: 0 };
  if (canPlace(state.board, state.active.matrix, state.active.x, state.active.y + 1)) {
    return {
      nextState: {
        ...state,
        active: { ...state.active, y: state.active.y + 1 },
        lastCleared: 0,
      },
      garbageSent: 0,
    };
  }
  const locked = lockPieceAndClearLines(state.board, state.active);
  return finalizeLock(state, locked.board, locked.cleared, locked.clearedRows, locked.clearedRowColors, 0);
}

export function hardDrop(state: TetrisState): { nextState: TetrisState; garbageSent: number } {
  if (state.gameOver) return { nextState: state, garbageSent: 0 };
  const targetY = computeGhostY(state.board, state.active);
  const dropRows = Math.max(0, targetY - state.active.y);
  const droppedPiece: ActivePiece = { ...state.active, y: targetY };
  const locked = lockPieceAndClearLines(state.board, droppedPiece);
  return finalizeLock(
    state,
    locked.board,
    locked.cleared,
    locked.clearedRows,
    locked.clearedRowColors,
    dropRows * 2,
  );
}

export function addGarbageLines(state: TetrisState, count: number): TetrisState {
  if (state.gameOver || count <= 0) return state;
  const clamped = Math.min(count, BOARD_ROWS - 2);
  const topTrimmed = state.board.slice(clamped).map((row) => [...row]);
  for (let i = 0; i < clamped; i++) {
    const hole = Math.floor(Math.random() * BOARD_COLS);
    const row: CellValue[] = Array<CellValue>(BOARD_COLS).fill("G");
    row[hole] = null;
    topTrimmed.push(row);
  }

  let nextY = Math.max(-1, state.active.y - clamped);
  while (nextY > -2 && !canPlace(topTrimmed, state.active.matrix, state.active.x, nextY)) {
    nextY--;
  }
  const valid = canPlace(topTrimmed, state.active.matrix, state.active.x, nextY);

  return {
    ...state,
    board: topTrimmed,
    active: { ...state.active, y: nextY },
    gameOver: !valid,
  };
}

function evaluateBoardHeuristic(board: TetrisBoard, cleared: number): number {
  const heights = Array<number>(BOARD_COLS).fill(0);
  let holes = 0;

  for (let c = 0; c < BOARD_COLS; c++) {
    let seenBlock = false;
    for (let r = 0; r < BOARD_ROWS; r++) {
      if (board[r][c] !== null) {
        if (!seenBlock) {
          heights[c] = BOARD_ROWS - r;
          seenBlock = true;
        }
      } else if (seenBlock) {
        holes++;
      }
    }
  }

  let aggregateHeight = 0;
  let bumpiness = 0;
  for (let c = 0; c < BOARD_COLS; c++) {
    aggregateHeight += heights[c];
    if (c < BOARD_COLS - 1) {
      bumpiness += Math.abs(heights[c] - heights[c + 1]);
    }
  }

  return -0.510066 * aggregateHeight + 0.760666 * cleared - 0.35663 * holes - 0.184483 * bumpiness;
}

export function findBestBotPlacement(
  board: TetrisBoard,
  piece: ActivePiece,
  difficulty: BotDifficulty,
): { targetRot: number; targetX: number } {
  const maxRot =
    piece.type === "O" || piece.type === "DOT" || piece.type === "PLUS"
      ? 1
      : piece.type === "I" || piece.type === "I5" || piece.type === "S" || piece.type === "Z"
        ? 2
        : 4;
  const candidates: { targetRot: number; targetX: number; score: number }[] = [];

  let mat = SHAPES[piece.type].map((r) => [...r]);
  const startY = mat[0].every((v) => v === 0) ? -1 : 0;

  for (let rot = 0; rot < maxRot; rot++) {
    for (let x = -3; x <= BOARD_COLS + 1; x++) {
      if (!canPlace(board, mat, x, startY)) continue;
      let y = startY;
      while (canPlace(board, mat, x, y + 1)) y++;
      const sim = lockPieceAndClearLines(board, { type: piece.type, matrix: mat, x, y, rot });
      const baseScore = evaluateBoardHeuristic(sim.board, sim.cleared);
      const noiseRange = difficulty === "easy" ? 6.5 : difficulty === "medium" ? 1.8 : 0;
      const noise = noiseRange > 0 ? (Math.random() - 0.5) * noiseRange : 0;
      candidates.push({ targetRot: rot, targetX: x, score: baseScore + noise });
    }
    mat = rotateMatrixCW(mat);
  }

  if (candidates.length === 0) {
    return { targetRot: piece.rot, targetX: piece.x };
  }
  candidates.sort((a, b) => b.score - a.score);
  return { targetRot: candidates[0].targetRot, targetX: candidates[0].targetX };
}
