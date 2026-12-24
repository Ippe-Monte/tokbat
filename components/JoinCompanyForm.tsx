"use client";

import { useEffect, useRef, useState } from "react";
import { joinCompany } from "@/app/actions";

// QR content may be the bare invite code or a link containing ?code=...
function codeFromScan(text: string): string {
  try {
    const url = new URL(text);
    return url.searchParams.get("code") ?? text;
  } catch {
    return text;
  }
}

export default function JoinCompanyForm() {
  const [mode, setMode] = useState<"type" | "scan">("type");
  const [scanError, setScanError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode !== "scan") return;
    let active = true;
    let scanner: { start: Function; stop: () => Promise<void> } | null = null;

    (async () => {
      const { Html5Qrcode } = await import("html5-qrcode");
      const s = new Html5Qrcode("qr-reader");
      scanner = s;
      try {
        await s.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: 240 },
          (text: string) => {
            if (!active) return;
            active = false;
            s.stop().catch(() => {}).finally(() => {
              if (inputRef.current) inputRef.current.value = codeFromScan(text);
              formRef.current?.requestSubmit();
            });
          },
          () => {},
        );
      } catch {
        if (active) setScanError("เปิดกล้องไม่ได้ กรุณาอนุญาตการใช้กล้องแล้วลองอีกครั้ง");
      }
    })();

    return () => {
      active = false;
      scanner?.stop().catch(() => {});
    };
  }, [mode]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2 text-sm">
        <button type="button" onClick={() => setMode("type")}
          className={`flex-1 rounded-xl px-3 py-2 ${mode === "type" ? "bg-[var(--brand)] text-white" : "border border-[var(--line)]"}`}>
          กรอกรหัส
        </button>
        <button type="button" onClick={() => setMode("scan")}
          className={`flex-1 rounded-xl px-3 py-2 ${mode === "scan" ? "bg-[var(--brand)] text-white" : "border border-[var(--line)]"}`}>
          สแกน QR
        </button>
      </div>

      {mode === "scan" && (
        <div>
          <div id="qr-reader" className="overflow-hidden rounded-xl" />
          {scanError && <p className="mt-2 text-sm text-[var(--danger)]">{scanError}</p>}
        </div>
      )}

      <form ref={formRef} action={joinCompany} className="flex flex-col gap-3">
        <input ref={inputRef} name="code" placeholder="รหัสเชิญ" required
          className="rounded-xl border border-[var(--line)] px-4 py-3" />
        <button type="submit" className="rounded-xl bg-[var(--brand)] px-4 py-3 font-medium text-white">
          เข้าร่วมบริษัท
        </button>
      </form>
    </div>
  );
}
