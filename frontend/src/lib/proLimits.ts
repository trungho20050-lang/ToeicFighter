export const PRO_LIMITS = {
  FREE_AI_CHAT_PER_DAY: 10,
  FREE_AI_EXPLAIN_PER_DAY: 3,
  FREE_FLASHCARDS_MAX: 100,
} as const;

export function isUserPro(user?: { tier?: string; role?: string } | null): boolean {
  if (!user) return false;
  return user.tier === "PRO" || user.role === "ADMIN";
}
