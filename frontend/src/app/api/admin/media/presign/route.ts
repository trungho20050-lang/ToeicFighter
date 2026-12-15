import { NextResponse } from "next/server";
import { dbSaveMediaAsset } from "@/server/db/repo";
import { createR2PresignedUpload, isR2Configured, validateUploadSpec } from "@/server/r2";
import { getAuthUserAsync } from "@/server/store";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await getAuthUserAsync(req);
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ quản trị viên mới được tải media lên Cloudflare R2." }, { status: 403 });
  }
  if (!isR2Configured()) {
    return NextResponse.json(
      {
        code: "r2_not_configured",
        error: "Cloudflare R2 chưa được cấu hình (thiếu R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_BUCKET_NAME).",
      },
      { status: 503 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    filename?: string;
    contentType?: string;
    sizeBytes?: number;
    folder?: string;
  };

  const check = validateUploadSpec({
    filename: body.filename || "",
    contentType: body.contentType || "",
    sizeBytes: Number(body.sizeBytes || 0),
    folder: body.folder || "reading",
  });
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 422 });
  }

  try {
    const signed = await createR2PresignedUpload({
      filename: body.filename!,
      contentType: body.contentType!,
      sizeBytes: Number(body.sizeBytes),
      folder: check.folder,
    });
    await dbSaveMediaAsset({
      objectKey: signed.objectKey,
      publicUrl: signed.publicUrl,
      folder: signed.folder,
      mimeType: (body.contentType || "").split(";")[0].trim().toLowerCase(),
      sizeBytes: Number(body.sizeBytes),
      uploadedBy: user.id,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json(signed);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không tạo được liên kết upload R2." },
      { status: 500 },
    );
  }
}
