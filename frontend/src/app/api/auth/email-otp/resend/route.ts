import { NextResponse } from "next/server";
import { generate5DigitCode, hashSecret, maskEmail, verifyPendingEmailToken } from "@/server/crypto";
import { sendGoogleLoginOtpEmail } from "@/server/email";
import { getStoreAsync, nextIdAsync, persistEmailOtp } from "@/server/store";

export const runtime = "nodejs";

const COOLDOWN_SEC = 60;

export async function POST(req: Request) {
  const url = new URL(req.url);
  const body = (await req.json().catch(() => ({}))) as { pendingToken?: string };
  const claims = verifyPendingEmailToken(body.pendingToken || "");
  if (!claims) {
    return NextResponse.json(
      { code: "pending_token_invalid", message: "Phiên xác thực đã hết hạn. Vui lòng đăng nhập lại bằng Google." },
      { status: 401 },
    );
  }

  const s = await getStoreAsync();
  const user = s.users.find((u) => u.id === claims.sub);
  if (!user) return NextResponse.json({ error: "Không tìm thấy tài khoản." }, { status: 404 });

  const now = Date.now();
  const latest = [...s.emailOtps].reverse().find((o) => o.userId === user.id && o.email === claims.email);
  if (latest && (now - latest.createdAt) / 1000 < COOLDOWN_SEC) {
    const wait = COOLDOWN_SEC - Math.floor((now - latest.createdAt) / 1000);
    return NextResponse.json(
      { code: "otp_cooldown", message: `Vui lòng chờ ${wait} giây trước khi gửi lại mã.`, retryAfterSec: wait },
      { status: 429 },
    );
  }

  const code = generate5DigitCode();
  try {
    const res = await sendGoogleLoginOtpEmail({
      toEmail: user.email,
      fullName: user.fullName,
      code,
      siteOrigin: url.origin,
    });
    if (!res.sent) {
      return NextResponse.json(
        { code: "email_not_configured", message: "Cổng gửi email chưa được cấu hình (thiếu GMAIL_USER/GMAIL_APP_PASSWORD hoặc RESEND_API_KEY)." },
        { status: 503 },
      );
    }
  } catch {
    return NextResponse.json({ code: "email_send_failed", message: "Không thể gửi email xác nhận lúc này. Vui lòng thử lại." }, { status: 502 });
  }

  const emailOtp = {
    id: await nextIdAsync(s),
    userId: user.id,
    email: user.email,
    codeHash: hashSecret(code),
    expiresAt: now + 300_000,
    attemptCount: 0,
    isUsed: false,
    createdAt: now,
  };
  s.emailOtps.push(emailOtp);
  await persistEmailOtp(emailOtp);

  return NextResponse.json({ maskedEmail: maskEmail(user.email), expiresInSec: 300, cooldownSec: COOLDOWN_SEC });
}
