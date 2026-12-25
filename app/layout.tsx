import type { Metadata } from "next";
import { Suspense } from "react";
import "@fontsource/noto-sans-thai/400.css";
import "@fontsource/noto-sans-thai/700.css";
import "./globals.css";
import Splash from "@/components/Splash";
import SwRegister from "@/components/SwRegister";
import TabBar from "@/components/TabBar";
import ViewSwitch from "@/components/ViewSwitch";
import AppHeader from "@/components/AppHeader";
import TourGate from "@/components/TourGate";

export const metadata: Metadata = {
  title: "ตอกบัตร (TokBat)",
  description: "ระบบตอกบัตรพนักงานด้วย QR",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "ตอกบัตร", statusBarStyle: "default" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <Splash />
        <SwRegister />
        <div className="app-shell">
          <Suspense fallback={null}>
            <AppHeader />
          </Suspense>
          <Suspense fallback={null}>
            <ViewSwitch />
          </Suspense>
          {children}
        </div>
        <Suspense fallback={null}>
          <TourGate />
        </Suspense>
        <Suspense fallback={null}>
          <TabBar />
        </Suspense>
      </body>
    </html>
  );
}
