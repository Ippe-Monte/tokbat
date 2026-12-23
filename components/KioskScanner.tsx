"use client";

import { useEffect, useRef, useState } from "react";
import { recordScan, type ScanResult } from "@/app/actions";

type Shown = { id: number; text: string; tone: "ok" | "warn" | "error" };

export default function KioskScanner() {
  const [scanning, setScanning] = useState(false);
  const [shown, setShown] = useState<Shown | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const recentRef = useRef<Map<string, number>>(new Map());
  const counterRef = useRef(0);

  useEffect(() => {
    if (!scanning) return;
    let active = true;
    let scanner: { start: Function; stop: () => Promise<void> } | null = null;

    (async () => {
      const { Html5Qrcode } = await import("html5-qrcode");
      const s = new Html5Qrcode("kiosk-reader");
      scanner = s;
      try {
        await s.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: 240 },
          async (token: string) => {
            // Client-side guard so one card does not fire the server repeatedly.
            const last = recentRef.current.get(token) ?? 0;
            if (Date.now() - last < 3 * 60 * 1000) return;
            recentRef.current.set(token, Date.now());

            const result: ScanResult = await recordScan(token);
            const id = ++counterRef.current;
            if (!result.ok) {
              if (result.reason === "debounce") {
                setShown({ id, tone: "warn", text: `ตอกบัตรซ้ำ กรุณารอ ${result.waitSeconds} วินาที` });
              } else if (result.reason === "invalid") {
                setShown({ id, tone: "error", text: "บัตรนี้ใช้งานไม่ได้" });
              } else {
                setShown({ id, tone: "error", text: "ไม่มีสิทธิ์ใช้งานเครื่องนี้" });
              }
              return;
            }
            const label = result.direction === "IN" ? "เข้างาน" : "ออกงาน";
            const late = result.late ? " (สาย)" : "";
            setShown({ id, tone: "ok", text: `${result.name} · ${result.empNo} · ${label}${late}` });
          },
          () => {},
        );
      } catch {
        if (active) setCameraError("เปิดกล้องไม่ได้ กรุณาอนุญาตการใช้กล้องแล้วลองอีกครั้ง");
      }
    })();

    return () => {
      active = false;
      scanner?.stop().catch(() => {});
    };
  }, [scanning]);

  const toneClass = shown?.tone === "ok"
    ? "bg-green-100 text-green-800"
    : shown?.tone === "warn"
      ? "bg-yellow-100 text-yellow-800"
      : "bg-red-100 text-red-700";

  return (
    <div className="flex flex-col gap-4">
      {!scanning ? (
        <button
          type="button"
          onClick={() => {
            setCameraError(null);
            setScanning(true);
          }}
          className="rounded-3xl bg-blue-600 px-6 py-12 text-2xl font-semibold text-white shadow"
        >
          เริ่มสแกน
        </button>
      ) : (
        <>
          <div id="kiosk-reader" className="overflow-hidden rounded-2xl" />
          <button
            type="button"
            onClick={() => setScanning(false)}
            className="rounded-xl border border-gray-300 px-4 py-3 text-sm"
          >
            หยุดสแกน
          </button>
        </>
      )}
      {cameraError && <p className="text-sm text-red-600">{cameraError}</p>}
      {shown && (
        <p key={shown.id} role="status" className={`rounded-xl p-4 text-center font-medium ${toneClass}`}>
          {shown.text}
        </p>
      )}
    </div>
  );
}
