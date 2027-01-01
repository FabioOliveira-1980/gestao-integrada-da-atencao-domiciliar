import { and, asc, eq, sql } from "drizzle-orm";
import type { Banco } from "@/db";
import { planosAcao, projetos } from "@/db/schema";
import { formatarData } from "@/lib/datas";
import { formatarReais, lerReais, MODELOS_PLANO, PLANO_EM_BRANCO, textoCusto, type DadosPlano } from "@/lib/planos";
import { AREAS_PROJETO } from "@/lib/projetos";
import { contem } from "./cadastros";
import type { Arquivo } from "./exportar";
import { ErroDeRegra, registrar, type Autor } from "./usuarios";

export type Plano = typeof planosAcao.$inferSelect;
type Tx = Parameters<Parameters<Banco["transaction"]>[0]>[0];
const ENTIDADE = "plano de ação";

export const listarPlanos = (db: Banco, f: { q?: string; situacao?: string; projetoId?: string } = {}) =>
  db.select({ id: planosAcao.id, nome: planosAcao.nome, situacao: planosAcao.situacao, responsavel: planosAcao.responsavel, acoes: planosAcao.acoes, projeto: projetos.nome })
    .from(planosAcao).leftJoin(projetos, eq(projetos.id, planosAcao.projetoId))
    .where(and(f.q ? contem(planosAcao.nome, f.q) : undefined, f.situacao ? eq(planosAcao.situacao, f.situacao) : undefined, f.projetoId ? eq(planosAcao.projetoId, f.projetoId) : undefined))
    .orderBy(sql`array_position(array['Em andamento','Em elaboração','Suspenso','Concluído','Cancelado'], ${planosAcao.situacao})`, asc(planosAcao.nome)).limit(200);

export async function obterPlano(db: Banco, id: string): Promise<(Plano & { projeto: string | null }) | null> {
  const [r] = await db.select({ p: planosAcao, projeto: projetos.nome }).from(planosAcao).leftJoin(projetos, eq(projetos.id, planosAcao.projetoId)).where(eq(planosAcao.id, id));
  return r ? { ...r.p, projeto: r.projeto } : null;
}

export const dadosDoPlano = (p: Plano): DadosPlano =>
  ({ nome: p.nome, objetivo: p.objetivo, meta: p.meta, responsavel: p.responsavel, situacao: p.situacao, projetoId: p.projetoId, acoes: p.acoes });

/** O plano só se liga a projetos da área geral, porque os de cuidados paliativos têm outra permissão. */
async function conferirProjeto(tx: Tx, id: string | null) {
  if (!id) return;
  const [p] = await tx.select({ id: projetos.id }).from(projetos).where(and(eq(projetos.id, id), eq(projetos.area, AREAS_PROJETO.geral.nome)));
  if (!p) throw new ErroDeRegra("O projeto escolhido não existe mais. Recarregue a página.");
}

export async function criarPlano(db: Banco, autor: Autor, slug: string, projetoId: string | null = null) {
  const d = slug === "branco" ? PLANO_EM_BRANCO : MODELOS_PLANO.find((m) => m.slug === slug)?.dados;
  if (!d) throw new ErroDeRegra("Modelo não encontrado.");
  return db.transaction(async (tx) => {
    await conferirProjeto(tx, projetoId);
    const [n] = await tx.insert(planosAcao).values({ ...d, projetoId, autorNome: autor.nome, alteradoPor: autor.nome }).returning({ id: planosAcao.id });
    await registrar(tx, autor, "criou", ENTIDADE, n.id, { registro: d.nome, origem: slug === "branco" ? "em branco" : `modelo ${d.nome}` });
    return n.id;
  });
}

export async function salvarPlano(db: Banco, autor: Autor, id: string, versao: number, d: DadosPlano) {
  return db.transaction(async (tx) => {
    const [atual] = await tx.select().from(planosAcao).where(eq(planosAcao.id, id)).for("update");
    if (!atual) throw new ErroDeRegra("Este plano foi excluído.");
    if (atual.versao !== versao) throw new ErroDeRegra(`${atual.alteradoPor} salvou este plano depois que você o abriu. Anote o que mudou, recarregue a página e refaça a alteração.`);
    await conferirProjeto(tx, d.projetoId);
    await tx.update(planosAcao).set({ ...d, versao: versao + 1, alteradoPor: autor.nome, atualizadoEm: new Date() }).where(eq(planosAcao.id, id));
    await registrar(tx, autor, "alterou", ENTIDADE, id, { registro: d.nome, versao: versao + 1, situacao: { de: atual.situacao, para: d.situacao } });
    return versao + 1;
  });
}

export async function excluirPlano(db: Banco, autor: Autor, id: string) {
  await db.transaction(async (tx) => {
    const [p] = await tx.delete(planosAcao).where(eq(planosAcao.id, id)).returning({ nome: planosAcao.nome });
    if (!p) throw new ErroDeRegra("Este plano não existe mais.");
    await registrar(tx, autor, "excluiu", ENTIDADE, id, { registro: p.nome });
  });
}

export function arquivoDoPlano(p: Plano & { projeto: string | null }, agora: string): Arquivo {
  const frase = (rotulo: string, t: string) => (t.trim() ? `${rotulo}: ${t.trim()}\n` : "");
  return {
    titulo: p.nome,
    subtitulo: `${frase("Projeto", p.projeto ?? "")}${frase("Objetivo", p.objetivo)}${frase("Meta", p.meta)}${frase("Responsável pelo plano", p.responsavel)}${textoCusto(p.acoes)}\nPlano de ação 5W2H. Situação: ${p.situacao}. Gerado em ${agora}.`,
    conteudo: {
      tipo: "planilha", colunas: ["O que", "Por que", "Onde", "Início", "Prazo", "Quem", "Como", "Quanto (R$)", "Situação"],
      linhas: p.acoes.map((a) => {
        const valor = lerReais(a.quanto);
        return [a.oQue, a.porQue, a.onde, a.inicio ? formatarData(a.inicio) : "", a.fim ? formatarData(a.fim) : "", a.quem, a.como, typeof valor === "number" ? formatarReais(valor) : "", a.situacao];
      }),
    },
    pesos: [2, 1.8, 1.2, 1.15, 1.15, 1.3, 2, 1.1, 1.15],
  };
}
