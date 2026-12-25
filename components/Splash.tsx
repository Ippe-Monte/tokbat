"use client";

import { useEffect, useState } from "react";

// Welcome screen shown once per browser session for about 1.3 seconds, then fades out.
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
    const fade = setTimeout(() => setGone(true), 1300);
    const remove = setTimeout(() => setHidden(true), 1700);
    return () => {
      clearTimeout(fade);
      clearTimeout(remove);
    };
  }, []);

  if (hidden || seen) return null;
  return (
    <div className={`splash ${gone ? "splash-out" : ""}`} aria-hidden="true">
      <span className="sp-blob sp-b1" />
      <span className="sp-blob sp-b2" />
      <span className="sp-blob sp-b3" />
      <div className="sp-wm" />
      <div className="sp-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon-rounded-512.png" alt="" className="sp-icon" />
        <div className="sp-name">ตอกบัตร</div>
        <div className="sp-sub">TokBat by Monte</div>
        <div className="sp-tag">สแกนปุ๊บ เข้างานปั๊บ จบในรูปเดียว</div>
        <div className="sp-dots"><i /><i /><i /></div>
      </div>
    </div>
  );
}
