import { NextResponse } from "next/server";
import { hashSecret } from "@/server/crypto";
import { getStore, issueSession } from "@/server/store";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { email?: string; fullName?: string };
    const email = (body.email?.trim() || "google.demo@toeicpulse.vn").toLowerCase();
    const s = getStore();
    let user = s.users.find((u) => u.email === email);
    if (!user) {
      user = {
        id: ++s.seq,
        email,
        passwordHash: hashSecret(crypto.randomUUID()),
        fullName: body.fullName?.trim() || "Google User",
        role: "USER",
        tier: "FREE",
        authProvider: "GOOGLE",
        phoneNumber: null,
        phoneVerified: false,
        targetScore: 650,
        examDate: null,
        streakDays: 0,
        lastStudyDate: null,
        lastSprintDate: null,
        hasCompletedPlacement: false,
      };
      s.users.push(user);
    } else {
      user.authProvider = "GOOGLE";
    }
    return NextResponse.json(issueSession(s, user));
  } catch {
    return NextResponse.json({ error: "Lỗi đăng nhập Google." }, { status: 400 });
  }
}
