import { NextResponse } from "next/server";
import { generateOtpCode, hashSecret, maskPhone, normalizeVietnamPhone } from "@/server/crypto";
import { getAuthUser, getStore } from "@/server/store";

const COOLDOWN_SEC = 60;
const TTL_SEC = 300;

export async function POST(req: Request) {
  const user = getAuthUser(req);
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  if (user.authProvider !== "GOOGLE") {
    return NextResponse.json(
      { code: "google_auth_required", message: "Vui lòng đăng nhập bằng tài khoản Google trước khi xác thực số điện thoại." },
      { status: 403 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as { phoneNumber?: string };
  const phone = normalizeVietnamPhone(body.phoneNumber);
  if (!phone) {
    return NextResponse.json(
      { code: "invalid_phone", message: "Số điện thoại Việt Nam không hợp lệ (ví dụ: 0912345678 hoặc +84912345678)." },
      { status: 422 },
    );
  }

  const s = getStore();
  const now = Date.now();
  const latest = [...s.otps].reverse().find((o) => o.userId === user.id && o.phoneNumber === phone);
  if (latest && (now - latest.createdAt) / 1000 < COOLDOWN_SEC) {
    const wait = COOLDOWN_SEC - Math.floor((now - latest.createdAt) / 1000);
    return NextResponse.json(
      { code: "otp_cooldown", message: `Vui lòng chờ ${wait} giây trước khi gửi lại mã OTP.`, retryAfterSec: wait },
      { status: 429 },
    );
  }

  const code = generateOtpCode();
  s.otps.push({
    userId: user.id,
    phoneNumber: phone,
    codeHash: hashSecret(code),
    expiresAt: now + TTL_SEC * 1000,
    attemptCount: 0,
    isUsed: false,
    createdAt: now,
  });

  // Sandbox preview when no external SMS provider is configured
  const hasSmsProvider = Boolean(process.env.TWILIO_ACCOUNT_SID || process.env.ESMS_API_KEY);
  return NextResponse.json({
    maskedPhone: maskPhone(phone),
    expiresInSec: TTL_SEC,
    cooldownSec: COOLDOWN_SEC,
    deliveryMode: hasSmsProvider ? "SMS_LIVE" : "DEV_SANDBOX",
    devOtpPreview: hasSmsProvider ? null : code,
  });
}
