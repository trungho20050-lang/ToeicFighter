import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export type MediaFolder = "reading" | "listening-image" | "audio";

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

function readR2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucketName = process.env.R2_BUCKET_NAME?.trim();
  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    return null;
  }
  const publicUrl = (process.env.R2_PUBLIC_URL?.trim() || "").replace(/\/+$/, "");
  return { accountId, accessKeyId, secretAccessKey, bucketName, publicUrl };
}

export function isR2Configured(): boolean {
  return readR2Config() !== null;
}

let _s3: S3Client | null = null;
let _s3Sig = "";

function getR2Client(): { client: S3Client; config: R2Config } {
  const config = readR2Config();
  if (!config) {
    throw new Error("Cloudflare R2 is not configured.");
  }
  const sig = `${config.accountId}:${config.accessKeyId}:${config.bucketName}`;
  if (!_s3 || _s3Sig !== sig) {
    _s3 = new S3Client({
      region: "auto",
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
    _s3Sig = sig;
  }
  return { client: _s3, config };
}

const IMAGE_MIME_EXT: Record<string, string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};

const AUDIO_MIME_EXT: Record<string, string[]> = {
  "audio/mpeg": [".mp3"],
  "audio/mp3": [".mp3"],
  "audio/wav": [".wav"],
  "audio/x-wav": [".wav"],
  "audio/mp4": [".m4a"],
  "audio/x-m4a": [".m4a"],
  "audio/aac": [".m4a", ".aac"],
  "audio/ogg": [".ogg"],
  "audio/webm": [".webm"],
};

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_AUDIO_BYTES = 50 * 1024 * 1024; // 50 MB

export function validateUploadSpec(params: {
  filename: string;
  contentType: string;
  sizeBytes: number;
  folder: string;
}): { ok: true; folder: MediaFolder; ext: string; safeSlug: string } | { ok: false; error: string } {
  const folder = params.folder as MediaFolder;
  if (!["reading", "listening-image", "audio"].includes(folder)) {
    return { ok: false, error: "Thư mục lưu trữ không hợp lệ." };
  }

  const name = (params.filename || "").trim();
  const extMatch = name.toLowerCase().match(/\.[a-z0-9]+$/);
  const ext = extMatch?.[0] ?? "";
  if (!ext) {
    return { ok: false, error: "Tên tệp thiếu phần mở rộng (.jpg, .png, .webp, .mp3...)." };
  }

  const ct = (params.contentType || "").split(";")[0].trim().toLowerCase();
  const isAudio = folder === "audio";
  const maxSize = isAudio ? MAX_AUDIO_BYTES : MAX_IMAGE_BYTES;
  if (!Number.isFinite(params.sizeBytes) || params.sizeBytes <= 0 || params.sizeBytes > maxSize) {
    return {
      ok: false,
      error: `Dung lượng tệp vượt quá giới hạn (${isAudio ? "tối đa 50 MB" : "tối đa 10 MB"}).`,
    };
  }

  if (isAudio) {
    const allowedExts = AUDIO_MIME_EXT[ct];
    if (!allowedExts || !allowedExts.includes(ext)) {
      return { ok: false, error: "Chỉ chấp nhận file âm thanh hợp lệ (.mp3, .wav, .m4a, .ogg, .webm)." };
    }
  } else {
    if (ext === ".svg" || ct === "image/svg+xml") {
      return { ok: false, error: "Ảnh Reading/Listening phải là ảnh thật (.jpg, .png, .webp), không dùng SVG." };
    }
    const allowedExts = IMAGE_MIME_EXT[ct];
    if (!allowedExts || !allowedExts.includes(ext)) {
      return { ok: false, error: "Chỉ chấp nhận ảnh thật định dạng .jpg, .jpeg, .png hoặc .webp." };
    }
  }

  const base = name.slice(0, -ext.length);
  const safeSlug =
    base
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "media";

  return { ok: true, folder, ext, safeSlug };
}

export function isValidR2ObjectKey(key: string): boolean {
  if (!key || key.includes("..") || key.startsWith("/")) return false;
  return /^(reading|listening-image|audio)\/[a-z0-9._/-]+$/i.test(key);
}

export async function createR2PresignedUpload(params: {
  filename: string;
  contentType: string;
  sizeBytes: number;
  folder: string;
}) {
  const checked = validateUploadSpec(params);
  if (!checked.ok) {
    throw new Error(checked.error);
  }
  const { client, config } = getR2Client();
  const ym = new Date().toISOString().slice(0, 7).replace("-", "");
  const rand = crypto.randomUUID().slice(0, 8);
  const objectKey = `${checked.folder}/${ym}/${Date.now()}-${rand}-${checked.safeSlug}${checked.ext}`;

  const cmd = new PutObjectCommand({
    Bucket: config.bucketName,
    Key: objectKey,
    ContentType: params.contentType.split(";")[0].trim().toLowerCase(),
  });
  const uploadUrl = await getSignedUrl(client, cmd, { expiresIn: 600 });

  const publicUrl = config.publicUrl
    ? `${config.publicUrl}/${objectKey}`
    : `/api/media/sign?key=${encodeURIComponent(objectKey)}`;

  return {
    objectKey,
    uploadUrl,
    publicUrl,
    expiresInSec: 600,
    folder: checked.folder,
  };
}

export async function createR2SignedReadUrl(objectKey: string, expiresInSec = 1800): Promise<string> {
  if (!isValidR2ObjectKey(objectKey)) {
    throw new Error("Invalid media object key.");
  }
  const { client, config } = getR2Client();
  const cmd = new GetObjectCommand({
    Bucket: config.bucketName,
    Key: objectKey,
  });
  return getSignedUrl(client, cmd, { expiresIn: expiresInSec });
}

export async function deleteR2Object(objectKey: string): Promise<void> {
  if (!isValidR2ObjectKey(objectKey)) {
    throw new Error("Invalid media object key.");
  }
  const { client, config } = getR2Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: config.bucketName,
      Key: objectKey,
    }),
  );
}

export async function listR2Objects(prefix?: string) {
  const { client, config } = getR2Client();
  const res = await client.send(
    new ListObjectsV2Command({
      Bucket: config.bucketName,
      Prefix: prefix && isValidR2ObjectKey(prefix + "x") ? prefix : undefined,
      MaxKeys: 200,
    }),
  );
  return (res.Contents ?? [])
    .filter((o) => Boolean(o.Key))
    .map((o) => {
      const key = o.Key!;
      return {
        objectKey: key,
        publicUrl: config.publicUrl
          ? `${config.publicUrl}/${key}`
          : `/api/media/sign?key=${encodeURIComponent(key)}`,
        sizeBytes: Number(o.Size ?? 0),
        lastModified: o.LastModified?.toISOString() ?? new Date().toISOString(),
      };
    });
}
