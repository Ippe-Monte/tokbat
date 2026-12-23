import { neon } from "@neondatabase/serverless";

// Server-only. DATABASE_URL lives in .env.local (gitignored) or the hosting env.
export function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return neon(url);
}
