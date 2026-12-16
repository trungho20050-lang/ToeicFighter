import { NextResponse } from "next/server";
import {
  generate5DigitCode,
  hashSecret,
  maskEmail,
  parseCookieValue,
  signPendingEmailToken,
  signTrustedDeviceToken,
  TRUSTED_GOOGLE_COOKIE,
  verifyTrustedDeviceToken,
} from "@/server/crypto";
import { sendGoogleLoginOtpEmail } from "@/server/email";
import {
  getStoreAsync,
  isAdminEmail,
  issueSessionAsync,
  nextIdAsync,
  persistEmailOtp,
  persistUser,
  recordUserLogin,
} from "@/server/store";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const stateRaw = url.searchParams.get("state");
  let nextPath = "/dashboard";
  try {
    if (stateRaw) {
      const parsed = JSON.parse(Buffer.from(stateRaw, "base64url").toString("utf8")) as { next?: string };
      if (parsed.next?.startsWith("/")) nextPath = parsed.next;
    }
  } catch { /* ignore invalid state */ }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!code || !clientId || !clientSecret) {
    const fail = new URL("/login", url.origin);
    fail.searchParams.set("oauthError", "google_oauth_failed");
    return NextResponse.redirect(fail);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${url.origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) throw new Error("token_exchange_failed");
    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) throw new Error("missing_access_token");

    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!profileRes.ok) throw new Error("userinfo_failed");
    const profile = (await profileRes.json()) as { email?: string; name?: string; email_verified?: boolean };
    if (!profile.email || !profile.email_verified) throw new Error("email_unverified");

    const email = profile.email.toLowerCase();
    const adminUser = isAdminEmail(email);
    const nowIso = new Date().toISOString();
    const s = await getStoreAsync();
    let user = s.users.find((u) => u.email === email);
    if (!user) {
      user = {
        id: await nextIdAsync(s),
        email,
        passwordHash: hashSecret(crypto.randomUUID()),
        fullName: profile.name?.trim() || email.split("@")[0],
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
      user.lastActiveAt = nowIso;
      if (adminUser) {
        user.role = "ADMIN";
        user.tier = "PRO";
        user.profileCompleted = true;
      }
    }

    if (user.accountStatus === "LOCKED") {
      const fail = new URL("/login", url.origin);
      fail.searchParams.set("oauthError", "account_locked");
      return NextResponse.redirect(fail);
    }

    // Fast path: trusted device cookie verified on this browser -> skip redundant 5-digit OTP
    const trustedCookie = parseCookieValue(req, TRUSTED_GOOGLE_COOKIE);
    const trustedClaims = trustedCookie ? verifyTrustedDeviceToken(trustedCookie) : null;
    if (trustedClaims && trustedClaims.sub === user.id && trustedClaims.email === user.email) {
      recordUserLogin(user);
      await persistUser(user);
      const session = await issueSessionAsync(s, user);
      const callbackUrl = new URL("/auth/callback", url.origin);
      const hash = new URLSearchParams({
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        next: nextPath,
      });
      callbackUrl.hash = hash.toString();

      const res = NextResponse.redirect(callbackUrl);
      res.cookies.set(TRUSTED_GOOGLE_COOKIE, signTrustedDeviceToken({ sub: user.id, email: user.email }), {
        httpOnly: true,
        sameSite: "lax",
        secure: url.protocol === "https:",
        path: "/",
        maxAge: 30 * 86400,
      });
      return res;
    }

    await persistUser(user);

    // First-time / untrusted browser: send 5-digit OTP verification email with beloved teacher photo
    const otpCode = generate5DigitCode();
    const now = Date.now();
    const mailResult = await sendGoogleLoginOtpEmail({
      toEmail: user.email,
      fullName: user.fullName,
      code: otpCode,
      siteOrigin: url.origin,
    });

    if (!mailResult.sent) {
      const fail = new URL(nextPath === "/quick-test" ? "/quick-test" : "/login", url.origin);
      fail.searchParams.set("oauthError", "email_not_configured");
      return NextResponse.redirect(fail);
    }

    const emailOtp = {
      id: await nextIdAsync(s),
      userId: user.id,
      email: user.email,
      codeHash: hashSecret(otpCode),
      expiresAt: now + 300_000,
      attemptCount: 0,
      isUsed: false,
      createdAt: now,
    };
    s.emailOtps.push(emailOtp);
    await persistEmailOtp(emailOtp);

    const pendingToken = signPendingEmailToken({ sub: user.id, email: user.email, next: nextPath }, 600);
    const verifyUrl = new URL("/auth/verify-email", url.origin);
    verifyUrl.searchParams.set("token", pendingToken);
    verifyUrl.searchParams.set("email", maskEmail(user.email));
    verifyUrl.searchParams.set("next", nextPath);
    return NextResponse.redirect(verifyUrl);
  } catch {
    const fail = new URL("/login", url.origin);
    fail.searchParams.set("oauthError", "google_oauth_failed");
    return NextResponse.redirect(fail);
  }
}
