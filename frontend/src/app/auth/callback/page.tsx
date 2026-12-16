"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";
import { BrandLogo } from "@/components/BrandLogo";
import { Spinner } from "@/components/ui";
import type { User } from "@/types/toeic";

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    const params = new URLSearchParams(hash);
    const accessToken = params.get("accessToken");
    const refreshToken = params.get("refreshToken");
    const next = params.get("next")?.startsWith("/") ? params.get("next")! : "/dashboard";

    if (!accessToken || !refreshToken) {
      router.replace("/login?oauthError=google_oauth_failed");
      return;
    }

    useAuthStore.getState().setTokens(accessToken, refreshToken);
    api
      .get<User>("/users/me")
      .then((user) => {
        useAuthStore.getState().setSession(accessToken, refreshToken, user);
        const mustCompleteProfile =
          user.authProvider === "GOOGLE" &&
          user.profileCompleted === false &&
          user.role !== "ADMIN";
        if (mustCompleteProfile) {
          router.replace(`/auth/complete-profile?next=${encodeURIComponent(next)}`);
        } else {
          router.replace(next);
        }
      })
      .catch(() => {
        useAuthStore.getState().logout();
        router.replace("/login?oauthError=google_oauth_failed");
      });
  }, [router]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--color-canvas)]">
      <BrandLogo variant="full" theme="light" size="md" />
      <Spinner label="Đang hoàn tất đăng nhập Google…" />
    </div>
  );
}
