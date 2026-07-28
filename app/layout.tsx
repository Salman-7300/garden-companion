import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Garden Companion – Dein Pflanzen-Journal",
  description: "Pflege, dokumentiere und verfolge deine Pflanzen mit individuellen Profilen und Diagnoseverlauf.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
  formatDetection: { telephone: false },
};

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#60784f" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
