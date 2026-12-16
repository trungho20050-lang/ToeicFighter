import { NextResponse } from "next/server";
import { getStoreAsync, issueSessionAsync, persistUser, revokeRefreshToken } from "@/server/store";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { refreshToken?: string };
    const s = await getStoreAsync();
    const rt = s.refreshTokens.find((t) => t.token === body.refreshToken);
    if (!rt || rt.revoked || rt.expiresAt < Date.now()) {
      return NextResponse.json({ error: "Refresh token không hợp lệ hoặc đã thu hồi." }, { status: 401 });
    }
    rt.revoked = true;
    await revokeRefreshToken(rt.token);
    const user = s.users.find((u) => u.id === rt.userId);
    if (!user) return NextResponse.json({ error: "Không tìm thấy người dùng." }, { status: 401 });
    if (user.accountStatus === "LOCKED") {
      return NextResponse.json({ error: "Tài khoản của bạn đang bị quản trị viên tạm khóa." }, { status: 403 });
    }
    user.isLoggedIn = true;
    user.lastActiveAt = new Date().toISOString();
    await persistUser(user);
    return NextResponse.json(await issueSessionAsync(s, user));
  } catch {
    return NextResponse.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  }
}
