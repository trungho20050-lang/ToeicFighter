import { NextResponse } from "next/server";
import { verifySecret } from "@/server/crypto";
import { getStoreAsync, issueSessionAsync, persistUser, recordUserLogin } from "@/server/store";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";
    const s = await getStoreAsync();
    const user = s.users.find((u) => u.email === email);
    if (!user || !verifySecret(password, user.passwordHash)) {
      return NextResponse.json({ error: "Sai email hoặc mật khẩu." }, { status: 401 });
    }
    if (user.accountStatus === "LOCKED") {
      return NextResponse.json({ error: "Tài khoản của bạn đang bị quản trị viên tạm khóa." }, { status: 403 });
    }
    recordUserLogin(user);
    await persistUser(user);
    return NextResponse.json(await issueSessionAsync(s, user));
  } catch {
    return NextResponse.json({ error: "Dữ liệu đăng nhập không hợp lệ." }, { status: 400 });
  }
}
