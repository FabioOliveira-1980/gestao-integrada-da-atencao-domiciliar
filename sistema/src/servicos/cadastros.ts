import { and, asc, count, desc, eq, getTableColumns, gte, inArray, lt, lte, ne, notInArray, or, sql, sum, type SQL } from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import type { Banco } from "@/db";
import {
  andamentos, capacitacaoParticipantes, capacitacoes, contadores, demandas, escalas, indicadores, ocorrencias, planos, profissionais, reuniaoParticipantes, reunioes, unidades,
} from "@/db/schema";
import type { Cadastro } from "@/lib/cadastros";
import { formatarData, sobrepoe, somarDias } from "@/lib/datas";
import { ErroDeRegra, registrar, type Autor } from "./usuarios";

export type Registro = { id: string } & Record<string, unknown>;
type Tx = Parameters<Parameters<Banco["transaction"]>[0]>[0];

const TABELAS: Record<string, PgTable> = { profissionais, escalas, reunioes, capacitacoes, ocorrencias, planos, judiciais: demandas, unidades, indicadores };
const PARTICIPANTES: Record<string, typeof reuniaoParticipantes | typeof capacitacaoParticipantes> = {
  reunioes: reuniaoParticipantes, capacitacoes: capacitacaoParticipantes,
};

const colunasDe = (c: Cadastro) => getTableColumns(TABELAS[c.slug]) as Record<string, AnyPgColumn>;

export const POR_PAGINA = 30;

// Busca sem diferenciar maiúsculas nem acentos.
const ACENTOS = ["áàâãäéèêëíìîïóòôõöúùûüç", "aaaaaeeeeiiiiooooouuuuc"] as const;
const semAcento = (x: SQL | AnyPgColumn) => sql`translate(lower(${x}), ${ACENTOS[0]}, ${ACENTOS[1]})`;
export const contem = (coluna: SQL | AnyPgColumn, termo: string) =>
  sql`${semAcento(coluna)} like ${semAcento(sql`${`%${termo.replace(/[\\%_]/g, "\\$&")}%`}::text`)}`;

export async function listar(
  db: Banco, c: Cadastro, f: { q?: string; filtro?: string; de?: string; ate?: string; pagina?: number } = {},
) {
  const tabela = TABELAS[c.slug];
  const col = colunasDe(c);
  const condicoes: (SQL | undefined)[] = [];
  if (f.q) {
    const textos = c.campos.filter((x) => x.tipo === "texto" || x.tipo === "area").map((x) => contem(col[x.nome], f.q!));
    if (col.profissionalId) textos.push(contem(profissionais.nome, f.q));
    condicoes.push(or(...textos));
  }
  if (f.filtro && c.filtro) condicoes.push(eq(col[c.filtro], f.filtro));
  if (col.data && f.de) condicoes.push(gte(col.data, f.de));
  if (col.data && f.ate) condicoes.push(lte(col.data, f.ate));

  const direcao = c.ordem.direcao === "asc" ? asc : desc;
  const onde = and(...condicoes);
  const ligacao = col.profissionalId ? eq(col.profissionalId, profissionais.id) : sql`false`;
  // O próprio cadastro de profissionais não precisa da junção.
  if (c.slug === "profissionais") {
    const [linhas, [{ total }]] = await Promise.all([
      db.select().from(profissionais).where(onde).orderBy(desc(profissionais.ativo), direcao(col[c.ordem.campo]), asc(col.id))
        .limit(POR_PAGINA).offset(((f.pagina ?? 1) - 1) * POR_PAGINA),
      db.select({ total: count() }).from(profissionais).where(onde),
    ]);
    return { linhas: linhas as Registro[], total };
  }
  const [linhas, [{ total }]] = await Promise.all([
    db.select({ r: col, profissional: profissionais.nome }).from(tabela).leftJoin(profissionais, ligacao).where(onde)
      .orderBy(direcao(col[c.ordem.campo]), asc(col.id)).limit(POR_PAGINA).offset(((f.pagina ?? 1) - 1) * POR_PAGINA),
    db.select({ total: count() }).from(tabela).leftJoin(profissionais, ligacao).where(onde),
  ]);
  return { linhas: linhas.map((l) => ({ ...(l.r as Registro), profissional: l.profissional })) as Registro[], total };
}

export async function obter(db: Banco | Tx, c: Cadastro, id: string): Promise<Registro | null> {
  const [r] = await db.select().from(TABELAS[c.slug]).where(eq(colunasDe(c).id, id));
  if (!r) return null;
  const p = PARTICIPANTES[c.slug];
  if (!p) return r as Registro;
  const lista = await db.select({ id: p.profissionalId }).from(p).where(eq(p.registroId, id));
  return { ...(r as Registro), participantes: lista.map((x) => x.id) };
}

/** Ativos, mais os já ligados ao registro, para não sumirem ao editar algo antigo. */
export async function opcoesDeProfissionais(db: Banco, incluir: string[] = []) {
  return db.select({ id: profissionais.id, nome: profissionais.nome, categoria: profissionais.categoria, ativo: profissionais.ativo })
    .from(profissionais)
    .where(or(eq(profissionais.ativo, true), incluir.length ? inArray(profissionais.id, incluir) : undefined))
    .orderBy(asc(profissionais.nome));
}

