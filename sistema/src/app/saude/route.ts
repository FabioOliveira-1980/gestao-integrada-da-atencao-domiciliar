import { sql } from "drizzle-orm";
import { obterBanco } from "@/db";

export const dynamic = "force-dynamic";

/** Para o serviço de hospedagem saber se o sistema e o banco respondem. Não revela nada além disso. */
export async function GET() {
  try {
    await (await obterBanco()).execute(sql`select 1`);
    return new Response("ok");
  } catch { return new Response("indisponível", { status: 503 }); }
}
