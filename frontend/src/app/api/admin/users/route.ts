import { NextResponse } from "next/server";
import { buildAdminUsers } from "@/server/adminUsers";
import {
  getAuthUserFromStore,
  getStoreAsync,
  persistUser,
  revokeUserRefreshTokens,
  toUserDto,
} from "@/server/store";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const store = await getStoreAsync();
  const user = getAuthUserFromStore(req, store);
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ quản trị viên mới có quyền truy cập." }, { status: 403 });
  }

  const url = new URL(req.url);
  return NextResponse.json(
    buildAdminUsers(store, {
      q: url.searchParams.get("q") || "",
      activity: url.searchParams.get("activity") || "ALL",
      provider: url.searchParams.get("provider") || "ALL",
      tier: url.searchParams.get("tier") || "ALL",
    }),
  );
}

export async function PATCH(req: Request) {
  const store = await getStoreAsync();
  const user = getAuthUserFromStore(req, store);
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ quản trị viên mới có quyền cập nhật." }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    userId?: unknown;
    tier?: unknown;
    targetScore?: unknown;
    action?: unknown;
  };
  const userId = Number(body.userId);
  if (!Number.isFinite(userId) || userId <= 0) {
    return NextResponse.json({ error: "userId không hợp lệ." }, { status: 400 });
  }

  const target = store.users.find((u) => u.id === userId);
  if (!target) {
    return NextResponse.json({ error: "Không tìm thấy người dùng." }, { status: 404 });
  }

  if (body.action !== undefined) {
    const action = String(body.action).toUpperCase();
    if (target.role === "ADMIN") {
      return NextResponse.json({ error: "Không thể khóa hoặc cưỡng chế đăng xuất tài khoản Quản trị viên." }, { status: 400 });
    }
    const nowIso = new Date().toISOString();
    if (action === "LOCK") {
      target.accountStatus = "LOCKED";
      target.isLoggedIn = false;
      target.lastLogoutAt = nowIso;
      for (const rt of store.refreshTokens) {
        if (rt.userId === target.id) rt.revoked = true;
      }
      await revokeUserRefreshTokens(target.id);
    } else if (action === "UNLOCK") {
      target.accountStatus = "ACTIVE";
    } else if (action === "FORCE_LOGOUT") {
      target.isLoggedIn = false;
      target.lastLogoutAt = nowIso;
      for (const rt of store.refreshTokens) {
        if (rt.userId === target.id) rt.revoked = true;
      }
      await revokeUserRefreshTokens(target.id);
    } else {
      return NextResponse.json({ error: "Hành động không hợp lệ." }, { status: 422 });
    }
  }

  if (body.tier !== undefined) {
    const nextTier = String(body.tier).toUpperCase();
    if (nextTier !== "FREE" && nextTier !== "PRO") {
      return NextResponse.json({ error: "Gói tài khoản không hợp lệ." }, { status: 422 });
    }
    target.tier = nextTier;
  }

  if (body.targetScore !== undefined && body.targetScore !== null) {
    const n = Number(body.targetScore);
    if (Number.isFinite(n)) {
      target.targetScore = Math.round(Math.max(250, Math.min(990, n)) / 5) * 5;
    }
  }

  await persistUser(target);
  return NextResponse.json(toUserDto(target));
}
