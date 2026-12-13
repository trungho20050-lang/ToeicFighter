import { NextResponse } from "next/server";
import { getAuthUser, getStore } from "@/server/store";

export async function POST(req: Request) {
  const s = getStore();
  try {
    const body = (await req.json().catch(() => ({}))) as { refreshToken?: string };
    if (body.refreshToken) {
      const rt = s.refreshTokens.find((t) => t.token === body.refreshToken);
      if (rt) rt.revoked = true;
    }
  } catch { /* ignore empty body */ }

  const user = getAuthUser(req);
  if (user) {
    for (const t of s.refreshTokens) {
      if (t.userId === user.id) t.revoked = true;
    }
  }
  return new NextResponse(null, { status: 204 });
}
