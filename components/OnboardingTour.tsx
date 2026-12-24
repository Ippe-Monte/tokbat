"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { finishOnboarding } from "@/app/actions";

const STEPS = [
  {
    title: "หน้าแรก",
    body: "แสดงชื่อบริษัทและบทบาทของคุณ เมื่อเข้าร่วมบริษัทแล้วข้อมูลจะปรากฏที่นี่",
  },
  {
    title: "ปุ่มตั้งค่า",
    body: "กดเพื่อสร้างบริษัทใหม่ หรือเข้าร่วมบริษัทที่มีอยู่ด้วยรหัสเชิญ หรือสแกน QR Code",
  },
  {
    title: "ออกจากระบบ",
    body: "อยู่ในหน้าตั้งค่า กดเพื่อออกจากบัญชีนี้",
  },
];

export default function OnboardingTour({ next }: { next: string }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [pending, startTransition] = useTransition();
  const last = step === STEPS.length - 1;

  function close() {
    startTransition(async () => {
      await finishOnboarding();
      router.push(next);
    });
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="แนะนำการใช้งาน"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-[14px] pb-6 pt-2">
      <div className="w-full max-w-[440px] rounded-2xl bg-white p-6 shadow-xl">
        <p className="text-xs text-[var(--muted)]">
          {step + 1} / {STEPS.length}
        </p>
        <h2 className="mt-1 text-lg font-semibold">{STEPS[step].title}</h2>
        <p className="mt-2 text-sm text-[var(--ink)]">{STEPS[step].body}</p>
        <div className="mt-6 flex items-center justify-between gap-3">
          <button type="button" onClick={close} disabled={pending}
            className="px-3 py-2 text-sm text-[var(--muted)]">
            ข้าม
          </button>
          <button type="button" disabled={pending}
            onClick={() => (last ? close() : setStep(step + 1))}
            className="rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-medium text-white">
            {last ? "เริ่มใช้งาน" : "ถัดไป"}
          </button>
        </div>
      </div>
    </div>
  );
}
