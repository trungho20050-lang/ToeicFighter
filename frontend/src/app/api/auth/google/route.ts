import { NextResponse } from "next/server";
import { hashSecret } from "@/server/crypto";
import {
  getStoreAsync,
  isAdminEmail,
  issueSessionAsync,
  nextIdAsync,
  persistUser,
  recordUserLogin,
} from "@/server/store";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { idToken?: string };
    const idToken = body.idToken?.trim();
    if (!idToken) {
      return NextResponse.json(
        { code: "google_token_required", message: "Thiếu Google ID token hợp lệ. Vui lòng đăng nhập qua cổng Google OAuth." },
        { status: 400 },
      );
    }

    const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    if (!verifyRes.ok) {
      return NextResponse.json({ code: "invalid_google_token", message: "Token xác thực Google không hợp lệ hoặc đã hết hạn." }, { status: 401 });
    }
    const info = (await verifyRes.json()) as { email?: string; name?: string; aud?: string; email_verified?: string };
    const expectedClientId = process.env.GOOGLE_CLIENT_ID?.trim();
    if (expectedClientId && info.aud !== expectedClientId) {
      return NextResponse.json({ code: "invalid_google_audience", message: "Token Google không thuộc ứng dụng này." }, { status: 401 });
    }
    if (!info.email || info.email_verified !== "true") {
      return NextResponse.json({ code: "google_email_unverified", message: "Tài khoản Google chưa xác minh email." }, { status: 401 });
    }

    const email = info.email.toLowerCase();
    const adminUser = isAdminEmail(email);
    const nowIso = new Date().toISOString();
    const s = await getStoreAsync();
    let user = s.users.find((u) => u.email === email);
    if (!user) {
      user = {
        id: await nextIdAsync(s),
        email,
        passwordHash: hashSecret(crypto.randomUUID()),
        fullName: info.name?.trim() || email.split("@")[0],
        role: adminUser ? "ADMIN" : "USER",
        tier: adminUser ? "PRO" : "FREE",
        authProvider: "GOOGLE",
        phoneNumber: null,
        phoneVerified: false,
        targetScore: adminUser ? 900 : 650,
        examDate: null,
        streakDays: 0,
        lastStudyDate: null,
        lastSprintDate: null,
        hasCompletedPlacement: false,
        profileCompleted: adminUser,
        currentLevel: null,
        lastActiveAt: nowIso,
        createdAt: nowIso,
        accountStatus: "ACTIVE",
        isLoggedIn: false,
        loginCount: 0,
        lastLoginAt: null,
        lastLogoutAt: null,
      };
      s.users.push(user);
    } else {
      user.authProvider = "GOOGLE";
      if (adminUser) {
        user.role = "ADMIN";
        user.tier = "PRO";
        user.profileCompleted = true;
      }
    }
    if (user.accountStatus === "LOCKED") {
      return NextResponse.json({ error: "Tài khoản của bạn đang bị quản trị viên tạm khóa." }, { status: 403 });
    }
    recordUserLogin(user);
    await persistUser(user);
    return NextResponse.json(await issueSessionAsync(s, user));
  } catch {
    return NextResponse.json({ error: "Lỗi xác thực tài khoản Google." }, { status: 500 });
  }
}
