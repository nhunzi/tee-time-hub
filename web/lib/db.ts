// Postgres connection, only if DATABASE_URL is set (Vercel → Storage → Neon adds it).
import postgres from "postgres";

let sql: ReturnType<typeof postgres> | null = null;

export function db() {
  if (!process.env.DATABASE_URL) return null;
  // A database on this machine (for testing) has no SSL; hosted ones (Neon) require it.
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL);
  sql ??= postgres(process.env.DATABASE_URL, { max: 1, ssl: local ? false : "require" });
  return sql;
}
