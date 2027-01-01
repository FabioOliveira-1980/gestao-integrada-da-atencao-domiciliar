import { and, asc, count, eq, gte, inArray, isNotNull, lt, lte, notExists, sql } from "drizzle-orm";
import type { Banco } from "@/db";
import { capacitacaoParticipantes, capacitacoes, envios, fluxos, indicadores, planos, planosAcao, projetos, totais, unidades } from "@/db/schema";
import { alertasDeTotais, mesesAte, SENTIDOS, SUGESTOES, SUGESTOES_PALIATIVOS, ultimoMesFechado, type Alerta } from "@/lib/indicadores";
import { pode, type Perfil } from "@/lib/permissoes";
import { areaPeloNome, etapasAtrasadas } from "@/lib/projetos";
import { temCodigo } from "./cadastros";
import { resumoDemandas } from "./judiciais";
import { copiaAtrasada } from "./backup";
import { ErroDeRegra, registrar, type Autor } from "./usuarios";

export const listarUnidades = (db: Banco) => db.select().from(unidades).orderBy(sql`${unidades.ativo} desc`, asc(unidades.nome));
export const listarIndicadores = (db: Banco) => db.select().from(indicadores).orderBy(sql`${indicadores.ativo} desc`, asc(indicadores.ordem), asc(indicadores.nome));

/** Totais de um intervalo de meses, com a fonte de cada um. */
export const lerTotais = (db: Banco, de: string, ate: string) =>
  db.select({
    unidadeId: envios.unidadeId, mes: envios.mes, indicadorId: totais.indicadorId, valor: totais.valor,
    fonte: envios.fonte, observacao: envios.observacao, autorNome: envios.autorNome,
  }).from(totais).innerJoin(envios, eq(envios.id, totais.envioId)).where(and(gte(envios.mes, de), lte(envios.mes, ate)));

export async function lerBase(db: Banco, meses: string[]) {
  const [u, i, t] = await Promise.all([listarUnidades(db), listarIndicadores(db), lerTotais(db, meses[0], meses[meses.length - 1])]);
  return { unidades: u, indicadores: i, totais: t };
}

export async function obterEnvio(db: Banco, unidadeId: string, mes: string) {
  const [e] = await db.select().from(envios).where(and(eq(envios.unidadeId, unidadeId), eq(envios.mes, mes)));
  if (!e) return null;
  const linhas = await db.select().from(totais).where(eq(totais.envioId, e.id));
  return { ...e, valores: Object.fromEntries(linhas.map((l) => [l.indicadorId, l.valor])) as Record<string, number> };
}

export type DadosEnvio = { fonte: string; observacao: string | null; valores: Record<string, number | null> };

/** `versao` 0 cria. Nas demais, só grava se ninguém alterou depois que a tela foi aberta. */
export async function salvarEnvio(db: Banco, autor: Autor, unidadeId: string, mes: string, versao: number, d: DadosEnvio, hoje: string) {
  if (mes > ultimoMesFechado(hoje)) throw new ErroDeRegra("Este mês ainda não terminou. Os totais podem ser lançados a partir do primeiro dia do mês seguinte.");
  const informados = Object.entries(d.valores).filter((x): x is [string, number] => x[1] !== null);
  if (!informados.length) throw new ErroDeRegra("Preencha pelo menos um total. Use 0 quando não houve nenhum caso.");
  try {
    await db.transaction(async (tx) => {
      const [u] = await tx.select({ nome: unidades.nome }).from(unidades).where(eq(unidades.id, unidadeId));
      if (!u) throw new ErroDeRegra("Esta unidade não existe mais.");
      const ids = Object.keys(d.valores);
      const nomes = new Map((await tx.select({ id: indicadores.id, nome: indicadores.nome }).from(indicadores).where(inArray(indicadores.id, ids))).map((i) => [i.id, i.nome]));
      if (nomes.size !== ids.length) throw new ErroDeRegra("A lista de indicadores mudou. Recarregue a página.");

      const capa = { fonte: d.fonte, observacao: d.observacao, autorNome: autor.nome };
      let envioId: string;
      let antes = new Map<string, number>();
      if (versao === 0) {
        [{ id: envioId }] = await tx.insert(envios).values({ unidadeId, mes, ...capa }).returning({ id: envios.id });
      } else {
        const [e] = await tx.update(envios).set({ ...capa, versao: versao + 1, atualizadoEm: new Date() })
          .where(and(eq(envios.unidadeId, unidadeId), eq(envios.mes, mes), eq(envios.versao, versao))).returning({ id: envios.id });
        if (!e) throw new ErroDeRegra("Outra pessoa alterou estes totais enquanto você preenchia. Anote o que mudou e recarregue a página.");
        envioId = e.id;
        antes = new Map((await tx.select().from(totais).where(eq(totais.envioId, envioId))).map((t) => [t.indicadorId, t.valor]));
        await tx.delete(totais).where(and(eq(totais.envioId, envioId), inArray(totais.indicadorId, ids)));
      }
      await tx.insert(totais).values(informados.map(([indicadorId, valor]) => ({ envioId, indicadorId, valor })));
      const mudou = Object.fromEntries(ids.filter((i) => (antes.get(i) ?? null) !== d.valores[i])
        .map((i) => [nomes.get(i)!, { de: antes.get(i) ?? null, para: d.valores[i] }]));
      await registrar(tx, autor, versao ? "alterou" : "criou", "totais mensais", envioId, { registro: `${u.nome}, ${mes}`, mudou });
    });
  } catch (e) {
    if (temCodigo(e, "23505")) throw new ErroDeRegra("Outra pessoa acabou de lançar este mês. Recarregue a página para ver os totais.");
    throw e;
  }
}

