"use server";

import { randomUUID } from "node:crypto";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { getSql } from "@/lib/db";
import { hashPassword } from "@/lib/password";

export type FormState = { error: string | null };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function emailSignIn(email: string, password: string): Promise<FormState> {
  try {
    await signIn("credentials", { email, password, redirectTo: "/" });
  } catch (error) {
    if (error instanceof AuthError) return { error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" };
    throw error; // NEXT_REDIRECT on success must propagate
  }
  return { error: null };
}

export async function signInWithEmail(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "กรุณากรอกอีเมลและรหัสผ่าน" };
  return emailSignIn(email, password);
}

export async function signUpWithEmail(_prev: FormState, formData: FormData): Promise<FormState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!name) return { error: "กรุณากรอกชื่อ" };
  if (!EMAIL_RE.test(email)) return { error: "รูปแบบอีเมลไม่ถูกต้อง" };
  if (password.length < 8) return { error: "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร" };

  const sql = getSql();
  const taken = await sql`select 1 from app_users where email = ${email} limit 1`;
  if (taken.length > 0) return { error: "อีเมลนี้มีบัญชีอยู่แล้ว" };

  const userId = `email:${randomUUID()}`;
  const passwordHash = await hashPassword(password);
  await sql`insert into app_users (id, email, display_name) values (${userId}, ${email}, ${name})`;
  await sql`insert into password_accounts (user_id, password_hash) values (${userId}, ${passwordHash})`;

  return emailSignIn(email, password);
}
