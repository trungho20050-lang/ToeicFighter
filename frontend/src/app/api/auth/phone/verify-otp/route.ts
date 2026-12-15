import { NextResponse } from "next/server";
import { normalizeVietnamPhone, verifySecret } from "@/server/crypto";
import { getAuthUserFromStore, getStoreAsync, persistPhoneOtp, persistUser, toUserDto } from "@/server/store";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const s = await getStoreAsync();
  const user = getAuthUserFromStore(req, s);
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  if (user.authProvider !== "GOOGLE") {
    return NextResponse.json(
      { code: "google_auth_required", message: "Vui lòng đăng nhập bằng tài khoản Google trước." },
      { status: 403 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as { phoneNumber?: string; code?: string };
  const phone = normalizeVietnamPhone(body.phoneNumber);
  const code = (body.code || "").trim();
  if (!phone) return NextResponse.json({ code: "invalid_phone", message: "Số điện thoại không hợp lệ." }, { status: 422 });
  if (!/^\d{6}$/.test(code)) {
    return NextResponse.json({ code: "invalid_otp_format", message: "Mã OTP phải gồm đúng 6 chữ số." }, { status: 422 });
  }

  const otp = [...s.otps].reverse().find((o) => o.userId === user.id && o.phoneNumber === phone && !o.isUsed);
  if (!otp) return NextResponse.json({ code: "otp_not_found", message: "Không tìm thấy mã OTP đang hiệu lực. Hãy bấm gửi lại mã." }, { status: 400 });
  if (otp.expiresAt < Date.now()) {
    return NextResponse.json({ code: "otp_expired", message: "Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới." }, { status: 400 });
  }
  if (otp.attemptCount >= 5) {
    return NextResponse.json({ code: "otp_max_attempts", message: "Bạn đã nhập sai quá 5 lần. Vui lòng gửi lại mã mới." }, { status: 429 });
  }

  otp.attemptCount += 1;
  if (!verifySecret(code, otp.codeHash)) {
    await persistPhoneOtp(otp);
    return NextResponse.json(
      { code: "otp_mismatch", message: `Mã OTP chưa chính xác (còn ${5 - otp.attemptCount} lần thử).` },
      { status: 400 },
    );
  }

  otp.isUsed = true;
  await persistPhoneOtp(otp);
  user.phoneNumber = phone;
  user.phoneVerified = true;
  await persistUser(user);
  return NextResponse.json(toUserDto(user));
}
