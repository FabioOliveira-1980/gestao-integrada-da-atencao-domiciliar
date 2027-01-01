import { and, asc, count, desc, eq, gte, inArray, isNotNull, lt, lte, notInArray, or, sql, type SQL } from "drizzle-orm";
import type { Banco } from "@/db";
import { andamentos, demandas, profissionais } from "@/db/schema";
import { somarDias } from "@/lib/datas";
import { DIAS_DE_ALERTA, SITUACOES_FINAIS } from "@/lib/judiciais";
import { contem, POR_PAGINA } from "./cadastros";
import { ErroDeRegra, registrar, type Autor } from "./usuarios";

const aberta = notInArray(demandas.situacao, SITUACOES_FINAIS);
const vencida = (hoje: string) => and(aberta, lt(demandas.prazo, hoje));
const proxima = (hoje: string) => and(aberta, gte(demandas.prazo, hoje), lte(demandas.prazo, somarDias(hoje, DIAS_DE_ALERTA)));

export type FiltroDemandas = { q?: string; situacao?: string; prazo?: string };

export async function listarDemandas(db: Banco, hoje: string, f: FiltroDemandas = {}, pagina: number | null = 1) {
  const c: (SQL | undefined)[] = [];
  if (f.q) c.push(or(...[demandas.codigo, demandas.servicos, demandas.observacoes, demandas.orgao, profissionais.nome].map((x) => contem(x, f.q!))));
  if (f.situacao) c.push(eq(demandas.situacao, f.situacao));
  if (f.prazo === "abertas") c.push(aberta);
  if (f.prazo === "vencidas") c.push(vencida(hoje));
  if (f.prazo === "proximas") c.push(proxima(hoje));
  const onde = and(...c);

  const consulta = db.select({
    id: demandas.id, codigo: demandas.codigo, recebidaEm: demandas.recebidaEm, orgao: demandas.orgao, servicos: demandas.servicos,
    prazo: demandas.prazo, situacao: demandas.situacao, concluidaEm: demandas.concluidaEm, responsavel: profissionais.nome,
  }).from(demandas).leftJoin(profissionais, eq(profissionais.id, demandas.profissionalId)).where(onde)
    // Abertas primeiro, pelo prazo mais próximo; sem prazo e concluídas depois.
    .orderBy(sql`${inArray(demandas.situacao, SITUACOES_FINAIS)}`, sql`${demandas.prazo} asc nulls last`, desc(demandas.recebidaEm), asc(demandas.codigo));
  const [linhas, [{ total }]] = await Promise.all([
    pagina === null ? consulta : consulta.limit(POR_PAGINA).offset((pagina - 1) * POR_PAGINA),
    db.select({ total: count() }).from(demandas).leftJoin(profissionais, eq(profissionais.id, demandas.profissionalId)).where(onde),
  ]);
  return { linhas, total };
}

export async function resumoDemandas(db: Banco, hoje: string) {
  const ano = `${hoje.slice(0, 4)}-01-01`;
  const contar = (onde: SQL | undefined) => sql<number>`count(*) filter (where ${onde})`.mapWith(Number);
  const [r] = await db.select({
    abertas: contar(aberta), vencidas: contar(vencida(hoje)), proximas: contar(proxima(hoje)),
    concluidasNoAno: contar(and(isNotNull(demandas.concluidaEm), gte(demandas.concluidaEm, ano), lte(demandas.concluidaEm, hoje))),
  }).from(demandas);
  return r;
}

export const listarAndamentos = (db: Banco, demandaId: string) =>
  db.select().from(andamentos).where(eq(andamentos.demandaId, demandaId)).orderBy(desc(andamentos.em));

export async function anotarAndamento(db: Banco, autor: Autor, demandaId: string, texto: string) {
  await db.transaction(async (tx) => {
    const [d] = await tx.select({ codigo: demandas.codigo }).from(demandas).where(eq(demandas.id, demandaId));
    if (!d) throw new ErroDeRegra("Esta demanda não existe mais.");
    await tx.insert(andamentos).values({ demandaId, autorNome: autor.nome, texto });
    await registrar(tx, autor, "anotou andamento", "demanda judicial", demandaId, { registro: d.codigo });
  });
}

/** Existe para corrigir o que não deveria ter sido escrito. Mudanças de situação não podem ser apagadas. */
export async function apagarAndamento(db: Banco, autor: Autor, id: string) {
  return db.transaction(async (tx) => {
    const [a] = await tx.delete(andamentos).where(and(eq(andamentos.id, id), eq(andamentos.automatico, false))).returning();
    if (!a) throw new ErroDeRegra("Esta anotação não existe mais.");
    await registrar(tx, autor, "apagou andamento", "demanda judicial", a.demandaId, { escritoPor: a.autorNome });
    return a.demandaId;
  });
}
