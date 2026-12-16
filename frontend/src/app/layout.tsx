import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { AppShell } from "@/components/AppShell";

const fontDisplay = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

const fontSans = Inter({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const fontMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ToeicPulse — Luyện thi TOEIC Cá nhân hóa theo Điểm mù",
    template: "%s | ToeicPulse",
  },
  description:
    "Nền tảng luyện thi TOEIC Weakness-First: phòng thi chia đôi màn hình, AI phân tích bẫy, Flashcard SRS SM-2 và Daily Sprint 15 phút mỗi ngày.",
  manifest: "/manifest.json",
  icons: {
    icon: "/brand/logo-mark.png",
    apple: "/brand/icon-192.png",
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "ToeicPulse",
    title: "ToeicPulse — Luyện thi TOEIC Cá nhân hóa theo Điểm mù",
    description:
      "Chẩn đoán năng lực 7 Part trong 15 phút, phòng thi giả lập Split-Screen, AI phân tích bẫy và Flashcard SRS SM-2.",
    images: ["/brand/icon-512.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "ToeicPulse — Luyện thi TOEIC thông minh",
    description: "Xóa đúng điểm mù, tăng điểm TOEIC nhanh trong 15 phút mỗi ngày.",
    images: ["/brand/icon-512.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#0d9488",
  width: "device-width",
  initialScale: 1,
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "ToeicPulse",
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web, PWA",
  inLanguage: "vi",
  description:
    "Nền tảng luyện thi TOEIC cá nhân hóa theo điểm mù kết hợp AI phân tích bẫy, Flashcard SRS SM-2 và Daily Sprint 15 phút.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "VND",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="vi"
      className={`${fontDisplay.variable} ${fontSans.variable} ${fontMono.variable}`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="font-sans">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
