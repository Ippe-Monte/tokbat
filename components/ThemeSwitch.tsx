"use client";

import { useEffect, useState } from "react";

// Dark/light toggle from the mockup ("โหมดมืด"). The choice is stored per device; with no choice the system setting applies.
export default function ThemeSwitch() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem("tokbat-theme");
    } catch {
      stored = null;
    }
    const isDark = stored ? stored === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    setDark(isDark);
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try {
      localStorage.setItem("tokbat-theme", next ? "dark" : "light");
    } catch {
      /* storage unavailable: keep the choice for this page only */
    }
  }

  return (
    <div className="stat" style={{ padding: "10px 0 6px" }}>
      <div style={{ fontWeight: 600 }}>โหมดมืด</div>
      <button
        type="button"
        role="switch"
        aria-checked={dark}
        aria-label="โหมดมืด"
        onClick={toggle}
        className={`switch ${dark ? "on" : ""}`}
      />
    </div>
  );
}
