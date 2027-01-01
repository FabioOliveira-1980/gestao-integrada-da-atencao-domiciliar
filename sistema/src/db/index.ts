import "server-only";
import { mkdirSync } from "node:fs";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Banco = PgDatabase<PgQueryResultHKT, typeof schema>;

async function conectar(): Promise<Banco> {
  if (process.env.DATABASE_URL) {
    const { drizzle } = await import("drizzle-orm/node-postgres");
    return drizzle(process.env.DATABASE_URL, { schema }) as unknown as Banco;
  }
  // Em servidor, gravar em pasta temporária perderia os dados a cada reinício, sem aviso.
  if (process.env.NODE_ENV === "production" && !process.env.PGLITE_DIR) throw new Error("Defina DATABASE_URL (ou PGLITE_DIR, para uso em um só computador).");
  // Desenvolvimento: PostgreSQL embutido (PGlite), gravado em .dados/
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const pasta = process.env.PGLITE_DIR ?? ".dados/principal";
  mkdirSync(/* turbopackIgnore: true */ pasta, { recursive: true });
  const db = drizzle(new PGlite(pasta), { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  return db as unknown as Banco;
}

// Uma única conexão por processo, preservada entre recargas do modo de desenvolvimento.
const g = globalThis as unknown as { __banco?: Promise<Banco> };

export function obterBanco(): Promise<Banco> {
  g.__banco ??= conectar().catch((e) => {
    g.__banco = undefined;
    throw e;
  });
  return g.__banco;
}
