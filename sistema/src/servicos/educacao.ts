import { and, asc, count, desc, eq, gte, inArray, lte, ne, sql } from "drizzle-orm";
import type { Banco } from "@/db";
import { capacitacaoAvaliacoes, capacitacaoParticipantes, capacitacoes, profissionais, reuniaoParticipantes, reunioes } from "@/db/schema";
import { formatarData, formatarHoras } from "@/lib/datas";
import { NOTAS, respostas, satisfacao, type DadosAvaliacao, type Notas } from "@/lib/educacao";
import { pode, type Perfil } from "@/lib/permissoes";
import type { Arquivo } from "./exportar";
import { listarTarefas } from "./tarefas";
import { ErroDeRegra, registrar, type Autor } from "./usuarios";

const ENTIDADE = "equipe: capacitações";
type Tx = Parameters<Parameters<Banco["transaction"]>[0]>[0];
type Capacitacao = typeof capacitacoes.$inferSelect;
export type Participante = { id: string; nome: string; categoria: string; presente: boolean | null };

const participantesDe = (db: Banco | Tx, id: string): Promise<Participante[]> =>
  db.select({ id: profissionais.id, nome: profissionais.nome, categoria: profissionais.categoria, presente: capacitacaoParticipantes.presente })
    .from(capacitacaoParticipantes).innerJoin(profissionais, eq(profissionais.id, capacitacaoParticipantes.profissionalId))
    .where(eq(capacitacaoParticipantes.registroId, id)).orderBy(asc(profissionais.nome));

/** A presença conta como registrada quando alguém foi marcado ou quando só houve gente de fora. */
const registrada = (c: { externos: number }, p: { presente: boolean | null }[]) => c.externos > 0 || p.some((x) => x.presente !== null);
const compareceram = (c: { externos: number }, p: { presente: boolean | null }[]) => c.externos + p.filter((x) => x.presente).length;

export async function obterCapacitacao(db: Banco, id: string) {
  const [[c], participantes, [avaliacao]] = await Promise.all([
    db.select().from(capacitacoes).where(eq(capacitacoes.id, id)), participantesDe(db, id),
    db.select().from(capacitacaoAvaliacoes).where(eq(capacitacaoAvaliacoes.capacitacaoId, id)),
  ]);
  return c ? { ...c, participantes, avaliacao: avaliacao ?? null, presencaRegistrada: registrada(c, participantes), compareceram: compareceram(c, participantes) } : null;
}
export type FichaCapacitacao = NonNullable<Awaited<ReturnType<typeof obterCapacitacao>>>;

async function travar(tx: Tx, id: string): Promise<Capacitacao> {
  const [c] = await tx.select().from(capacitacoes).where(eq(capacitacoes.id, id)).for("update");
  if (!c) throw new ErroDeRegra("Esta capacitação foi excluída.");
  return c;
}
const somaAvaliacao = (n: number) => `${n === 1 ? "1 resposta" : `${n} respostas`}`;

/** Marca quem veio, aceita quem não estava inscrito e passa a capacitação para Realizada. */
export async function salvarPresenca(db: Banco, autor: Autor, id: string, d: { presentes: string[]; externos: number }, hoje: string) {
  const presentes = [...new Set(d.presentes)];
  await db.transaction(async (tx) => {
    const c = await travar(tx, id);
    if (c.situacao === "Cancelada") throw new ErroDeRegra("Esta capacitação foi cancelada.");
    if (c.data > hoje) throw new ErroDeRegra(`A presença pode ser registrada a partir de ${formatarData(c.data)}, data da capacitação.`);
    if (!presentes.length && !d.externos) throw new ErroDeRegra("Marque quem compareceu ou informe a quantidade de pessoas de fora. Se ninguém veio, mude a situação para Cancelada.");
    if (presentes.length) {
      const [{ n }] = await tx.select({ n: count() }).from(profissionais).where(inArray(profissionais.id, presentes));
      if (n !== presentes.length) throw new ErroDeRegra("Um dos profissionais escolhidos não existe mais. Atualize a página.");
    }
    const [a] = await tx.select().from(capacitacaoAvaliacoes).where(eq(capacitacaoAvaliacoes.capacitacaoId, id));
    if (a && respostas(a) > presentes.length + d.externos) throw new ErroDeRegra(`A avaliação já tem ${somaAvaliacao(respostas(a))}, mais do que o número de presentes. Corrija a avaliação primeiro.`);
    await tx.update(capacitacaoParticipantes).set({ presente: false }).where(eq(capacitacaoParticipantes.registroId, id));
    if (presentes.length) {
      await tx.insert(capacitacaoParticipantes).values(presentes.map((profissionalId) => ({ registroId: id, profissionalId, presente: true })))
        .onConflictDoUpdate({ target: [capacitacaoParticipantes.registroId, capacitacaoParticipantes.profissionalId], set: { presente: true } });
    }
    await tx.update(capacitacoes).set({ externos: d.externos, situacao: "Realizada", atualizadoEm: new Date() }).where(eq(capacitacoes.id, id));
    await registrar(tx, autor, "alterou", ENTIDADE, id, { registro: c.titulo, presenca: { presentes: presentes.length, externos: d.externos } });
  });
}

