import { signIn } from "@/auth";

const VERSION = "V.1.04.01";

export default function LoginPage() {
  return (
    <div className="login-root min-h-screen bg-white text-[#1E2A3A]">
      <section className="mx-auto flex min-h-screen w-full max-w-[440px] justify-center bg-white px-[26px] pb-[22px] pt-14">
        <div className="flex w-full max-w-[360px] flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.jpg"
            alt="โลโก้ ตอกบัตร"
            width={72}
            height={72}
            className="h-[72px] w-[72px] rounded-[18px] object-cover"
            style={{ boxShadow: "0 4px 14px rgba(47,111,147,.2)" }}
          />
          <div className="mt-3.5 text-center text-xl font-bold text-[#2F6F93]">ตอกบัตร · TokBat</div>
          <div className="mb-[26px] mt-2 max-w-[320px] text-center text-sm leading-[1.6] text-[#4A5563]">
            ระบบลงเวลาเข้า-ออกงานด้วยบัตร QR สแกนไว บันทึกตรงเข้า Google Sheets
          </div>

          <form
            className="flex w-full flex-col items-center"
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: "/" });
            }}
          >
            <button
              type="submit"
              className="flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border-[1.5px] border-[#2F6F93] bg-white font-semibold text-[#2F6F93]"
            >
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6C12.3 13.4 17.7 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7-10 7-17.5z" />
                <path fill="#FBBC05" d="M10.4 28.8c-.5-1.5-.8-3-.8-4.8s.3-3.3.8-4.8l-7.8-6C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.8-6z" />
                <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.3-13.6-10l-7.8 6C6.5 42.6 14.6 48 24 48z" />
              </svg>
              <span>เข้าสู่ระบบด้วย Google</span>
            </button>
          </form>

          <div className="my-[18px] flex w-full items-center gap-2.5 text-[13px] text-[#8B95A3] before:h-px before:flex-1 before:bg-[#DDE3EA] after:h-px after:flex-1 after:bg-[#DDE3EA]">
            หรือใช้อีเมล
          </div>

          <div className="flex w-full flex-col items-center">
            <input className="mb-3 h-12 w-full rounded-xl border border-[#D5DCE5] bg-white px-3.5 text-[#1E2A3A]" placeholder="อีเมล" type="email" autoComplete="off" disabled />
            <input className="mb-3 h-12 w-full rounded-xl border border-[#D5DCE5] bg-white px-3.5 text-[#1E2A3A]" placeholder="รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)" type="password" disabled />
            <button
              type="button"
              disabled
              className="mt-1 h-12 w-full rounded-xl border-0 bg-gradient-to-r from-[#A9D6EE] to-[#C5E4F5] font-bold text-white"
            >
              เข้าสู่ระบบ
            </button>
          </div>

          <div className="mt-[22px] text-center text-xs leading-[1.7] text-[#8B95A3]">
            การเข้าสู่ระบบครั้งแรกต้องใช้อินเทอร์เน็ต
            <br />
            <span className="text-xs text-[#6B7787] underline">นโยบายความเป็นส่วนตัว</span>
          </div>
          <div className="mt-[18px] text-[11px] text-[#9AA4B2]">{VERSION}</div>
        </div>
      </section>
    </div>
  );
}
