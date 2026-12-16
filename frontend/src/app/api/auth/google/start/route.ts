import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const nextPath = url.searchParams.get("next")?.startsWith("/") ? url.searchParams.get("next")! : "/dashboard";
  const loginHint = url.searchParams.get("login_hint")?.trim() || "";
  const forceSwitch = url.searchParams.get("switch") === "1";
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();

  if (!clientId) {
    const back = new URL(nextPath === "/quick-test" ? "/quick-test" : "/login", url.origin);
    back.searchParams.set("oauthError", "google_not_configured");
    return NextResponse.redirect(back);
  }

  const redirectUri = `${url.origin}/api/auth/google/callback`;
  const state = Buffer.from(JSON.stringify({ next: nextPath })).toString("base64url");
  const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleUrl.searchParams.set("client_id", clientId);
  googleUrl.searchParams.set("redirect_uri", redirectUri);
  googleUrl.searchParams.set("response_type", "code");
  googleUrl.searchParams.set("scope", "openid email profile");
  if (loginHint && !forceSwitch) {
    googleUrl.searchParams.set("login_hint", loginHint);
  } else {
    googleUrl.searchParams.set("prompt", "select_account");
  }
  googleUrl.searchParams.set("state", state);

  return NextResponse.redirect(googleUrl);
}
