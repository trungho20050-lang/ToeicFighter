import { NextResponse } from "next/server";
import { TRUSTED_GOOGLE_COOKIE } from "@/server/crypto";
import {
  getAuthUserAsync,
  getStoreAsync,
  persistUser,
  revokeRefreshToken,
  revokeUserRefreshTokens,
} from "@/server/store";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const s = await getStoreAsync();
  let forgetDevice = false;
  let refreshTokenUserId: number | null = null;
  try {
    const body = (await req.json().catch(() => ({}))) as { refreshToken?: string; forgetDevice?: boolean };
    forgetDevice = Boolean(body.forgetDevice);
    if (body.refreshToken) {
      const rt = s.refreshTokens.find((t) => t.token === body.refreshToken);
      if (rt) {
        rt.revoked = true;
        refreshTokenUserId = rt.userId;
      }
      await revokeRefreshToken(body.refreshToken);
    }
  } catch { /* ignore empty body */ }

  const user =
    (await getAuthUserAsync(req, s)) ??
    (refreshTokenUserId !== null ? s.users.find((u) => u.id === refreshTokenUserId) ?? null : null);
  if (user) {
    for (const t of s.refreshTokens) {
      if (t.userId === user.id) t.revoked = true;
    }
    await revokeUserRefreshTokens(user.id);
    user.isLoggedIn = false;
    user.lastLogoutAt = new Date().toISOString();
    await persistUser(user);
  }

  const res = new NextResponse(null, { status: 204 });
  if (forgetDevice) {
    res.cookies.set(TRUSTED_GOOGLE_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
  return res;
}
