import { NextResponse } from "next/server";
import { getStore, issueSession } from "@/server/store";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { refreshToken?: string };
    const s = getStore();
    const rt = s.refreshTokens.find((t) => t.token === body.refreshToken);
    if (!rt || rt.revoked || rt.expiresAt < Date.now()) {
      return NextResponse.json({ error: "Refresh token không hợp lệ hoặc đã thu hồi." }, { status: 401 });
    }
    rt.revoked = true;
    const user = s.users.find((u) => u.id === rt.userId);
    if (!user) return NextResponse.json({ error: "Không tìm thấy người dùng." }, { status: 401 });
    return NextResponse.json(issueSession(s, user));
  } catch {
    return NextResponse.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  }
}
