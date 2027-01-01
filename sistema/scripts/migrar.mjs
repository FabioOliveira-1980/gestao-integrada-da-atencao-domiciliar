// Prepara ou atualiza as tabelas do PostgreSQL. Pode rodar quantas vezes for preciso.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
if (!process.env.DATABASE_URL) {
  console.error("Defina DATABASE_URL com o endereço do PostgreSQL.");
  process.exit(1);
}
const db = drizzle(process.env.DATABASE_URL);
await migrate(db, { migrationsFolder: "drizzle" });
await db.$client.end();
console.log("Banco pronto.");
