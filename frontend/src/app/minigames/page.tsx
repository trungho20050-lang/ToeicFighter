"use client";
import { useState } from "react";
import { Grid3X3, Blocks, Crown, Cpu, Users, Gamepad2 } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { TicTacToeGame } from "@/components/minigames/TicTacToeGame";
import { TetrisGame } from "@/components/minigames/TetrisGame";
import { ChessGame } from "@/components/minigames/ChessGame";
import { cn } from "@/lib/utils";
import type { BotDifficulty, GameId, GameMode } from "@/components/minigames/types";

interface GameMeta {
  id: GameId;
  name: string;
  tagline: string;
  icon: typeof Grid3X3;
  badge: string;
}

const GAMES: GameMeta[] = [
  {
    id: "tictactoe",
    name: "Tic-Tac-Toe",
    tagline: "Cờ ca-rô 3×3 & 5×5 đấu trí nhanh",
    icon: Grid3X3,
    badge: "Nhanh · Nhẹ",
  },
  {
    id: "tetris",
    name: "Tetris Battle",
    tagline: "Xếp gạch 10×20 gửi dòng rác đối kháng",
    icon: Blocks,
    badge: "Phản xạ · Tốc độ",
  },
  {
    id: "chess",
    name: "Cờ Vua",
    tagline: "Chuẩn luật FIDE, phong cấp, nhập thành",
    icon: Crown,
    badge: "Chiến thuật",
  },
];

const DIFFICULTIES: { id: BotDifficulty; label: string }[] = [
  { id: "easy", label: "Dễ" },
  { id: "medium", label: "Trung bình" },
  { id: "hard", label: "Khó" },
];

export default function MinigamesPage() {
  const [game, setGame] = useState<GameId>("tictactoe");
  const [mode, setMode] = useState<GameMode>("bot");
  const [difficulty, setDifficulty] = useState<BotDifficulty>("medium");

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Góc Giải Trí · Minigame"
        subtitle="Thư giãn giữa các phiên luyện TOEIC với Tic-Tac-Toe, Tetris và Cờ Vua — hỗ trợ 1 vs Bot (AI) và 2 Người chơi (2vs2 / PvP)."
      />

      {/* Game Selector */}
      <div className="grid gap-3 sm:grid-cols-3">
        {GAMES.map((g) => {
          const active = game === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setGame(g.id)}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                active
                  ? "border-brand-600 bg-brand-50/70 shadow-sm"
                  : "border-slate-200 bg-white hover:border-brand-300 hover:bg-slate-50/80",
              )}
            >
              <span
                className={cn(
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                  active ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600",
                )}
              >
                <g.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-extrabold text-slate-900">{g.name}</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold",
                      active ? "bg-brand-100 text-brand-700" : "bg-slate-100 text-slate-600",
                    )}
                  >
                    {g.badge}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{g.tagline}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Mode & Difficulty Switcher */}
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Gamepad2 className="h-4 w-4 text-brand-600" aria-hidden="true" /> Chế độ:
          </span>
          <button
            type="button"
            onClick={() => setMode("bot")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition",
              mode === "bot"
                ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
            )}
          >
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" /> 1 vs Bot (AI)
          </button>
          <button
            type="button"
            onClick={() => setMode("pvp")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition",
              mode === "pvp"
                ? "border-accent-500 bg-accent-500 text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
            )}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" /> 2 Người chơi (2vs2 / PvP)
          </button>
        </div>

        {mode === "bot" ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-bold text-slate-500">Độ khó Bot:</span>
            {DIFFICULTIES.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDifficulty(d.id)}
                className={cn(
                  "cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-bold transition",
                  difficulty === d.id
                    ? "border-brand-600 bg-brand-50 text-brand-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                {d.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="text-xs font-semibold text-accent-700">
            Đấu 2 người trực tiếp trên cùng thiết bị
          </div>
        )}
      </div>

      {/* Active Game Stage */}
      {game === "tictactoe" && <TicTacToeGame mode={mode} difficulty={difficulty} />}
      {game === "tetris" && <TetrisGame mode={mode} difficulty={difficulty} />}
      {game === "chess" && <ChessGame mode={mode} difficulty={difficulty} />}
    </div>
  );
}
