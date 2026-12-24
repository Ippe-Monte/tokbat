"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export default function InstallApp() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) setInstalled(true);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) {
    return <p className="px-4 py-3 text-sm text-[var(--muted)]">ติดตั้งแอพแล้ว</p>;
  }

  async function install() {
    setMessage(null);
    if (deferred) {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      setDeferred(null);
      if (outcome === "accepted") setInstalled(true);
      return;
    }
    // iOS Safari and browsers without the prompt: show manual steps.
    setShowIosHelp((v) => !v);
    setMessage("ถ้าไม่มีหน้าต่างติดตั้ง ให้ใช้เมนูแชร์หรือเมนูของเบราว์เซอร์ แล้วเลือก \"เพิ่มไปยังหน้าจอโฮม\" หรือ \"ติดตั้งแอป\"");
  }

  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <button
        type="button"
        onClick={install}
        className="w-full rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-medium text-white"
      >
        ติดตั้งแอพ
      </button>
      {showIosHelp && message && <p className="text-xs text-[var(--muted)]">{message}</p>}
    </div>
  );
}
