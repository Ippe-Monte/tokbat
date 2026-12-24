"use client";

import { useEffect, useState } from "react";

// Banner shown on app start for about 2.2 seconds, then fades out.
export default function Splash() {
  const [gone, setGone] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const fade = setTimeout(() => setGone(true), 2200);
    const remove = setTimeout(() => setHidden(true), 2600);
    return () => {
      clearTimeout(fade);
      clearTimeout(remove);
    };
  }, []);

  if (hidden) return null;
  return (
    <div
      className={`fixed inset-0 z-[200] flex items-center justify-center bg-white p-6 transition-opacity duration-300 ${gone ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/banner.jpg" alt="ตอกบัตร (TokBat)" className="w-full max-w-[380px] rounded-[18px]" />
    </div>
  );
}