const normal = (v: unknown) =>
  Array.isArray(v) ? [...v].sort().join() : typeof v === "string" && /^\d\d:\d\d:\d\d$/.test(v) ? v.slice(0, 5) : v ?? null;

/** Textos longos entram na auditoria só como "alterado", para o histórico não duplicar o conteúdo. */
function diferencas(c: Cadastro, antes: Registro, depois: Record<string, unknown>) {
  const mudou: Record<string, unknown> = {};
  for (const f of c.campos) {
    const a = normal(antes[f.nome]), d = normal(depois[f.nome]);
    if (a === d) continue;
    mudou[f.rotulo] = f.tipo === "area" || f.tipo === "participantes" || f.tipo === "profissional" ? "alterado" : { de: a, para: d };
  }
  return mudou;
}

async function conferirConflito(tx: Tx, t: { profissionalId: string; data: string; inicio: string; fim: string }, ignorar?: string) {
  const vizinhos = await tx.select().from(escalas).where(and(
    eq(escalas.profissionalId, t.profissionalId), gte(escalas.data, somarDias(t.data, -1)), lte(escalas.data, somarDias(t.data, 1)),
    ignorar ? ne(escalas.id, ignorar) : undefined,
  ));
  const c = vizinhos.find((v) => sobrepoe(v, t));
  if (c) {
    throw new ErroDeRegra(
      `Esta pessoa já tem turno em ${formatarData(c.data)}, das ${c.inicio.slice(0, 5)} às ${c.fim.slice(0, 5)}. Nada foi salvo.`,
    );
  }
}

/** Próximo código do ano, como DJ-2027-001. O contador não recua quando uma demanda é excluída. */
async function proximoCodigo(tx: Tx, ano: string) {
  const [{ valor }] = await tx.insert(contadores).values({ chave: `judiciais-${ano}`, valor: 1 })
    .onConflictDoUpdate({ target: contadores.chave, set: { valor: sql`${contadores.valor} + 1` } }).returning({ valor: contadores.valor });
  return `DJ-${ano}-${String(valor).padStart(3, "0")}`;
}

/** Cria (id nulo) ou altera. Em escalas, `semanas` repete o turno no mesmo dia das semanas seguintes. */
export async function salvar(
  db: Banco, autor: Autor, c: Cadastro, id: string | null, dados: Record<string, unknown>, semanas = 1,
) {
  const tabela = TABELAS[c.slug];
  const { participantes, ...valores } = dados as Record<string, unknown> & { participantes?: string[] };
  const p = PARTICIPANTES[c.slug];

  return db.transaction(async (tx) => {
    // Evita que dois turnos conflitantes sejam gravados ao mesmo tempo.
    if (c.slug === "escalas") await tx.execute(sql`select pg_advisory_xact_lock(7202)`);

    const citados = [...new Set([...(participantes ?? []), ...(valores.profissionalId ? [valores.profissionalId as string] : [])])];
    if (citados.length) {
      const [{ total }] = await tx.select({ total: count() }).from(profissionais).where(inArray(profissionais.id, citados));
      if (total !== citados.length) throw new ErroDeRegra("Um dos profissionais escolhidos não existe mais. Atualize a página.");
    }

    const gravarParticipantes = async (registroId: string) => {
      if (!p) return;
      // Quem continua na lista mantém a presença já registrada.
      await tx.delete(p).where(and(eq(p.registroId, registroId), participantes?.length ? notInArray(p.profissionalId, participantes) : undefined));
      if (participantes?.length) await tx.insert(p).values(participantes.map((profissionalId) => ({ registroId, profissionalId }))).onConflictDoNothing();
    };

    if (id) {
      const antes = await obter(tx, c, id);
      if (!antes) throw new ErroDeRegra("Este registro não existe mais.");
      if (c.slug === "escalas") await conferirConflito(tx, valores as never, id);
      await tx.update(tabela).set({ ...valores, atualizadoEm: new Date() }).where(eq(colunasDe(c).id, id));
      await gravarParticipantes(id);
      if (c.slug === "judiciais" && antes.situacao !== valores.situacao) {
        await tx.insert(andamentos).values({
          demandaId: id, autorNome: autor.nome, automatico: true, texto: `Situação alterada de “${antes.situacao}” para “${valores.situacao}”.`,
        });
      }
      const mudou = diferencas(c, antes, dados);
      if (Object.keys(mudou).length) {
        await registrar(tx, autor, "alterou", c.entidade, id, { registro: valores[c.principal] ?? antes[c.principal], mudou });
      }
      return id;
    }

    if (c.slug === "judiciais") valores.codigo = await proximoCodigo(tx, (valores.recebidaEm as string).slice(0, 4));
    let primeiro = "";
    for (let i = 0; i < semanas; i++) {
      const linha = semanas > 1 ? { ...valores, data: somarDias(valores.data as string, 7 * i) } : valores;
      if (c.slug === "escalas") await conferirConflito(tx, linha as never);
      const [novo] = (await tx.insert(tabela).values(linha as never).returning({ id: colunasDe(c).id })) as { id: string }[];
      await gravarParticipantes(novo.id);
      if (c.slug === "judiciais") {
        await tx.insert(andamentos).values({ demandaId: novo.id, autorNome: autor.nome, automatico: true, texto: `Demanda registrada como “${valores.situacao}”.` });
      }
      primeiro ||= novo.id;
    }
    await registrar(tx, autor, "criou", c.entidade, primeiro, {
      registro: valores[c.principal], ...(semanas > 1 ? { semanas } : {}),
    });
    return primeiro;
  }).catch((e) => {
    if (temCodigo(e, "23505")) throw new ErroDeRegra("Já existe um registro com este nome.");
    throw e;
  });
}

