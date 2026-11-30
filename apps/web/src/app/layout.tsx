import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { getServerEnv } from "@/lib/env";
import { Providers } from "./providers";
import "./globals.css";

/**
 * FRONTEND 4.2: Plus Jakarta Sans dimuat `next/font` dan diekspos sebagai
 * `--font-jakarta`; `globals.css` memakainya di depan daftar cadangan UIUX.
 */
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  display: "swap",
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  metadataBase: new URL(getServerEnv().WEB_URL),
  applicationName: "Ruang Tumbuh",
  title: {
    default: "Ruang Tumbuh",
    template: "%s · Ruang Tumbuh",
  },
  description:
    "Temukan seminar, workshop, dan kepanitiaan kampus dari organisasi terverifikasi, lalu daftar dalam satu klik.",
  openGraph: {
    type: "website",
    siteName: "Ruang Tumbuh",
    locale: "id_ID",
    title: "Ruang Tumbuh",
    description:
      "Temukan seminar, workshop, dan kepanitiaan kampus dari organisasi terverifikasi.",
  },
  twitter: {
    card: "summary",
    title: "Ruang Tumbuh",
    description:
      "Temukan seminar, workshop, dan kepanitiaan kampus dari organisasi terverifikasi.",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Ruang Tumbuh",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F8FAFC",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={jakarta.variable}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
