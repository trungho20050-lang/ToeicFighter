import { handleToeicChatRequest } from "@/server/toeicChat";

export const runtime = "nodejs";

export async function POST(req: Request) {
  return handleToeicChatRequest(req);
}
