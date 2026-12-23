import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { getSql } from "@/lib/db";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  callbacks: {
    async jwt({ token, profile }) {
      // First sign-in: profile.sub is the Google user id, stored as app_users.id.
      if (profile?.sub) {
        const sql = getSql();
        await sql`
          insert into app_users (id, email, display_name)
          values (${profile.sub}, ${token.email ?? null}, ${token.name ?? null})
          on conflict (id) do update
            set email = excluded.email, display_name = excluded.display_name`;
        token.sub = profile.sub;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.sub as string;
      return session;
    },
  },
});