/** Procura um código de erro do PostgreSQL, que pode vir embrulhado em outros erros. */
export function temCodigo(e: unknown, ...codigos: string[]): boolean {
  const x = e as { code?: string; cause?: unknown } | undefined;
  return !!x && (codigos.includes(x.code ?? "") || temCodigo(x.cause, ...codigos));
}

const VINCULO: Record<string, string> = {
  profissionais: "Este profissional tem escalas, reuniões, demandas ou outros registros. Para preservar o histórico, desmarque “Profissional ativo” em vez de excluir.",
  unidades: "Esta unidade tem totais lançados. Para preservar o histórico, desmarque “Unidade ativa” em vez de excluir.",
  indicadores: "Este indicador tem totais lançados. Para preservar o histórico, desmarque “Indicador ativo” em vez de excluir.",
};

export async function excluir(db: Banco, autor: Autor, c: Cadastro, id: string) {
  try {
    await db.transaction(async (tx) => {
      const [r] = (await tx.delete(TABELAS[c.slug]).where(eq(colunasDe(c).id, id)).returning()) as Registro[];
      if (!r) throw new ErroDeRegra("Este registro não existe mais.");
      await registrar(tx, autor, "excluiu", c.entidade, id, { registro: r[c.principal] });
    });
  } catch (e) {
    if (temCodigo(e, "23503", "23001")) throw new ErroDeRegra(VINCULO[c.slug] ?? "Este registro está em uso e não pode ser excluído.");
    throw e;
  }
}

export async function escalaDaSemana(db: Banco, segunda: string, profissionalId?: string) {
  return db.select({
    id: escalas.id, data: escalas.data, inicio: escalas.inicio, fim: escalas.fim, atividade: escalas.atividade, local: escalas.local,
    profissionalId: escalas.profissionalId, nome: profissionais.nome, categoria: profissionais.categoria, cargaHoraria: profissionais.cargaHoraria,
  }).from(escalas).innerJoin(profissionais, eq(profissionais.id, escalas.profissionalId))
    .where(and(gte(escalas.data, segunda), lt(escalas.data, somarDias(segunda, 7)), profissionalId ? eq(escalas.profissionalId, profissionalId) : undefined))
    .orderBy(asc(escalas.data), asc(escalas.inicio), asc(profissionais.nome));
}

/** Participação no ano, de uma pessoa. Só conta o que já aconteceu. */
export async function resumoDoProfissional(db: Banco, id: string, dia: string) {
  const ano = `${dia.slice(0, 4)}-01-01`;
  const [[r], [cap]] = await Promise.all([
    db.select({ total: count() }).from(reuniaoParticipantes).innerJoin(reunioes, eq(reunioes.id, reuniaoParticipantes.registroId))
      .where(and(eq(reuniaoParticipantes.profissionalId, id), gte(reunioes.data, ano), lte(reunioes.data, dia))),
    db.select({ total: count(), horas: sum(capacitacoes.cargaHoraria).mapWith(Number) }).from(capacitacaoParticipantes)
      .innerJoin(capacitacoes, eq(capacitacoes.id, capacitacaoParticipantes.registroId))
      .where(and(eq(capacitacaoParticipantes.profissionalId, id), eq(capacitacaoParticipantes.presente, true), eq(capacitacoes.situacao, "Realizada"), gte(capacitacoes.data, ano), lte(capacitacoes.data, dia))),
  ]);
  return { reunioes: r.total, capacitacoes: cap.total, horas: cap.horas ?? 0 };
}

export async function resumoDaEquipe(db: Banco, dia: string) {
  const ano = `${dia.slice(0, 4)}-01-01`;
  const [[a], [b], [d], [o]] = await Promise.all([
    db.select({ n: count() }).from(profissionais).where(eq(profissionais.ativo, true)),
    db.select({ n: count() }).from(escalas).where(eq(escalas.data, dia)),
    db.select({ n: count() }).from(capacitacoes).where(and(eq(capacitacoes.situacao, "Realizada"), gte(capacitacoes.data, ano), lte(capacitacoes.data, dia))),
    db.select({ n: count() }).from(ocorrencias).where(ne(ocorrencias.situacao, "Resolvida")),
  ]);
  return { ativos: a.n, turnosHoje: b.n, capacitacoesNoAno: d.n, ocorrenciasPendentes: o.n };
}
