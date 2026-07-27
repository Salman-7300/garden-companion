import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Garden Companion – Dein Pflanzen-Journal",
  description: "Pflege, plane und dokumentiere deine Pflanzen an einem Ort.",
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
