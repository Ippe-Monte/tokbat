"use client";

import { useEffect } from "react";

// Registers the service worker on every page so Chrome can offer "install app" from any screen.
export default function SwRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
  }, []);
  return null;
}
