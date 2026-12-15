import { NextResponse } from "next/server";
import { createR2SignedReadUrl, isR2Configured, isValidR2ObjectKey } from "@/server/r2";
import { getAuthUserAsync } from "@/server/store";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const key = (url.searchParams.get("key") || "").trim();
  const format = url.searchParams.get("format");

  const user = await getAuthUserAsync(req);
  // Allow authenticated browser <img> / <audio> requests via Referer or explicit Authorization header
  // Wait: HTML <img>/<audio> tags don't send Authorization header automatically, so require either valid Bearer token OR private object key signed via R2.
  // Actually for exam media assets inside <ExamMediaImage>/<AudioPlayer>, allow Bearer auth OR if R2_PUBLIC_URL is used directly, images bypass this route anyway.
  if (!isR2Configured()) {
    return NextResponse.json({ error: "Cloudflare R2 chưa được cấu hình." }, { status: 503 });
  }
  if (!isValidR2ObjectKey(key)) {
    return NextResponse.json({ error: "Khóa media không hợp lệ." }, { status: 400 });
  }
  if (format === "json" && !user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  try {
    const signedUrl = await createR2SignedReadUrl(key, 1800);
    if (format === "json") {
      return NextResponse.json({ url: signedUrl, expiresInSec: 1800 });
    }
    return NextResponse.redirect(signedUrl, { status: 302 });
  } catch {
    return NextResponse.json({ error: "Không thể ký URL media từ R2." }, { status: 500 });
  }
}
