import type { BotDifficulty } from "./types";

export const BOARD_COLS = 10;
export const BOARD_ROWS = 20;

export type TetrominoType = "I" | "O" | "T" | "S" | "Z" | "J" | "L";
export type CellValue = TetrominoType | "G" | null;
export type TetrisBoard = CellValue[][];

export interface ActivePiece {
  type: TetrominoType;
  matrix: number[][];
  x: number;
  y: number;
  rot: number;
}

export interface TetrisState {
  board: TetrisBoard;
  active: ActivePiece;
  next: TetrominoType;
  bag: TetrominoType[];
  score: number;
  lines: number;
  level: number;
  gameOver: boolean;
  lastCleared: number;
}

export const PIECE_COLORS: Record<TetrominoType | "G", string> = {
  I: "#06b6d4",
  O: "#eab308",
  T: "#8b5cf6",
  S: "#10b981",
  Z: "#ef4444",
  J: "#3b82f6",
  L: "#f97316",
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
};

const ALL_TYPES: TetrominoType[] = ["I", "O", "T", "S", "Z", "J", "L"];

export function createEmptyBoard(): TetrisBoard {
  return Array.from({ length: BOARD_ROWS }, () => Array<CellValue>(BOARD_COLS).fill(null));
}

export function cloneBoard(board: TetrisBoard): TetrisBoard {
  return board.map((row) => [...row]);
}

function shuffleBag(): TetrominoType[] {
  const arr = [...ALL_TYPES];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function drawFromBag(bag: TetrominoType[]): { type: TetrominoType; nextBag: TetrominoType[] } {
  const working = bag.length > 0 ? [...bag] : shuffleBag();
  const type = working.pop()!;
  return { type, nextBag: working.length > 0 ? working : shuffleBag() };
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
  return { type, matrix, x, y: 0, rot: 0 };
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

export function createInitialTetrisState(): TetrisState {
  const first = drawFromBag(shuffleBag());
  const second = drawFromBag(first.nextBag);
  return {
    board: createEmptyBoard(),
    active: spawnPiece(first.type),
    next: second.type,
    bag: second.nextBag,
    score: 0,
    lines: 0,
    level: 1,
    gameOver: false,
    lastCleared: 0,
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
  if (state.gameOver || state.active.type === "O") return state;
  const rotated = rotateMatrixCW(state.active.matrix);
  const kicks = [
    [0, 0],
    [-1, 0],
    [1, 0],
    [0, -1],
    [-2, 0],
    [2, 0],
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

export function computeGhostY(board: TetrisBoard, active: ActivePiece): number {
  let y = active.y;
  while (canPlace(board, active.matrix, active.x, y + 1)) {
    y++;
  }
  return y;
}

export function garbageForLines(cleared: number): number {
  if (cleared === 2) return 1;
  if (cleared === 3) return 2;
  if (cleared >= 4) return 4;
  return 0;
}

export function lockPieceAndClearLines(
  board: TetrisBoard,
  active: ActivePiece,
): { board: TetrisBoard; cleared: number } {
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

  let cleared = 0;
  const remaining: TetrisBoard = [];
  for (let r = 0; r < BOARD_ROWS; r++) {
    if (nextBoard[r].every((cell) => cell !== null)) {
      cleared++;
    } else {
      remaining.push(nextBoard[r]);
    }
  }

  while (remaining.length < BOARD_ROWS) {
    remaining.unshift(Array<CellValue>(BOARD_COLS).fill(null));
  }
  return { board: remaining, cleared };
}

function finalizeLock(state: TetrisState, lockedBoard: TetrisBoard, cleared: number, dropBonus: number): TetrisState {
  const linePoints = [0, 100, 300, 500, 800][Math.min(4, cleared)] ?? 800;
  const totalLines = state.lines + cleared;
  const level = Math.floor(totalLines / 10) + 1;
  const nextDraw = drawFromBag(state.bag);
  const nextActive = spawnPiece(state.next);
  const canSpawn = canPlace(lockedBoard, nextActive.matrix, nextActive.x, nextActive.y);

  return {
    board: lockedBoard,
    active: nextActive,
    next: nextDraw.type,
    bag: nextDraw.nextBag,
    score: state.score + linePoints * level + dropBonus,
    lines: totalLines,
    level,
    gameOver: !canSpawn,
    lastCleared: cleared,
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
  const { board, cleared } = lockPieceAndClearLines(state.board, state.active);
  return {
    nextState: finalizeLock(state, board, cleared, 0),
    garbageSent: garbageForLines(cleared),
  };
}

export function hardDrop(state: TetrisState): { nextState: TetrisState; garbageSent: number } {
  if (state.gameOver) return { nextState: state, garbageSent: 0 };
  const targetY = computeGhostY(state.board, state.active);
  const dropRows = Math.max(0, targetY - state.active.y);
  const droppedPiece: ActivePiece = { ...state.active, y: targetY };
  const { board, cleared } = lockPieceAndClearLines(state.board, droppedPiece);
  return {
    nextState: finalizeLock(state, board, cleared, dropRows * 2),
    garbageSent: garbageForLines(cleared),
  };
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

  let nextY = Math.max(0, state.active.y - clamped);
  while (nextY > 0 && !canPlace(topTrimmed, state.active.matrix, state.active.x, nextY)) {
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
  const maxRot = piece.type === "O" ? 1 : piece.type === "I" || piece.type === "S" || piece.type === "Z" ? 2 : 4;
  const candidates: { targetRot: number; targetX: number; score: number }[] = [];

  let mat = SHAPES[piece.type].map((r) => [...r]);
  for (let rot = 0; rot < maxRot; rot++) {
    for (let x = -2; x < BOARD_COLS + 1; x++) {
      if (!canPlace(board, mat, x, 0)) continue;
      let y = 0;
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
