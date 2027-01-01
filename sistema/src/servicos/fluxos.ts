import { isDeepStrictEqual } from "node:util";
import { and, asc, count, eq, or, sql, type SQL } from "drizzle-orm";
import type { Banco } from "@/db";
import { fluxos } from "@/db/schema";
import { formatarData } from "@/lib/datas";
import { desenhar } from "@/lib/desenho-fluxo";
import { CAMPOS_DA_FICHA, EM_BRANCO, nomeDaEtapa, podeVerFluxo, type DadosFluxo, type Etapa } from "@/lib/fluxos";
import { MODELOS_FLUXO } from "@/lib/modelos-fluxos";
import type { Perfil } from "@/lib/permissoes";
import { contem } from "./cadastros";
import type { Arquivo } from "./exportar";
import { ErroDeRegra, registrar, type Autor } from "./usuarios";

export type Fluxo = typeof fluxos.$inferSelect;
const ENTIDADE = "fluxo assistencial";

const textoDasEtapas = sql`(select string_agg(v #>> '{}', ' ') from (
  select jsonb_path_query(${fluxos.etapas}, '$[*].texto') v union all select jsonb_path_query(${fluxos.etapas}, '$[*].detalhe')
) textos)`;

export async function listarFluxos(db: Banco, perfil: Perfil, f: { q?: string; situacao?: string } = {}) {
  const c: (SQL | undefined)[] = [];
  if (f.q) c.push(or(...[fluxos.titulo, fluxos.objetivo, fluxos.setores, fluxos.documentos].map((x) => contem(x, f.q!)), contem(textoDasEtapas, f.q)));
  if (!podeVerFluxo(perfil, "Rascunho")) c.push(eq(fluxos.situacao, "Vigente"));
  if (f.situacao) c.push(eq(fluxos.situacao, f.situacao));
  return db.select({
    id: fluxos.id, titulo: fluxos.titulo, objetivo: fluxos.objetivo, situacao: fluxos.situacao, revisarEm: fluxos.revisarEm,
    etapas: sql<number>`jsonb_array_length(jsonb_path_query_array(${fluxos.etapas}, '$[*] ? (@.tipo == "etapa" || @.tipo == "decisao")'))`.mapWith(Number),
  }).from(fluxos).where(and(...c)).orderBy(sql`array_position(array['Vigente','Rascunho','Arquivado'], ${fluxos.situacao})`, asc(fluxos.titulo), asc(fluxos.id)).limit(200);
}

/** Devolve nulo também quando o perfil não pode ver o fluxo. */
export async function obterFluxo(db: Banco, id: string, perfil: Perfil): Promise<Fluxo | null> {
  const [f] = await db.select().from(fluxos).where(eq(fluxos.id, id));
  return f && podeVerFluxo(perfil, f.situacao) ? f : null;
}

export const dadosDoFluxo = (f: Fluxo): DadosFluxo => ({
  titulo: f.titulo, objetivo: f.objetivo, responsavel: f.responsavel, prazo: f.prazo, setores: f.setores, criterios: f.criterios,
  documentos: f.documentos, indicadores: f.indicadores, situacao: f.situacao, aprovadoPor: f.aprovadoPor, revisarEm: f.revisarEm, etapas: f.etapas,
});

async function criar(db: Pick<Banco, "insert">, autor: Autor, d: DadosFluxo, origem: string) {
  const [n] = await db.insert(fluxos).values({ ...d, situacao: "Rascunho", aprovadoPor: "", revisarEm: null, autorNome: autor.nome, alteradoPor: autor.nome }).returning({ id: fluxos.id });
  await registrar(db, autor, "criou", ENTIDADE, n.id, { registro: d.titulo, origem });
  return n.id;
}

export async function criarFluxo(db: Banco, autor: Autor, slug: string) {
  const d = slug === "branco" ? EM_BRANCO : MODELOS_FLUXO.find((m) => m.slug === slug)?.dados;
  if (!d) throw new ErroDeRegra("Modelo não encontrado.");
  return db.transaction((tx) => criar(tx, autor, d, slug === "branco" ? "em branco" : `modelo ${d.titulo}`));
}

export async function duplicarFluxo(db: Banco, autor: Autor, id: string) {
  const [f] = await db.select().from(fluxos).where(eq(fluxos.id, id));
  if (!f) throw new ErroDeRegra("Este fluxo não existe mais.");
  return db.transaction((tx) => criar(tx, autor, { ...dadosDoFluxo(f), titulo: `Cópia de ${f.titulo}`.slice(0, 120) }, f.titulo));
}

