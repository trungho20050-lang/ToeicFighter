import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User } from "@/types/toeic";

export interface RememberedUser {
  email: string;
  fullName: string;
  authProvider: "LOCAL" | "GOOGLE";
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: User | null;
  rememberedUser: RememberedUser | null;
  hydrated: boolean;
  setSession: (a: string, r: string, u: User) => void;
  setUser: (u: User) => void;
  setTokens: (a: string, r: string) => void;
  logout: () => void;
  clearRememberedUser: () => void;
}

function toRemembered(u: User | null): RememberedUser | null {
  if (!u || !u.email) return null;
  return {
    email: u.email,
    fullName: u.fullName || u.email.split("@")[0],
    authProvider: u.authProvider === "GOOGLE" ? "GOOGLE" : "LOCAL",
  };
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      rememberedUser: null,
      hydrated: false,
      setSession: (accessToken, refreshToken, user) =>
        set({
          accessToken,
          refreshToken,
          user,
          rememberedUser: toRemembered(user),
        }),
      setUser: (user) =>
        set((s) => ({
          user,
          rememberedUser: toRemembered(user) ?? s.rememberedUser,
        })),
      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),
      logout: () => set({ accessToken: null, refreshToken: null, user: null }),
      clearRememberedUser: () => set({ rememberedUser: null }),
    }),
    {
      name: "toeicpulse-auth",
      partialize: (s) => ({
        accessToken: s.accessToken,
        refreshToken: s.refreshToken,
        user: s.user,
        rememberedUser: s.rememberedUser,
      }),
      onRehydrateStorage: () => () => {
        useAuthStore.setState({ hydrated: true });
      },
    },
  ),
);
