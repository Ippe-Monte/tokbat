"use client";

import { useRef, useState } from "react";

// Pick an image, shrink it in the browser (small data URL), preview it, then save with a server action.
export default function ImageUpload({
  action, current, kind, label, canRemove = true,
}: {
  action: (formData: FormData) => void | Promise<void>;
  current: string | null;
  kind: "photo" | "logo";
  label: string;
  canRemove?: boolean;
}) {
  const [data, setData] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const shown = data || current;
  const round = kind === "photo";

  async function onPick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const url = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.onerror = rej;
        r.readAsDataURL(file);
      });
      const img = await new Promise<HTMLImageElement>((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = rej;
        i.src = url;
      });
      const MAX = 320;
      const canvas = document.createElement("canvas");
      const g = canvas.getContext("2d")!;
      let out: string;
      if (round) {
        const s = Math.min(img.width, img.height);
        canvas.width = canvas.height = MAX;
        g.fillStyle = "#fff";
        g.fillRect(0, 0, MAX, MAX);
        g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, MAX, MAX);
        out = canvas.toDataURL("image/jpeg", 0.85);
      } else {
        const k = Math.min(1, MAX / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * k);
        canvas.height = Math.round(img.height * k);
        g.drawImage(img, 0, 0, canvas.width, canvas.height);
        out = canvas.toDataURL("image/png");
        if (out.length > 140_000) {
          g.globalCompositeOperation = "destination-over";
          g.fillStyle = "#fff";
          g.fillRect(0, 0, canvas.width, canvas.height);
          out = canvas.toDataURL("image/jpeg", 0.85);
        }
      }
      setData(out);
    } catch {
      alert("เปิดรูปนี้ไม่ได้ ลองรูปอื่น");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form action={action} style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <div
        className="thumb"
        style={{ width: 64, height: 64, borderRadius: round ? "50%" : 16, overflow: "hidden", background: "var(--gray-soft)", flex: "none" }}
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt={label} style={{ width: "100%", height: "100%", objectFit: round ? "cover" : "contain" }} />
        ) : (
          <span className="muted">ไม่มีรูป</span>
        )}
      </div>
      <input type="hidden" name="image" value={data} />
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => onPick(e.target.files?.[0])} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="btn ghost" onClick={() => inputRef.current?.click()} disabled={busy}>
          {busy ? "กำลังเตรียมรูป…" : `เลือก${label}`}
        </button>
        {data && <button type="submit" className="btn">บันทึก{label}</button>}
        {!data && current && canRemove && (
          <button type="submit" name="remove" value="1" className="btn ghost">ลบรูป</button>
        )}
      </div>
    </form>
  );
}