export async function excluirEnvio(db: Banco, autor: Autor, unidadeId: string, mes: string) {
  await db.transaction(async (tx) => {
    const [e] = await tx.select({ id: envios.id, nome: unidades.nome }).from(envios).innerJoin(unidades, eq(unidades.id, envios.unidadeId))
      .where(and(eq(envios.unidadeId, unidadeId), eq(envios.mes, mes)));
    if (!e) throw new ErroDeRegra("Estes totais não existem mais.");
    // Os valores ficam na auditoria, para que a exclusão possa ser refeita à mão.
    const linhas = await tx.select({ nome: indicadores.nome, valor: totais.valor }).from(totais)
      .innerJoin(indicadores, eq(indicadores.id, totais.indicadorId)).where(eq(totais.envioId, e.id));
    await tx.delete(envios).where(eq(envios.id, e.id));
    await registrar(tx, autor, "excluiu", "totais mensais", e.id, { registro: `${e.nome}, ${mes}`, valores: Object.fromEntries(linhas.map((l) => [l.nome, l.valor])) });
  });
}

/** Cadastra a lista sugerida, só quando ainda não há nenhum indicador. */
export async function usarSugestoes(db: Banco, autor: Autor) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(7203)`);
    const [{ n }] = await tx.select({ n: count() }).from(indicadores);
    if (n) throw new ErroDeRegra("Já existem indicadores cadastrados.");
    await tx.insert(indicadores).values(SUGESTOES.map((s, i) => ({ ...s, sentido: SENTIDOS[0], ordem: (i + 1) * 10 })));
    await registrar(tx, autor, "criou", "indicadores: lista", undefined, { registro: "Lista sugerida", quantidade: SUGESTOES.length });
  });
}

/** Acrescenta os indicadores de cuidados paliativos que ainda não existem, sem mexer nos demais. */
export async function usarSugestoesPaliativos(db: Banco, autor: Autor) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(7203)`);
    const atuais = await tx.select({ id: indicadores.id, nome: indicadores.nome, ordem: indicadores.ordem }).from(indicadores);
    const por = new Map(atuais.map((i) => [i.nome.toLowerCase(), i.id]));
    const existentes = SUGESTOES_PALIATIVOS.flatMap((s) => por.get(s.nome.toLowerCase()) ?? []);
    const novos = SUGESTOES_PALIATIVOS.filter((s) => !por.has(s.nome.toLowerCase()));
    const ultima = Math.max(0, ...atuais.map((i) => i.ordem));
    if (existentes.length) await tx.update(indicadores).set({ area: SUGESTOES_PALIATIVOS[0].area, atualizadoEm: new Date() }).where(inArray(indicadores.id, existentes));
    if (novos.length) await tx.insert(indicadores).values(novos.map((s, i) => ({ ...s, sentido: SENTIDOS[0], destaque: false, ordem: Math.min(999, ultima + (i + 1) * 10) })));
    await registrar(tx, autor, "criou", "indicadores: lista", undefined, { registro: "Lista de cuidados paliativos", criados: novos.map((s) => s.nome) });
  });
}

