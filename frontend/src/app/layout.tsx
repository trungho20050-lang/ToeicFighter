import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "ToeicPulse – Luyện thi TOEIC thông minh",
  description: "Nền tảng luyện thi TOEIC với AI giải thích bẫy, SRS flashcard và phân tích tốc độ làm bài.",
  manifest: "/manifest.json",
  icons: { icon: "/icons/icon.svg" },
};
export const viewport: Viewport = { themeColor: "#4f46e5", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
