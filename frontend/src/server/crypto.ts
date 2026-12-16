import crypto from "node:crypto";

const JWT_SECRET = process.env.JWT_SECRET || "toeicpulse-vercel-jwt-secret-key-32chars-min!";
const b64url = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");

export interface JwtClaims {
  sub: number;
  email: string;
  role: "USER" | "ADMIN";
  exp: number;
}

export function signAccessToken(payload: Omit<JwtClaims, "exp">, ttlSec = 7200): string {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec }));
  const sig = crypto.createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

export function verifyAccessToken(token: string): JwtClaims | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [h, b, sig] = parts;
    const expected = crypto.createHmac("sha256", JWT_SECRET).update(`${h}.${b}`).digest("base64url");
    const a = Buffer.from(sig);
    const c = Buffer.from(expected);
    if (a.length !== c.length || !crypto.timingSafeEqual(a, c)) return null;
    const claims = JSON.parse(Buffer.from(b, "base64url").toString("utf8")) as JwtClaims;
    if (!claims.exp || claims.exp < Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}

export function createRefreshTokenValue(): string {
  return crypto.randomBytes(48).toString("base64url");
}

export function hashSecret(raw: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(raw, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifySecret(raw: string, stored: string): boolean {
  const [salt, hex] = stored.split(":");
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(raw, salt, 32);
  const expected = Buffer.from(hex, "hex");
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function generate5DigitCode(): string {
  return String(crypto.randomInt(10000, 100000));
}

export interface PendingEmailClaims {
  purpose: "email_otp";
  sub: number;
  email: string;
  next: string;
  exp: number;
}

export function signPendingEmailToken(payload: Omit<PendingEmailClaims, "purpose" | "exp">, ttlSec = 600): string {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify({ ...payload, purpose: "email_otp", exp: Math.floor(Date.now() / 1000) + ttlSec }));
  const sig = crypto.createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

export function verifyPendingEmailToken(token: string): PendingEmailClaims | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [h, b, sig] = parts;
    const expected = crypto.createHmac("sha256", JWT_SECRET).update(`${h}.${b}`).digest("base64url");
    const a = Buffer.from(sig);
    const c = Buffer.from(expected);
    if (a.length !== c.length || !crypto.timingSafeEqual(a, c)) return null;
    const claims = JSON.parse(Buffer.from(b, "base64url").toString("utf8")) as PendingEmailClaims;
    if (claims.purpose !== "email_otp" || !claims.exp || claims.exp < Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}

export const TRUSTED_GOOGLE_COOKIE = "tp_trusted_google";

export interface TrustedDeviceClaims {
  purpose: "trusted_google";
  sub: number;
  email: string;
  exp: number;
}

export function signTrustedDeviceToken(
  payload: Omit<TrustedDeviceClaims, "purpose" | "exp">,
  ttlSec = 30 * 86400,
): string {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(
    JSON.stringify({ ...payload, purpose: "trusted_google", exp: Math.floor(Date.now() / 1000) + ttlSec }),
  );
  const sig = crypto.createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

export function verifyTrustedDeviceToken(token: string): TrustedDeviceClaims | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [h, b, sig] = parts;
    const expected = crypto.createHmac("sha256", JWT_SECRET).update(`${h}.${b}`).digest("base64url");
    const a = Buffer.from(sig);
    const c = Buffer.from(expected);
    if (a.length !== c.length || !crypto.timingSafeEqual(a, c)) return null;
    const claims = JSON.parse(Buffer.from(b, "base64url").toString("utf8")) as TrustedDeviceClaims;
    if (claims.purpose !== "trusted_google" || !claims.exp || claims.exp < Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}

export function parseCookieValue(req: Request, name: string): string | null {
  const hdr = req.headers.get("cookie");
  if (!hdr) return null;
  const pairs = hdr.split(";");
  for (const pair of pairs) {
    const eq = pair.indexOf("=");
    if (eq === -1) continue;
    const key = pair.slice(0, eq).trim();
    if (key === name) {
      try {
        return decodeURIComponent(pair.slice(eq + 1).trim());
      } catch {
        return pair.slice(eq + 1).trim();
      }
    }
  }
  return null;
}

export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!name || !domain) return "***";
  const visible = name.length <= 2 ? name[0] : name.slice(0, 2);
  return `${visible}***@${domain}`;
}

const VN_PHONE_RE = /^(0|\+84)(3|5|7|8|9)\d{8}$/;

export function normalizeVietnamPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let compact = raw.trim().replace(/[\s\-().]/g, "");
  if (compact.startsWith("84") && compact.length === 11) compact = "+" + compact;
  if (!VN_PHONE_RE.test(compact)) return null;
  return compact.startsWith("0") ? "+84" + compact.slice(1) : compact;
}

export function maskPhone(normalized: string): string {
  if (normalized.length < 6) return "****";
  return `${normalized.slice(0, 4)}****${normalized.slice(-3)}`;
}
