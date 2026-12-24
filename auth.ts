import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { getSql } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google,
    Credentials({
      id: "credentials",
      name: "อีเมล",
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const password = String(credentials?.password ?? "");
        if (!email || !password) return null;
        const rows = await getSql()`
          select u.id, u.email, u.display_name, p.password_hash
          from app_users u join password_accounts p on p.user_id = u.id
          where u.email = ${email}`;
        const row = rows[0] as Record<string, any> | undefined;
        if (!row) return null;
        const ok = await verifyPassword(password, String(row.password_hash));
        if (!ok) return null;
        return { id: String(row.id), email: String(row.email), name: row.display_name ? String(row.display_name) : null };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, profile, user }) {
      if (user?.id) {
        // Email/password sign-in: app_users row already exists.
        token.sub = user.id;
        return token;
      }
      // First Google sign-in: profile.sub is the Google user id, stored as app_users.id.
      if (profile?.sub) {
        const sql = getSql();
        const email = String(token.email ?? "").toLowerCase() || null;
        // If this email already has an account (email/password), link to it instead of creating a second one.
        const existing = email
          ? ((await sql`select id from app_users where email = ${email} limit 1`)[0] as Record<string, any> | undefined)
          : undefined;
        if (existing) {
          token.sub = String(existing.id);
          await sql`update app_users set display_name = coalesce(${token.name ?? null}, display_name) where id = ${token.sub}`;
        } else {
          await sql`
            insert into app_users (id, email, display_name)
            values (${profile.sub}, ${email}, ${token.name ?? null})
            on conflict (id) do update
              set email = excluded.email, display_name = excluded.display_name`;
          token.sub = profile.sub;
        }
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.sub as string;
      return session;
    },
  },
});
