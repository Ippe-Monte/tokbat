"use client";

import { useActionState, useState } from "react";
import { signInWithEmail, signUpWithEmail, type FormState } from "./actions";

const initial: FormState = { error: null };

export default function EmailForm({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
  const [state, action, pending] = useActionState(isRegister ? signUpWithEmail : signInWithEmail, initial);
  const [values, setValues] = useState<Record<string, string>>({});
  const filled = isRegister
    ? ["name", "email", "password"].every((k) => (values[k] ?? "").trim() !== "")
    : ["email", "password"].every((k) => (values[k] ?? "").trim() !== "");

  return (
    <form action={action} className="flex w-full flex-col items-center">
      {isRegister && (
        <input
          name="name"
          placeholder="ชื่อ"
          autoComplete="off"
          value={values.name ?? ""}
          onChange={(e) => setValues({ ...values, name: e.target.value })}
          className="mb-3 h-12 w-full rounded-xl border border-[#D5DCE5] bg-white px-3.5 text-[#1E2A3A]"
        />
      )}
      <input
        name="email"
        type="email"
        placeholder="อีเมล"
        autoComplete="off"
        value={values.email ?? ""}
        onChange={(e) => setValues({ ...values, email: e.target.value })}
        className="mb-3 h-12 w-full rounded-xl border border-[#D5DCE5] bg-white px-3.5 text-[#1E2A3A]"
      />
      <input
        name="password"
        type="password"
        placeholder="รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)"
        value={values.password ?? ""}
        onChange={(e) => setValues({ ...values, password: e.target.value })}
        className="mb-3 h-12 w-full rounded-xl border border-[#D5DCE5] bg-white px-3.5 text-[#1E2A3A]"
      />
      <div className="mb-1 min-h-[18px] w-full text-left text-[12.5px] text-[#B3413F]">{state.error}</div>
      <button
        type="submit"
        disabled={pending}
        className={`mt-1 h-12 w-full rounded-xl border-0 font-bold text-white ${
          filled ? "bg-[#2F6F93]" : "bg-gradient-to-r from-[#A9D6EE] to-[#C5E4F5]"
        }`}
      >
        {isRegister ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}
      </button>
      <a
        href={isRegister ? "/login" : "/login?mode=register"}
        className="mt-[18px] text-sm font-bold text-[#2F6F93]"
      >
        {isRegister ? "มีบัญชีแล้ว? เข้าสู่ระบบ" : "ยังไม่มีบัญชี? สมัครใหม่"}
      </a>
    </form>
  );
}