/** Coloca os dez fluxos iniciais na biblioteca, como rascunhos. Só quando ela está vazia. */
export async function criarBiblioteca(db: Banco, autor: Autor) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(7205)`);
    const [{ n }] = await tx.select({ n: count() }).from(fluxos);
    if (n) throw new ErroDeRegra("A biblioteca já tem fluxos.");
    for (const m of MODELOS_FLUXO) await criar(tx, autor, m.dados, "biblioteca inicial");
  });
}

const semAprovacao = (d: DadosFluxo) => ({ ...d, situacao: "", aprovadoPor: "", revisarEm: null });

/** Fluxo vigente não muda sem nova aprovação: o que a equipe segue é o que alguém aprovou. */
export async function salvarFluxo(db: Banco, autor: Autor, id: string, versao: number, d: DadosFluxo, hoje: string) {
  return db.transaction(async (tx) => {
    const [atual] = await tx.select().from(fluxos).where(eq(fluxos.id, id)).for("update");
    if (!atual) throw new ErroDeRegra("Este fluxo foi excluído.");
    if (atual.versao !== versao) throw new ErroDeRegra(`${atual.alteradoPor} salvou este fluxo depois que você o abriu. Anote o que mudou, recarregue a página e refaça a alteração.`);
    const jaVigente = atual.situacao === "Vigente" && d.situacao === "Vigente";
    if (jaVigente && !isDeepStrictEqual(semAprovacao(dadosDoFluxo(atual)), semAprovacao(d))) {
      throw new ErroDeRegra("Este fluxo está Vigente. Para mudar o conteúdo, passe a situação para Rascunho e aprove de novo depois.");
    }
    if (d.situacao === "Vigente" && d.revisarEm! <= hoje && d.revisarEm !== atual.revisarEm) throw new ErroDeRegra("A próxima revisão precisa ser uma data futura.");
    const rascunho = d.situacao === "Rascunho";
    await tx.update(fluxos).set({
      ...d, aprovadoPor: rascunho ? "" : d.aprovadoPor, revisarEm: rascunho ? null : d.revisarEm,
      aprovadoEm: rascunho ? null : d.situacao === "Vigente" && !(jaVigente && atual.aprovadoPor === d.aprovadoPor) ? hoje : atual.aprovadoEm,
      versao: versao + 1, alteradoPor: autor.nome, atualizadoEm: new Date(),
    }).where(eq(fluxos.id, id));
    await registrar(tx, autor, "alterou", ENTIDADE, id, { registro: d.titulo, versao: versao + 1, situacao: { de: atual.situacao, para: d.situacao }, aprovadoPor: rascunho ? undefined : d.aprovadoPor });
    return versao + 1;
  });
}

export async function excluirFluxo(db: Banco, autor: Autor, id: string) {
  await db.transaction(async (tx) => {
    const [f] = await tx.delete(fluxos).where(eq(fluxos.id, id)).returning({ titulo: fluxos.titulo, situacao: fluxos.situacao });
    if (!f) throw new ErroDeRegra("Este fluxo não existe mais.");
    if (f.situacao === "Vigente") throw new ErroDeRegra("Este fluxo está Vigente. Passe para Arquivado antes de excluir.");
    await registrar(tx, autor, "excluiu", ENTIDADE, id, { registro: f.titulo });
  });
}

/** Etapas na ordem em que aparecem no desenho, de cima para baixo. */
export function passoAPasso(etapas: Etapa[]) {
  const ordem = [...desenhar(etapas).nos].sort((a, b) => a.y - b.y || a.x - b.x).map((n) => etapas.find((e) => e.id === n.id)!);
  const numero = new Map(ordem.map((e, i) => [e.id, i + 1]));
  return ordem.map((e, i) => ({
    ...e, numero: i + 1, nome: nomeDaEtapa(e),
    proximos: e.saidas.map((s) => ({ rotulo: s.rotulo.trim(), numero: numero.get(s.para) ?? null })),
  }));
}

export const textoProximo = (p: { rotulo: string; numero: number | null }) =>
  {
  const t = p.numero ? `vá para ${p.numero}` : "próximo passo não definido";
  return p.rotulo ? `${p.rotulo}: ${t}` : t[0].toUpperCase() + t.slice(1);
};

export function arquivoDoFluxo(f: Fluxo, agora: string): Arquivo {
  const situacao = f.situacao === "Vigente"
    ? `Vigente. Aprovado por ${f.aprovadoPor} em ${formatarData(f.aprovadoEm!)}. Próxima revisão em ${formatarData(f.revisarEm!)}.`
    : f.situacao === "Rascunho" ? "RASCUNHO. Ainda não aprovado para uso." : "ARQUIVADO. Não está em uso.";
  return {
    titulo: f.titulo, subtitulo: `${situacao} Gerado em ${agora}.`, marca: f.situacao === "Vigente" ? undefined : f.situacao.toUpperCase(), desenho: f.etapas,
    conteudo: { tipo: "texto", secoes: [
      ...CAMPOS_DA_FICHA.map((c) => ({ titulo: c.rotulo, texto: f[c.nome].trim() || "Não preenchido" })),
      { titulo: "Passo a passo", texto: passoAPasso(f.etapas).map((e) => [
        `${e.numero}. ${e.nome}`, e.responsavel.trim() && `Responsável: ${e.responsavel.trim()}`, e.prazo.trim() && `Prazo: ${e.prazo.trim()}`,
        e.detalhe.trim(), e.proximos.map(textoProximo).join("; "),
      ].filter(Boolean).join("\n")).join("\n\n") },
    ] },
  };
}