export async function salvarAvaliacao(db: Banco, autor: Autor, id: string, d: DadosAvaliacao) {
  await db.transaction(async (tx) => {
    const c = await travar(tx, id);
    const p = await participantesDe(tx, id);
    if (c.situacao !== "Realizada" || !registrada(c, p)) throw new ErroDeRegra("Registre a presença antes da avaliação.");
    const n = respostas(d), vieram = compareceram(c, p);
    if (!n) throw new ErroDeRegra("Informe quantas respostas houve em pelo menos uma opção.");
    if (n > vieram) throw new ErroDeRegra(`São ${somaAvaliacao(n)} para ${vieram === 1 ? "1 pessoa presente" : `${vieram} pessoas presentes`}. Confira os números.`);
    await tx.insert(capacitacaoAvaliacoes).values({ ...d, capacitacaoId: id, autorNome: autor.nome })
      .onConflictDoUpdate({ target: capacitacaoAvaliacoes.capacitacaoId, set: { ...d, autorNome: autor.nome, atualizadoEm: new Date() } });
    await registrar(tx, autor, "alterou", ENTIDADE, id, { registro: c.titulo, avaliacao: Object.fromEntries(NOTAS.map((x) => [x.rotulo, d[x.nome]])) });
  });
}

const doAno = (ano: string) => and(gte(capacitacoes.data, `${ano}-01-01`), lte(capacitacoes.data, `${ano}-12-31`));

/** Capacitações do ano com os números de cada uma e o resumo. */
export async function educacaoNoAno(db: Banco, ano: string) {
  const [lista, presencas, avaliacoes] = await Promise.all([
    db.select().from(capacitacoes).where(doAno(ano)).orderBy(desc(capacitacoes.data), asc(capacitacoes.titulo)),
    db.select({ id: capacitacaoParticipantes.registroId, presente: capacitacaoParticipantes.presente }).from(capacitacaoParticipantes)
      .innerJoin(capacitacoes, eq(capacitacoes.id, capacitacaoParticipantes.registroId)).where(doAno(ano)),
    db.select({ a: capacitacaoAvaliacoes }).from(capacitacaoAvaliacoes).innerJoin(capacitacoes, eq(capacitacoes.id, capacitacaoAvaliacoes.capacitacaoId)).where(doAno(ano)),
  ]);
  const linhas = lista.map((c) => {
    const p = presencas.filter((x) => x.id === c.id), a = avaliacoes.find((x) => x.a.capacitacaoId === c.id)?.a ?? null;
    return { ...c, inscritos: p.length, presencaRegistrada: registrada(c, p), compareceram: compareceram(c, p), satisfacao: a && satisfacao(a), avaliacao: a };
  });
  const feitas = linhas.filter((c) => c.situacao === "Realizada");
  const notas = feitas.reduce<Notas>((s, c) => c.avaliacao ? { otimo: s.otimo + c.avaliacao.otimo, bom: s.bom + c.avaliacao.bom, regular: s.regular + c.avaliacao.regular, ruim: s.ruim + c.avaliacao.ruim } : s,
    { otimo: 0, bom: 0, regular: 0, ruim: 0 });
  return {
    linhas,
    resumo: {
      realizadas: feitas.length, horas: feitas.reduce((s, c) => s + c.cargaHoraria, 0), participacoes: feitas.reduce((s, c) => s + c.compareceram, 0),
      satisfacao: satisfacao(notas), respostas: respostas(notas), semPresenca: feitas.filter((c) => !c.presencaRegistrada).length,
    },
  };
}

