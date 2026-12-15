import { NextResponse } from "next/server";
import { dbDeleteMediaAsset, dbListMediaAssets } from "@/server/db/repo";
import { deleteR2Object, isR2Configured, isValidR2ObjectKey, listR2Objects } from "@/server/r2";
import { getAuthUserAsync } from "@/server/store";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const user = await getAuthUserAsync(req);
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ quản trị viên mới có quyền truy cập." }, { status: 403 });
  }

  const url = new URL(req.url);
  const folder = url.searchParams.get("folder") || undefined;

  const dbRows = await dbListMediaAssets(folder);
  if (dbRows.length > 0 || !isR2Configured()) {
    return NextResponse.json({ configured: isR2Configured(), items: dbRows });
  }

  try {
    const objs = await listR2Objects(folder ? `${folder}/` : undefined);
    return NextResponse.json({
      configured: true,
      items: objs.map((o) => ({
        objectKey: o.objectKey,
        publicUrl: o.publicUrl,
        folder: o.objectKey.split("/")[0] || "reading",
        mimeType: o.objectKey.endsWith(".mp3") ? "audio/mpeg" : "image/jpeg",
        sizeBytes: o.sizeBytes,
        uploadedBy: null,
        createdAt: o.lastModified,
      })),
    });
  } catch {
    return NextResponse.json({ configured: true, items: dbRows });
  }
}

export async function DELETE(req: Request) {
  const user = await getAuthUserAsync(req);
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ quản trị viên mới có quyền xóa." }, { status: 403 });
  }
  const url = new URL(req.url);
  const key = (url.searchParams.get("key") || "").trim();
  if (!isValidR2ObjectKey(key)) {
    return NextResponse.json({ error: "Khóa tệp không hợp lệ." }, { status: 400 });
  }
  if (isR2Configured()) {
    await deleteR2Object(key).catch(() => undefined);
  }
  await dbDeleteMediaAsset(key);
  return new NextResponse(null, { status: 204 });
}
