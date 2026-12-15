import { NextResponse } from "next/server";
import { generateOtpCode, hashSecret, maskEmail, maskPhone, normalizeVietnamPhone } from "@/server/crypto";
import { sendPhoneVerificationOtpEmail } from "@/server/email";
import { getAuthUserFromStore, getStoreAsync, nextIdAsync, persistPhoneOtp } from "@/server/store";

export const runtime = "nodejs";

const COOLDOWN_SEC = 60;
const TTL_SEC = 300;

async function sendRealSms(
  normalizedPhone: string,
  code: string,
): Promise<{ sent: true; provider: string } | null> {
  const message = `[ToeicPulse] Ma OTP xac thuc cua ban la: ${code}. Co hieu luc trong 5 phut.`;
  const localPhone = normalizedPhone.startsWith("+84") ? "0" + normalizedPhone.slice(3) : normalizedPhone;

  // 1. eSMS.vn (Vietnam SMS Gateway)
  const esmsKey = process.env.ESMS_API_KEY?.trim();
  const esmsSecret = process.env.ESMS_SECRET_KEY?.trim();
  if (esmsKey && esmsSecret) {
    const r = await fetch("https://rest.esms.vn/MainService.svc/json/SendMultipleMessage_V4_post_json/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        ApiKey: esmsKey,
        SecretKey: esmsSecret,
        Phone: localPhone,
        Content: message,
        SmsType: process.env.ESMS_TYPE?.trim() || "2",
        Brandname: process.env.ESMS_BRANDNAME?.trim() || "ToeicPulse",
      }),
    });
    if (!r.ok) throw new Error("esms_http_failed");
    const d = (await r.json().catch(() => ({}))) as { CodeResult?: string };
    if (d.CodeResult !== "100") throw new Error("esms_delivery_failed");
    return { sent: true, provider: "ESMS" };
  }

  // 2. SpeedSMS.vn (Vietnam SMS Gateway)
  const speedToken = process.env.SPEEDSMS_ACCESS_TOKEN?.trim();
  if (speedToken) {
    const basic = Buffer.from(`${speedToken}:x`).toString("base64");
    const smsType = Number(process.env.SPEEDSMS_TYPE?.trim() || "2");
    const sender = process.env.SPEEDSMS_SENDER?.trim() || "";
    const r = await fetch("https://api.speedsms.vn/index.php/sms/send", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        to: [localPhone],
        content: message,
        sms_type: Number.isFinite(smsType) ? smsType : 2,
        ...(sender ? { sender } : {}),
      }),
    });
    if (!r.ok) throw new Error("speedsms_http_failed");
    const d = (await r.json().catch(() => ({}))) as { status?: string };
    if (d.status !== "success") throw new Error("speedsms_delivery_failed");
    return { sent: true, provider: "SPEEDSMS" };
  }

  // 3. Twilio Programmable SMS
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
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({ To: normalizedPhone, From: from, Body: message }),
    });
    if (!r.ok) throw new Error("twilio_delivery_failed");
    return { sent: true, provider: "TWILIO" };
  }

  return null;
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
  const masked = maskPhone(phone);
  let channel: "SMS" | "EMAIL_FALLBACK" = "SMS";
  let deliveryTarget = masked;
  let provider = "";

  try {
    const smsRes = await sendRealSms(phone, code);
    if (smsRes) {
      provider = smsRes.provider;
    } else {
      const mailRes = await sendPhoneVerificationOtpEmail({
        toEmail: user.email,
        fullName: user.fullName,
        maskedPhone: masked,
        code,
      });
      if (!mailRes.sent) {
        return NextResponse.json(
          {
            code: "otp_provider_not_configured",
            message: "Chưa cấu hình cổng SMS hoặc Email gửi mã OTP trên máy chủ. Vui lòng liên hệ quản trị viên.",
          },
          { status: 503 },
        );
      }
      channel = "EMAIL_FALLBACK";
      deliveryTarget = maskEmail(user.email);
      provider = mailRes.provider;
    }
  } catch {
    return NextResponse.json(
      { code: "otp_delivery_failed", message: "Không thể gửi mã OTP lúc này. Vui lòng thử lại sau." },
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
    maskedPhone: masked,
    expiresInSec: TTL_SEC,
    cooldownSec: COOLDOWN_SEC,
    channel,
    deliveryTarget,
    provider,
  });
}
