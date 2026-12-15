import { NextResponse } from "next/server";
import {
  getAuthUserAsync,
  getStoreAsync,
  revokeRefreshToken,
  revokeUserRefreshTokens,
} from "@/server/store";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const s = await getStoreAsync();
  try {
    const body = (await req.json().catch(() => ({}))) as { refreshToken?: string };
    if (body.refreshToken) {
      const rt = s.refreshTokens.find((t) => t.token === body.refreshToken);
      if (rt) rt.revoked = true;
      await revokeRefreshToken(body.refreshToken);
    }
  } catch { /* ignore empty body */ }

  const user = await getAuthUserAsync(req, s);
  if (user) {
    for (const t of s.refreshTokens) {
      if (t.userId === user.id) t.revoked = true;
    }
    await revokeUserRefreshTokens(user.id);
  }
  return new NextResponse(null, { status: 204 });
}
