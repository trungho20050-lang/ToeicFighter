import { NextResponse } from "next/server";
import { verifySecret } from "@/server/crypto";
import { getStore, issueSession } from "@/server/store";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";
    const s = getStore();
    const user = s.users.find((u) => u.email === email);
    if (!user || !verifySecret(password, user.passwordHash)) {
      return NextResponse.json({ error: "Sai email hoặc mật khẩu." }, { status: 401 });
    }
    return NextResponse.json(issueSession(s, user));
  } catch {
    return NextResponse.json({ error: "Dữ liệu đăng nhập không hợp lệ." }, { status: 400 });
  }
}
