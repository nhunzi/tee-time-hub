// Postgres connection, only if DATABASE_URL is set (Vercel → Storage → Neon adds it).
import postgres from "postgres";

let sql: ReturnType<typeof postgres> | null = null;

export function db() {
  if (!process.env.DATABASE_URL) return null;
  sql ??= postgres(process.env.DATABASE_URL, { max: 1, ssl: "require" });
  return sql;
}
