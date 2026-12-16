import { NextResponse } from "next/server";
import {
  signTrustedDeviceToken,
  TRUSTED_GOOGLE_COOKIE,
  verifyPendingEmailToken,
  verifySecret,
} from "@/server/crypto";
import {
  getStoreAsync,
  issueSessionAsync,
  persistEmailOtp,
  persistUser,
  recordUserLogin,
} from "@/server/store";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { pendingToken?: string; code?: string };
    const claims = verifyPendingEmailToken(body.pendingToken || "");
    if (!claims) {
      return NextResponse.json(
        { code: "pending_token_invalid", message: "Phiên xác thực đã hết hạn. Vui lòng đăng nhập lại bằng Google." },
        { status: 401 },
      );
    }

    const code = (body.code || "").trim();
    if (!/^\d{5}$/.test(code)) {
      return NextResponse.json(
        { code: "invalid_code_format", message: "Mã xác nhận phải gồm đúng 5 chữ số." },
        { status: 422 },
      );
    }

    const s = await getStoreAsync();
    const user = s.users.find((u) => u.id === claims.sub);
    if (!user) {
      return NextResponse.json({ code: "user_not_found", message: "Không tìm thấy tài khoản." }, { status: 404 });
    }
    if (user.accountStatus === "LOCKED") {
      return NextResponse.json(
        { code: "account_locked", message: "Tài khoản của bạn đang bị quản trị viên tạm khóa." },
        { status: 403 },
      );
    }

    const otp = [...s.emailOtps].reverse().find((o) => o.userId === user.id && o.email === claims.email && !o.isUsed);
    if (!otp) {
      return NextResponse.json({ code: "otp_not_found", message: "Không tìm thấy mã xác nhận. Hãy bấm gửi lại mã." }, { status: 400 });
    }
    if (otp.expiresAt < Date.now()) {
      return NextResponse.json({ code: "otp_expired", message: "Mã xác nhận đã hết hạn. Vui lòng bấm gửi lại mã mới." }, { status: 400 });
    }
    if (otp.attemptCount >= 5) {
      return NextResponse.json({ code: "otp_max_attempts", message: "Bạn đã nhập sai quá 5 lần. Vui lòng yêu cầu gửi lại mã mới." }, { status: 429 });
    }

    otp.attemptCount += 1;
    if (!verifySecret(code, otp.codeHash)) {
      await persistEmailOtp(otp);
      return NextResponse.json(
        { code: "otp_mismatch", message: `Mã xác nhận chưa chính xác (còn ${5 - otp.attemptCount} lần thử).` },
        { status: 400 },
      );
    }

    otp.isUsed = true;
    await persistEmailOtp(otp);
    recordUserLogin(user);
    await persistUser(user);
    const session = await issueSessionAsync(s, user);
    const needsProfileCompletion =
      user.authProvider === "GOOGLE" && !user.profileCompleted && user.role !== "ADMIN";

    const res = NextResponse.json({ ...session, next: claims.next, needsProfileCompletion });
    const reqUrl = new URL(req.url);
    res.cookies.set(TRUSTED_GOOGLE_COOKIE, signTrustedDeviceToken({ sub: user.id, email: user.email }), {
      httpOnly: true,
      sameSite: "lax",
      secure: reqUrl.protocol === "https:",
      path: "/",
      maxAge: 30 * 86400,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Lỗi xác thực mã email." }, { status: 500 });
  }
}
