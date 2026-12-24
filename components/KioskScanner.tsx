"use client";

import { useEffect, useRef, useState } from "react";
import { recordScan, type ScanResult } from "@/app/actions";
import Icon from "@/components/Icon";

type Shown = { id: number; text: string; tone: "ok" | "warn" | "error" };
type Mode = "IN" | "OUT";

export default function KioskScanner() {
  const [mode, setMode] = useState<Mode>("IN");
  const [scanning, setScanning] = useState(false);
  const [shown, setShown] = useState<Shown | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  // Size (px) of the square the scanner really decodes; the on-screen frame uses the same number.
  const [boxPx, setBoxPx] = useState(220);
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
          {
            fps: 10,
            qrbox: (w: number, h: number) => {
              const size = Math.max(120, Math.floor(Math.min(w, h) * 0.65));
              setBoxPx(size);
              return { width: size, height: size };
            },
          },
          async (token: string) => {
            // Client-side guard so one card does not fire the server repeatedly.
            const last = recentRef.current.get(token) ?? 0;
            if (Date.now() - last < 3 * 60 * 1000) return;
            recentRef.current.set(token, Date.now());

            const result: ScanResult = await recordScan(token, mode);
            const id = ++counterRef.current;
            if (!result.ok) {
              if (result.reason === "debounce") {
                setShown({ id, tone: "warn", text: `ตอกบัตรซ้ำ กรุณารอ ${result.waitSeconds} วินาที` });
              } else if (result.reason === "duplicate") {
                setShown({ id, tone: "warn", text: `บัตรนี้ลงเวลา${result.direction === "IN" ? "เข้างาน" : "ออกงาน"}ไปแล้ววันนี้` });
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
    ? "bg-[var(--ok-soft)] text-[var(--ok)]"
    : shown?.tone === "warn"
      ? "bg-[var(--warn-soft)] text-[var(--warn)]"
      : "bg-[var(--danger-soft)] text-[var(--danger)]";

  return (
    <div className="flex flex-col">
      <div className="mb-3 mt-1 grid grid-cols-2 gap-2.5">
        <button type="button" onClick={() => setMode("IN")} aria-pressed={mode === "IN"} className={`modebtn in ${mode === "IN" ? "on" : ""}`}>
          เข้างาน<small>CHECK-IN</small>
        </button>
        <button type="button" onClick={() => setMode("OUT")} aria-pressed={mode === "OUT"} className={`modebtn out ${mode === "OUT" ? "on" : ""}`}>
          ออกงาน<small>CHECK-OUT</small>
        </button>
      </div>

      {!scanning ? (
        <button
          type="button"
          onClick={() => {
            setCameraError(null);
            setScanning(true);
          }}
          className="startbig"
        >
          <span className="startic">
            <Icon name="scan" size={56} />
          </span>
          <span className="startt">เริ่มสแกน</span>
          <span className="starts">แตะเพื่อเปิดกล้อง{mode === "IN" ? "เข้างาน" : "ออกงาน"}</span>
        </button>
      ) : (
        <>
          <div className="vf">
            <div id="kiosk-reader" />
            <div className="frame" style={{ width: boxPx, height: boxPx }}>
              <div className="sl" />
            </div>
            <div className="lbl">วางบัตร QR ในกรอบ</div>
          </div>
          <div className="card stat">
            <span className="muted">{mode === "IN" ? "โหมดเข้างาน" : "โหมดออกงาน"}</span>
            <button type="button" onClick={() => setScanning(false)} className="pill">
              ปิดกล้อง
            </button>
          </div>
        </>
      )}
      {cameraError && <p className="mb-3 text-sm text-[var(--danger)]">{cameraError}</p>}
      {shown && (
        <p key={shown.id} role="status" className={`mb-3 rounded-xl p-4 text-center font-medium ${toneClass}`}>
          {shown.text}
        </p>
      )}
    </div>
  );
}
