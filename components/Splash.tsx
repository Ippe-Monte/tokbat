"use client";

import { useEffect, useState } from "react";

// Banner shown once per browser session for about 1 second, then fades out.
// It never blocks taps (pointer-events-none), so buttons work right away.
export default function Splash() {
  const [seen] = useState(() => {
    try {
      return typeof window !== "undefined" && sessionStorage.getItem("tokbat-splash") === "1";
    } catch {
      return false;
    }
  });
  const [gone, setGone] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem("tokbat-splash", "1");
    } catch {}
    const fade = setTimeout(() => setGone(true), 900);
    const remove = setTimeout(() => setHidden(true), 1200);
    return () => {
      clearTimeout(fade);
      clearTimeout(remove);
    };
  }, []);

  if (hidden || seen) return null;
  return (
    <div
      className={`pointer-events-none fixed inset-0 z-[200] flex items-center justify-center bg-white p-6 transition-opacity duration-300 ${gone ? "opacity-0" : "opacity-100"}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/banner.jpg" alt="ตอกบัตร (TokBat)" className="w-full max-w-[380px] rounded-[18px]" />
    </div>
  );
}