/** Tudo que pede atenção, respeitando o que o perfil pode ver. Urgentes primeiro. */
export async function listarAlertas(db: Banco, perfil: Perfil, hoje: string): Promise<Alerta[]> {
  const ve = (r: Parameters<typeof pode>[1], a?: Parameters<typeof pode>[2]) => pode(perfil, r, a);
  const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
  const [j, base, cap, pl, fl, pr, pa, sp] = await Promise.all([
    ve("judiciais") ? resumoDemandas(db, hoje) : null,
    ve("indicadores") ? lerBase(db, mesesAte(ultimoMesFechado(hoje), 12)) : null,
    ve("equipe", "editar") ? db.select({ n: count() }).from(capacitacoes).where(and(eq(capacitacoes.situacao, "Programada"), lt(capacitacoes.data, hoje))) : null,
    ve("gestaoPessoas") ? db.select({ n: count() }).from(planos).where(and(eq(planos.situacao, "Em andamento"), lt(planos.prazo, hoje))) : null,
    ve("fluxos", "editar") ? db.select({ n: count() }).from(fluxos).where(and(eq(fluxos.situacao, "Vigente"), lt(fluxos.revisarEm, hoje))) : null,
    db.select({ id: projetos.id, area: projetos.area, nome: projetos.nome, situacao: projetos.situacao, etapas: projetos.etapas }).from(projetos).where(eq(projetos.situacao, "Em andamento")),
    ve("projetos", "editar") ? db.select({ id: planosAcao.id, nome: planosAcao.nome, situacao: planosAcao.situacao, etapas: planosAcao.acoes }).from(planosAcao).where(eq(planosAcao.situacao, "Em andamento")) : [],
    ve("equipe", "editar") ? db.select({ id: capacitacoes.id, titulo: capacitacoes.titulo }).from(capacitacoes).where(and(eq(capacitacoes.situacao, "Realizada"), eq(capacitacoes.externos, 0),
      notExists(db.select({ um: sql`1` }).from(capacitacaoParticipantes).where(and(eq(capacitacaoParticipantes.registroId, capacitacoes.id), isNotNull(capacitacaoParticipantes.presente)))))) : [],
  ]);
  const a: Alerta[] = [];
  if (ve("sistema") && (await copiaAtrasada(db))) a.push({ nivel: "atencao", titulo: "Nenhuma cópia de segurança baixada há mais de 30 dias", detalhe: "Guarde o arquivo fora deste computador.", href: "/configuracoes/sistema" });
  if (j?.vencidas) a.push({ nivel: "urgente", titulo: contar(j.vencidas, "demanda judicial vencida", "demandas judiciais vencidas"), href: "/judiciais?prazo=vencidas" });
  if (j?.proximas) a.push({ nivel: "atencao", titulo: contar(j.proximas, "demanda judicial perto do prazo", "demandas judiciais perto do prazo"), href: "/judiciais?prazo=proximas" });
  if (base) a.push(...alertasDeTotais({ ...base, hoje }, ve("indicadores", "editar")));
  if (pl?.[0].n) a.push({ nivel: "atencao", titulo: contar(pl[0].n, "plano de desenvolvimento com prazo vencido", "planos de desenvolvimento com prazo vencido"), href: "/equipe/planos?filtro=Em+andamento" });
  if (fl?.[0].n) a.push({ nivel: "atencao", titulo: contar(fl[0].n, "fluxo vigente passou da data de revisão", "fluxos vigentes passaram da data de revisão"), href: "/fluxos?situacao=Vigente" });
  for (const p of pr) {
    const area = areaPeloNome(p.area), n = ve(area.recurso, "editar") ? etapasAtrasadas(p, hoje) : 0;
    if (n) a.push({ nivel: "atencao", titulo: `Projeto ${p.nome}: ${contar(n, "etapa atrasada", "etapas atrasadas")}`, href: `${area.base}/${p.id}` });
  }
  for (const p of pa) {
    const n = etapasAtrasadas(p, hoje);
    if (n) a.push({ nivel: "atencao", titulo: `Plano ${p.nome}: ${contar(n, "ação atrasada", "ações atrasadas")}`, href: `/projetos/planos/${p.id}` });
  }
  if (sp.length) {
    a.push({ nivel: "atencao", titulo: contar(sp.length, "capacitação realizada sem presença registrada", "capacitações realizadas sem presença registrada"),
      detalhe: "Sem isso, as horas não contam para os participantes.", href: sp.length === 1 ? `/projetos/educacao/${sp[0].id}` : "/projetos/educacao" });
  }
  if (cap?.[0].n) {
    a.push({ nivel: "atencao", titulo: contar(cap[0].n, "capacitação já passou e continua como Programada", "capacitações já passaram e continuam como Programadas"),
      detalhe: "Registre a presença ou mude para Cancelada.", href: "/equipe/capacitacoes?filtro=Programada" });
  }
  return a.sort((x, y) => Number(y.nivel === "urgente") - Number(x.nivel === "urgente"));
}
