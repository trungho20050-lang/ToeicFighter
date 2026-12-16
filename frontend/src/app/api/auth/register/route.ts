import { NextResponse } from "next/server";
import { hashSecret, normalizeVietnamPhone } from "@/server/crypto";
import { getStoreAsync, isAdminEmail, issueSessionAsync, nextIdAsync, persistUser, type StoredUser } from "@/server/store";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
      fullName?: string;
      phoneNumber?: string;
      currentLevel?: string;
      targetScore?: number;
      examDate?: string;
    };
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";
    const fullName = (body.fullName || "").trim();
    if (fullName.length < 2) {
      return NextResponse.json({ error: "Vui lòng nhập họ và tên đầy đủ (tối thiểu 2 ký tự)." }, { status: 400 });
    }
    if (!email.includes("@")) return NextResponse.json({ error: "Email không hợp lệ." }, { status: 400 });
    if (isAdminEmail(email)) {
      return NextResponse.json({ error: "Tài khoản quản trị viên chỉ đăng nhập qua Google OAuth." }, { status: 403 });
    }
    if (password.length < 8) return NextResponse.json({ error: "Mật khẩu tối thiểu 8 ký tự." }, { status: 400 });

    let normalizedPhone: string | null = null;
    if (body.phoneNumber?.trim()) {
      normalizedPhone = normalizeVietnamPhone(body.phoneNumber);
      if (!normalizedPhone) {
        return NextResponse.json(
          { error: "Số điện thoại Việt Nam chưa đúng định dạng (ví dụ: 0912345678)." },
          { status: 422 },
        );
      }
    }

    const s = await getStoreAsync();
    if (s.users.some((u) => u.email === email)) {
      return NextResponse.json({ error: "Email đã được đăng ký." }, { status: 409 });
    }

    const rawScore = Number(body.targetScore || 650);
    const clampedScore = Number.isFinite(rawScore)
      ? Math.round(Math.max(250, Math.min(990, rawScore)) / 5) * 5
      : 650;
    const rawDate = typeof body.examDate === "string" ? body.examDate.trim() : "";
    const safeExamDate = /^\d{4}-\d{2}-\d{2}/.test(rawDate) ? rawDate.slice(0, 10) : null;
    const nowIso = new Date().toISOString();

    const user: StoredUser = {
      id: await nextIdAsync(s),
      email,
      passwordHash: hashSecret(password),
      fullName: fullName.slice(0, 80),
      role: "USER",
      tier: "FREE",
      authProvider: "LOCAL",
      phoneNumber: normalizedPhone,
      phoneVerified: false,
      targetScore: clampedScore,
      examDate: safeExamDate,
      streakDays: 0,
      lastStudyDate: null,
      lastSprintDate: null,
      hasCompletedPlacement: false,
      profileCompleted: true,
      currentLevel: body.currentLevel?.trim().slice(0, 60) || null,
      lastActiveAt: nowIso,
      createdAt: nowIso,
      accountStatus: "ACTIVE",
      isLoggedIn: true,
      loginCount: 1,
      lastLoginAt: nowIso,
      lastLogoutAt: null,
    };
    s.users.push(user);
    await persistUser(user);
    return NextResponse.json(await issueSessionAsync(s, user));
  } catch {
    return NextResponse.json({ error: "Dữ liệu đăng ký không hợp lệ." }, { status: 400 });
  }
}