/** Horas de cada profissional no ano. Quem está ativo aparece mesmo sem nenhuma participação. */
export async function participacaoPorProfissional(db: Banco, ano: string) {
  const [pessoas, linhas] = await Promise.all([
    db.select({ id: profissionais.id, nome: profissionais.nome, categoria: profissionais.categoria, ativo: profissionais.ativo }).from(profissionais).orderBy(asc(profissionais.nome)),
    db.select({ id: capacitacaoParticipantes.profissionalId, presente: capacitacaoParticipantes.presente, horas: capacitacoes.cargaHoraria }).from(capacitacaoParticipantes)
      .innerJoin(capacitacoes, eq(capacitacoes.id, capacitacaoParticipantes.registroId)).where(and(doAno(ano), eq(capacitacoes.situacao, "Realizada"))),
  ]);
  return pessoas.map((p) => {
    const dele = linhas.filter((l) => l.id === p.id), veio = dele.filter((l) => l.presente);
    return { ...p, participacoes: veio.length, faltas: dele.filter((l) => l.presente === false).length, horas: veio.reduce((s, l) => s + l.horas, 0) };
  }).filter((p) => p.ativo || p.participacoes || p.faltas);
}

export type Compromisso = { tipo: "Capacitação" | "Reunião" | "Prazo"; data: string; hora: string | null; titulo: string; detalhe: string; href: string };

/** Capacitações, reuniões e prazos ainda abertos de projetos e planos, dentro do intervalo. */
export async function agenda(db: Banco, perfil: Perfil, de: string, ate: string, hoje: string): Promise<Compromisso[]> {
  const ve = pode(perfil, "equipe");
  const [c, r, t] = await Promise.all([
    ve ? db.select().from(capacitacoes).where(and(gte(capacitacoes.data, de), lte(capacitacoes.data, ate), ne(capacitacoes.situacao, "Cancelada"))) : [],
    ve ? db.select().from(reunioes).where(and(gte(reunioes.data, de), lte(reunioes.data, ate))) : [],
    listarTarefas(db, perfil, hoje),
  ]);
  return [
    ...c.map((x): Compromisso => ({ tipo: "Capacitação", data: x.data, hora: null, titulo: x.titulo, detalhe: `${formatarHoras(x.cargaHoraria)}, ${x.situacao.toLowerCase()}`, href: `/projetos/educacao/${x.id}` })),
    ...r.map((x): Compromisso => ({ tipo: "Reunião", data: x.data, hora: x.hora?.slice(0, 5) ?? null, titulo: x.titulo, detalhe: x.local ?? "", href: `/equipe/reunioes/${x.id}` })),
    ...t.filter((x) => x.fim && x.fim >= de && x.fim <= ate && x.situacao !== "Concluída").map((x): Compromisso => ({ tipo: "Prazo", data: x.fim!, hora: null, titulo: x.nome, detalhe: x.registro, href: x.href })),
  ].sort((a, b) => a.data.localeCompare(b.data) || (a.hora ?? "").localeCompare(b.hora ?? "") || a.titulo.localeCompare(b.titulo, "pt-BR"));
}

const ou = (t: string | null | undefined, vazio = "Não preenchido") => t?.trim() || vazio;

export function listaDePresenca(c: FichaCapacitacao): Arquivo {
  return {
    titulo: `Lista de presença: ${c.titulo}`, emBranco: true, pesos: [3, 2, 3],
    subtitulo: `${formatarData(c.data)}, ${formatarHoras(c.cargaHoraria)}.${c.instrutor ? ` Responsável: ${c.instrutor}.` : ""}`,
    conteudo: { tipo: "planilha", colunas: ["Nome", "Categoria", "Assinatura"], linhas: [...c.participantes.map((p) => [p.nome, p.categoria, ""]), ...Array.from({ length: 10 }, () => ["", "", ""])] },
  };
}

