import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/jersey-15/400.css";
import "@fontsource-variable/nunito/index.css";
import { T } from "@/i18n/tn";
import "./globals.css";

export const metadata: Metadata = {
  title: T.title,
  description: T.description,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#0a0d2a",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="aeb-Latn">
      <body className="antialiased">{children}</body>
    </html>
  );
}
