import nodemailer from "nodemailer";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildVerificationEmailHtml(params: {
  fullName: string;
  code: string;
  siteOrigin: string;
}): string {
  const digits = params.code.split("");
  const origin = params.siteOrigin.replace(/\/$/, "");
  const photoUrl = `${origin}/media/images/beloved-teacher.jpg`;
  const logoUrl = `${origin}/brand/logo-full-dark.png`;
  const safeName = escapeHtml(params.fullName || "bạn");

  const digitBoxes = digits
    .map(
      (d) => `
      <td align="center" valign="middle" style="padding:0 5px;">
        <div style="width:48px;height:58px;line-height:58px;border-radius:14px;background:#f0fdfa;border:2px solid #0d9488;font-family:'JetBrains Mono','Courier New',monospace;font-size:28px;font-weight:800;color:#0f766e;text-align:center;">
          ${escapeHtml(d)}
        </div>
      </td>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Mã xác nhận đăng nhập ToeicPulse</title>
</head>
<body style="margin:0;padding:0;background-color:#f0f7f6;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f0f7f6;padding:32px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #d5ebe7;box-shadow:0 12px 32px rgba(15,118,110,0.08);">
          <!-- Header -->
          <tr>
            <td align="center" style="background:linear-gradient(135deg,#134e4a 0%,#0f766e 55%,#0d9488 100%);padding:30px 28px 26px;">
              <img
                src="${logoUrl}"
                alt="ToeicPulse"
                height="36"
                style="display:block;height:36px;width:auto;margin:0 auto 12px;"
              />
              <div style="display:inline-block;padding:5px 14px;border-radius:999px;background:rgba(255,255,255,0.16);color:#ccfbf1;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">
                Xác thực đăng nhập Google
              </div>
              <h1 style="margin:14px 0 6px;font-size:24px;line-height:1.25;font-weight:800;color:#ffffff;">
                Mã xác nhận đăng nhập của bạn
              </h1>
              <p style="margin:0;font-size:14px;color:#ccfbf1;">
                Nhập mã 5 chữ số bên dưới để hoàn tất đăng nhập an toàn
              </p>
            </td>
          </tr>

          <!-- Greeting & 5-digit OTP -->
          <tr>
            <td style="padding:30px 28px 18px;">
              <p style="margin:0 0 18px;font-size:15px;line-height:1.65;color:#334155;">
                Xin chào <strong style="color:#0f172a;">${safeName}</strong>,
                <br />
                Bạn vừa yêu cầu đăng nhập vào <strong>ToeicPulse</strong> bằng tài khoản Google. Đây là mã xác nhận gồm <strong>5 chữ số</strong> dành riêng cho phiên này:
              </p>

              <table role="presentation" align="center" cellspacing="0" cellpadding="0" border="0" style="margin:22px auto 14px;">
                <tr>
                  ${digitBoxes}
                </tr>
              </table>

              <p style="margin:0;text-align:center;font-size:12.5px;color:#64748b;">
                Mã có hiệu lực trong <strong style="color:#ea580c;">5 phút</strong> · Vui lòng không chia sẻ mã này với bất kỳ ai.
              </p>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding:8px 28px;">
              <div style="height:1px;background:linear-gradient(90deg,transparent,#cbd5e1,transparent);"></div>
            </td>
          </tr>

          <!-- Beloved Teacher Photo Card -->
          <tr>
            <td align="center" style="padding:18px 28px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:440px;background:#fffbf5;border:1px solid #fed7aa;border-radius:20px;overflow:hidden;">
                <tr>
                  <td style="padding:14px 14px 10px;">
                    <img
                      src="${photoUrl}"
                      alt="đây là giáo Viên mà chủ web gấc iu <3"
                      width="412"
                      style="display:block;width:100%;max-width:412px;height:auto;border-radius:14px;border:1px solid #fde68a;"
                    />
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding:6px 18px 18px;">
                    <p style="margin:0;font-size:16px;font-weight:700;line-height:1.5;color:#c2410c;font-style:italic;">
                      đây là giáo Viên mà chủ web gấc iu &lt;3
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 24px;">
              <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
                Nếu bạn không thực hiện yêu cầu đăng nhập này, bạn có thể yên tâm bỏ qua email này.
                <br />
                © ToeicPulse · Nền tảng luyện thi TOEIC Weakness-First
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function deliverMail(params: {
  toEmail: string;
  subject: string;
  text: string;
  html: string;
}): Promise<{ sent: boolean; provider: string }> {
  // Option 1: Gmail SMTP (GMAIL_USER + GMAIL_APP_PASSWORD)
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.trim();
  if (gmailUser && gmailPass) {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: gmailUser, pass: gmailPass },
    });
    await transporter.sendMail({
      from: `"ToeicPulse" <${gmailUser}>`,
      to: params.toEmail,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    return { sent: true, provider: "GMAIL_SMTP" };
  }

  // Option 2: Resend API (RESEND_API_KEY)
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const from = process.env.EMAIL_FROM?.trim() || "ToeicPulse <onboarding@resend.dev>";
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.toEmail],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    });
    if (!r.ok) throw new Error(`resend_failed_${r.status}`);
    return { sent: true, provider: "RESEND" };
  }

  return { sent: false, provider: "NONE" };
}

export async function sendGoogleLoginOtpEmail(params: {
  toEmail: string;
  fullName: string;
  code: string;
  siteOrigin: string;
}): Promise<{ sent: boolean; provider: string }> {
  const html = buildVerificationEmailHtml({
    fullName: params.fullName,
    code: params.code,
    siteOrigin: params.siteOrigin,
  });
  const subject = `[ToeicPulse] Mã xác nhận đăng nhập: ${params.code}`;
  const text = `Xin chào ${params.fullName},\n\nMã xác nhận đăng nhập Google của bạn tại ToeicPulse là: ${params.code} (hiệu lực 5 phút).\n\nđây là giáo Viên mà chủ web gấc iu <3`;

  return deliverMail({ toEmail: params.toEmail, subject, text, html });
}

export function buildPhoneOtpEmailHtml(params: {
  fullName: string;
  maskedPhone: string;
  code: string;
  siteOrigin?: string;
}): string {
  const digits = params.code.split("");
  const origin = (params.siteOrigin || process.env.NEXT_PUBLIC_SITE_URL || "https://toeicfighter.vercel.app").replace(/\/$/, "");
  const logoUrl = `${origin}/brand/logo-full-dark.png`;
  const safeName = escapeHtml(params.fullName || "bạn");
  const safePhone = escapeHtml(params.maskedPhone);

  const digitBoxes = digits
    .map(
      (d) => `
      <td align="center" valign="middle" style="padding:0 4px;">
        <div style="width:42px;height:52px;line-height:52px;border-radius:12px;background:#f0fdfa;border:2px solid #0d9488;font-family:'JetBrains Mono','Courier New',monospace;font-size:24px;font-weight:800;color:#0f766e;text-align:center;">
          ${escapeHtml(d)}
        </div>
      </td>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Mã OTP xác thực số điện thoại ToeicPulse</title>
</head>
<body style="margin:0;padding:0;background-color:#f0f7f6;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f0f7f6;padding:32px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #d5ebe7;box-shadow:0 12px 32px rgba(15,118,110,0.08);">
          <tr>
            <td align="center" style="background:linear-gradient(135deg,#134e4a 0%,#0f766e 55%,#0d9488 100%);padding:28px;">
              <img
                src="${logoUrl}"
                alt="ToeicPulse"
                height="34"
                style="display:block;height:34px;width:auto;margin:0 auto 12px;"
              />
              <div style="display:inline-block;padding:5px 14px;border-radius:999px;background:rgba(255,255,255,0.16);color:#ccfbf1;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">
                Xác thực SĐT · Test nhanh TOEIC
              </div>
              <h1 style="margin:12px 0 6px;font-size:22px;line-height:1.25;font-weight:800;color:#ffffff;">
                Mã OTP xác thực số điện thoại
              </h1>
              <p style="margin:0;font-size:13.5px;color:#ccfbf1;">
                Dành cho số <strong style="color:#ffffff;">${safePhone}</strong>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:#334155;">
                Xin chào <strong style="color:#0f172a;">${safeName}</strong>,
                <br />
                Đây là mã OTP gồm <strong>6 chữ số</strong> để xác thực số điện thoại <strong>${safePhone}</strong> và mở khóa bài Test nhanh trình độ TOEIC trên ToeicPulse:
              </p>
              <table role="presentation" align="center" cellspacing="0" cellpadding="0" border="0" style="margin:20px auto 14px;">
                <tr>
                  ${digitBoxes}
                </tr>
              </table>
              <p style="margin:0;text-align:center;font-size:12.5px;color:#64748b;">
                Mã có hiệu lực trong <strong style="color:#ea580c;">5 phút</strong> · Không chia sẻ mã này cho người khác.
              </p>
            </td>
          </tr>
          <tr>
            <td align="center" style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 24px;">
              <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
                © ToeicPulse · Nền tảng luyện thi TOEIC Weakness-First
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendPhoneVerificationOtpEmail(params: {
  toEmail: string;
  fullName: string;
  maskedPhone: string;
  code: string;
  siteOrigin?: string;
}): Promise<{ sent: boolean; provider: string }> {
  const html = buildPhoneOtpEmailHtml({
    fullName: params.fullName,
    maskedPhone: params.maskedPhone,
    code: params.code,
    siteOrigin: params.siteOrigin,
  });
  const subject = `[ToeicPulse] Mã OTP xác thực SĐT (${params.maskedPhone}): ${params.code}`;
  const text = `Xin chào ${params.fullName},\n\nMã OTP 6 chữ số để xác thực số điện thoại ${params.maskedPhone} trên ToeicPulse là: ${params.code} (hiệu lực 5 phút).`;

  return deliverMail({ toEmail: params.toEmail, subject, text, html });
}
