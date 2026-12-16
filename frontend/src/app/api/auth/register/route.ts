import { NextResponse } from "next/server";
import { hashSecret } from "@/server/crypto";
import { getStoreAsync, isAdminEmail, issueSessionAsync, nextIdAsync, persistUser, type StoredUser } from "@/server/store";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
      fullName?: string;
      targetScore?: number;
      examDate?: string;
    };
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";
    if (!email.includes("@")) return NextResponse.json({ error: "Email không hợp lệ." }, { status: 400 });
    if (isAdminEmail(email)) {
      return NextResponse.json({ error: "Tài khoản quản trị viên chỉ đăng nhập qua Google OAuth." }, { status: 403 });
    }
    if (password.length < 8) return NextResponse.json({ error: "Mật khẩu tối thiểu 8 ký tự." }, { status: 400 });

    const s = await getStoreAsync();
    if (s.users.some((u) => u.email === email)) {
      return NextResponse.json({ error: "Email đã được đăng ký." }, { status: 409 });
    }
    const user: StoredUser = {
      id: await nextIdAsync(s),
      email,
      passwordHash: hashSecret(password),
      fullName: body.fullName?.trim() || email.split("@")[0],
      role: "USER",
      tier: "FREE",
      authProvider: "LOCAL",
      phoneNumber: null,
      phoneVerified: false,
      targetScore: Math.max(250, Math.min(990, Number(body.targetScore || 650))),
      examDate: body.examDate || null,
      streakDays: 0,
      lastStudyDate: null,
      lastSprintDate: null,
      hasCompletedPlacement: false,
    };
    s.users.push(user);
    await persistUser(user);
    return NextResponse.json(await issueSessionAsync(s, user));
  } catch {
    return NextResponse.json({ error: "Dữ liệu đăng ký không hợp lệ." }, { status: 400 });
  }
}
