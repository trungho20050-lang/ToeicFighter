import { NextResponse } from "next/server";
import { generateOtpCode, hashSecret, maskPhone, normalizeVietnamPhone } from "@/server/crypto";
import { getAuthUserFromStore, getStoreAsync, nextIdAsync, persistPhoneOtp } from "@/server/store";

export const runtime = "nodejs";

const COOLDOWN_SEC = 60;
const TTL_SEC = 300;

async function sendRealSms(normalizedPhone: string, code: string): Promise<boolean> {
  const message = `[ToeicPulse] Ma OTP xac thuc cua ban la: ${code}. Co hieu luc trong 5 phut.`;

  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_FROM?.trim();
  if (sid && token && from) {
    const basic = Buffer.from(`${sid}:${token}`).toString("base64");
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: normalizedPhone, From: from, Body: message }),
    });
    if (!r.ok) throw new Error("sms_delivery_failed");
    return true;
  }

  const esmsKey = process.env.ESMS_API_KEY?.trim();
  const esmsSecret = process.env.ESMS_SECRET_KEY?.trim();
  if (esmsKey && esmsSecret) {
    const r = await fetch("https://rest.esms.vn/MainService.svc/json/SendMultipleMessage_V4_post_json/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ApiKey: esmsKey,
        SecretKey: esmsSecret,
        Phone: normalizedPhone.startsWith("+84") ? "0" + normalizedPhone.slice(3) : normalizedPhone,
        Content: message,
        SmsType: "2",
        Brandname: process.env.ESMS_BRANDNAME || "ToeicPulse",
      }),
    });
    if (!r.ok) throw new Error("sms_delivery_failed");
    return true;
  }

  return false;
}

export async function POST(req: Request) {
  const s = await getStoreAsync();
  const user = getAuthUserFromStore(req, s);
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
  try {
    const sent = await sendRealSms(phone, code);
    if (!sent) {
      return NextResponse.json(
        { code: "sms_provider_not_configured", message: "Cổng gửi SMS OTP chưa được cấu hình trên máy chủ. Vui lòng liên hệ quản trị viên." },
        { status: 503 },
      );
    }
  } catch {
    return NextResponse.json(
      { code: "sms_delivery_failed", message: "Không thể gửi tin nhắn OTP lúc này. Vui lòng thử lại sau." },
      { status: 502 },
    );
  }

  const otp = {
    id: await nextIdAsync(s),
    userId: user.id,
    phoneNumber: phone,
    codeHash: hashSecret(code),
    expiresAt: now + TTL_SEC * 1000,
    attemptCount: 0,
    isUsed: false,
    createdAt: now,
  };
  s.otps.push(otp);
  await persistPhoneOtp(otp);

  return NextResponse.json({
    maskedPhone: maskPhone(phone),
    expiresInSec: TTL_SEC,
    cooldownSec: COOLDOWN_SEC,
  });
}
