import { and, asc, eq, sql } from "drizzle-orm";
import type { Banco } from "@/db";
import { projetos } from "@/db/schema";
import { formatarData } from "@/lib/datas";
import { areaPeloNome, AREAS_PROJETO, MODELOS_PROJETO, PROJETO_EM_BRANCO, TEXTOS_DO_PROJETO, type DadosProjeto } from "@/lib/projetos";
import { contem } from "./cadastros";
import type { Arquivo } from "./exportar";
import { ErroDeRegra, registrar, type Autor } from "./usuarios";

export type Projeto = typeof projetos.$inferSelect;
const ENTIDADE = "projeto";

export const listarProjetos = (db: Banco, area: string, f: { q?: string; situacao?: string } = {}) =>
  db.select({ id: projetos.id, nome: projetos.nome, situacao: projetos.situacao, responsavel: projetos.responsavel, inicio: projetos.inicio, fim: projetos.fim, etapas: projetos.etapas })
    .from(projetos).where(and(eq(projetos.area, area), f.q ? contem(projetos.nome, f.q) : undefined, f.situacao ? eq(projetos.situacao, f.situacao) : undefined))
    .orderBy(sql`array_position(array['Em andamento','Em elaboração','Suspenso','Concluído','Cancelado'], ${projetos.situacao})`, sql`${projetos.fim} asc nulls last`, asc(projetos.nome)).limit(200);

export async function obterProjeto(db: Banco, area: string, id: string): Promise<Projeto | null> {
  const [p] = await db.select().from(projetos).where(and(eq(projetos.id, id), eq(projetos.area, area)));
  return p ?? null;
}

export const dadosDoProjeto = (p: Projeto): DadosProjeto => ({
  nome: p.nome, situacao: p.situacao, responsavel: p.responsavel, inicio: p.inicio, fim: p.fim, justificativa: p.justificativa, objetivoGeral: p.objetivoGeral,
  objetivosEspecificos: p.objetivosEspecificos, publicoAlvo: p.publicoAlvo, metodologia: p.metodologia, recursos: p.recursos, indicadores: p.indicadores, etapas: p.etapas,
});

async function criar(db: Banco, autor: Autor, area: string, d: DadosProjeto, origem: string) {
  return db.transaction(async (tx) => {
    const [n] = await tx.insert(projetos).values({ ...d, area, autorNome: autor.nome, alteradoPor: autor.nome }).returning({ id: projetos.id });
    await registrar(tx, autor, "criou", ENTIDADE, n.id, { registro: d.nome, area, origem });
    return n.id;
  });
}

export async function criarProjeto(db: Banco, autor: Autor, area: string, slug: string) {
  const d = slug === "branco" ? PROJETO_EM_BRANCO : MODELOS_PROJETO.find((m) => m.slug === slug && AREAS_PROJETO[m.area] === areaPeloNome(area))?.dados;
  if (!d) throw new ErroDeRegra("Modelo não encontrado.");
  return criar(db, autor, area, d, slug === "branco" ? "em branco" : `modelo ${d.nome}`);
}

export async function salvarProjeto(db: Banco, autor: Autor, area: string, id: string, versao: number, d: DadosProjeto) {
  return db.transaction(async (tx) => {
    const [atual] = await tx.select().from(projetos).where(and(eq(projetos.id, id), eq(projetos.area, area))).for("update");
    if (!atual) throw new ErroDeRegra("Este projeto foi excluído.");
    if (atual.versao !== versao) throw new ErroDeRegra(`${atual.alteradoPor} salvou este projeto depois que você o abriu. Anote o que mudou, recarregue a página e refaça a alteração.`);
    await tx.update(projetos).set({ ...d, versao: versao + 1, alteradoPor: autor.nome, atualizadoEm: new Date() }).where(eq(projetos.id, id));
    await registrar(tx, autor, "alterou", ENTIDADE, id, { registro: d.nome, versao: versao + 1, situacao: { de: atual.situacao, para: d.situacao } });
    return versao + 1;
  });
}

export async function excluirProjeto(db: Banco, autor: Autor, area: string, id: string) {
  await db.transaction(async (tx) => {
    const [p] = await tx.delete(projetos).where(and(eq(projetos.id, id), eq(projetos.area, area))).returning({ nome: projetos.nome });
    if (!p) throw new ErroDeRegra("Este projeto não existe mais.");
    await registrar(tx, autor, "excluiu", ENTIDADE, id, { registro: p.nome });
  });
}

const periodo = (i: string | null, f: string | null) =>
  i && f ? `de ${formatarData(i)} a ${formatarData(f)}` : i ? `a partir de ${formatarData(i)}` : f ? `até ${formatarData(f)}` : "sem datas";

export function arquivoDoProjeto(p: Projeto, agora: string): Arquivo {
  return {
    titulo: p.nome, subtitulo: `${p.area}. Situação: ${p.situacao}. Gerado em ${agora}.`,
    conteudo: { tipo: "texto", secoes: [
      { titulo: "Responsáveis e período", texto: `${p.responsavel.trim() || "Responsáveis não definidos"}\nPeríodo: ${periodo(p.inicio, p.fim)}` },
      ...TEXTOS_DO_PROJETO.map((c) => ({ titulo: c.rotulo, texto: p[c.nome].trim() || "Não preenchido" })),
      { titulo: "Etapas e cronograma", texto: p.etapas.map((e, i) =>
        `${i + 1}. ${e.nome}\n${[e.situacao, periodo(e.inicio, e.fim), e.responsavel.trim()].filter(Boolean).join(", ")}`).join("\n\n") || "Nenhuma etapa cadastrada" },
    ] },
  };
}
