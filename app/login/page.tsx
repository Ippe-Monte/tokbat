import { signIn } from "@/auth";

const VERSION = "V.2.00.00";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[440px] flex-col items-center bg-white px-[26px] pb-6 pt-14 text-[#1E2A3A]">
      <div className="flex w-full max-w-[360px] flex-col items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.jpg" alt="" width={72} height={72} className="h-[72px] w-[72px] rounded-[18px] object-cover shadow-md" />
        <h1 className="mt-3.5 text-center text-xl font-bold text-[#2F6F93]">TokBat · ตอกบัตร</h1>
        <p className="mb-7 mt-2 max-w-[320px] text-center text-sm leading-relaxed text-[#4A5563]">
          ระบบลงเวลาทำงานด้วย QR Code สำหรับองค์กร
        </p>

        <form
          className="flex w-full flex-col items-center"
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
        >
          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border-[1.5px] border-[#2F6F93] bg-white font-semibold text-[#2F6F93]"
          >
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6C12.3 13.6 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z" />
              <path fill="#FBBC05" d="M10.4 28.8c-.5-1.4-.8-2.9-.8-4.8s.3-3.4.8-4.8l-7.8-6C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.8-6z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6C6.5 42.6 14.6 48 24 48z" />
            </svg>
            เข้าสู่ระบบด้วย Google
          </button>
        </form>

        <p className="mt-6 text-center text-xs leading-relaxed text-[#8B95A3]">
          การเข้าสู่ระบบครั้งแรกต้องใช้อินเทอร์เน็ต
          <br />
          <span className="underline">นโยบายความเป็นส่วนตัว</span>
        </p>
        <p className="mt-4 text-[11px] text-[#9AA4B2]">{VERSION}</p>
      </div>
    </main>
  );
}