export function relatorioDaCapacitacao(c: FichaCapacitacao, agora: string): Arquivo {
  const a = c.avaliacao;
  const nomes = (v: boolean) => c.participantes.filter((p) => p.presente === v).map((p) => `${p.nome} (${p.categoria})`).join("\n");
  const faltas = nomes(false);
  return {
    titulo: c.titulo, subtitulo: `Relatório de capacitação. Situação: ${c.situacao}. Gerado em ${agora}.`,
    conteudo: { tipo: "texto", secoes: [
      { titulo: "Dados gerais", texto: `Data: ${formatarData(c.data)}\nCarga horária: ${formatarHoras(c.cargaHoraria)}\nResponsável ou instrutor: ${ou(c.instrutor, "Não informado")}` },
      { titulo: "Conteúdo", texto: ou(c.conteudo) },
      { titulo: "Participação", texto: c.presencaRegistrada
        ? [`Compareceram: ${c.compareceram}`, nomes(true), c.externos ? `Pessoas de fora do cadastro: ${c.externos}` : "", faltas && `Inscritos que não compareceram:\n${faltas}`].filter(Boolean).join("\n\n")
        : `Presença ainda não registrada. Inscritos: ${c.participantes.length}.` },
      ...(a ? [
        { titulo: "Avaliação", texto: `${NOTAS.map((n) => `${n.rotulo}: ${a[n.nome]}`).join("\n")}\nRespostas: ${respostas(a)} de ${c.compareceram} presentes` },
        { titulo: "O que funcionou bem", texto: ou(a.funcionou) }, { titulo: "O que pode melhorar", texto: ou(a.melhorar) }, { titulo: "Aplicação no trabalho", texto: ou(a.aplicacao) },
      ] : [{ titulo: "Avaliação", texto: "Ainda não registrada" }]),
    ] },
  };
}

export async function arquivoDeParticipacao(db: Banco, ano: string, agora: string): Promise<Arquivo> {
  const linhas = await participacaoPorProfissional(db, ano);
  const n = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return {
    titulo: `Participação em capacitações, ${ano}`, subtitulo: `Só conta a presença registrada. Gerado em ${agora}.`, pesos: [3, 2.2, 1.3, 1, 1],
    conteudo: { tipo: "planilha", colunas: ["Profissional", "Categoria", "Participações", "Faltas", "Horas"], linhas: linhas.map((p) => [p.nome + (p.ativo ? "" : " (inativo)"), p.categoria, n(p.participacoes), n(p.faltas), n(p.horas)]) },
  };
}

export async function ataDaReuniao(db: Banco, id: string, agora: string): Promise<Arquivo | null> {
  const [r] = await db.select().from(reunioes).where(eq(reunioes.id, id));
  if (!r) return null;
  const pessoas = await db.select({ nome: profissionais.nome, categoria: profissionais.categoria }).from(reuniaoParticipantes)
    .innerJoin(profissionais, eq(profissionais.id, reuniaoParticipantes.profissionalId)).where(eq(reuniaoParticipantes.registroId, id)).orderBy(sql`lower(${profissionais.nome})`);
  return {
    titulo: `Ata de reunião: ${r.titulo}`, subtitulo: `Gerado em ${agora}.`,
    conteudo: { tipo: "texto", secoes: [
      { titulo: "Data, horário e local", texto: [formatarData(r.data), r.hora?.slice(0, 5), r.local].filter(Boolean).join(", ") },
      { titulo: "Participantes", texto: pessoas.map((p) => `${p.nome} (${p.categoria})`).join("\n") || "Nenhum participante marcado" },
      { titulo: "Pauta", texto: ou(r.pauta) }, { titulo: "O que foi decidido", texto: ou(r.registro) }, { titulo: "Encaminhamentos", texto: ou(r.encaminhamentos) },
      { titulo: "Assinaturas", texto: "\n\n_______________________________________\n\n_______________________________________" },
    ] },
  };
}
