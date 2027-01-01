import { eq } from "drizzle-orm";
import type { Banco } from "@/db";
import { planosAcao, projetos } from "@/db/schema";
import { pode, type Perfil } from "@/lib/permissoes";
import { areaPeloNome, atrasada, SITUACOES_ETAPA } from "@/lib/projetos";
import { ErroDeRegra, registrar, type Autor } from "./usuarios";

export type Origem = "projeto" | "plano";
export type Tarefa = {
  origem: Origem; id: string; indice: number; versao: number; registro: string; href: string; nome: string; responsavel: string; fim: string | null; situacao: string;
  editavel: boolean; atrasada: boolean;
};

/** Etapas de projetos e ações de planos em andamento, só das áreas que o perfil pode ver. */
export async function listarTarefas(db: Banco, perfil: Perfil, hoje: string): Promise<Tarefa[]> {
  const [pr, pl] = await Promise.all([
    db.select().from(projetos).where(eq(projetos.situacao, "Em andamento")),
    pode(perfil, "projetos") ? db.select().from(planosAcao).where(eq(planosAcao.situacao, "Em andamento")) : [],
  ]);
  const deProjetos = pr.flatMap((p) => {
    const area = areaPeloNome(p.area);
    if (!pode(perfil, area.recurso)) return [];
    return p.etapas.map((e, indice): Tarefa => ({
      origem: "projeto", id: p.id, indice, versao: p.versao, registro: p.nome, href: `${area.base}/${p.id}`, nome: e.nome, responsavel: e.responsavel.trim(), fim: e.fim, situacao: e.situacao,
      editavel: pode(perfil, area.recurso, "editar"), atrasada: atrasada(e, hoje),
    }));
  });
  const dePlanos = pl.flatMap((p) => p.acoes.map((a, indice): Tarefa => ({
    origem: "plano", id: p.id, indice, versao: p.versao, registro: p.nome, href: `/projetos/planos/${p.id}`, nome: a.oQue, responsavel: a.quem.trim(), fim: a.fim, situacao: a.situacao,
    editavel: pode(perfil, "projetos", "editar"), atrasada: atrasada(a, hoje),
  })));
  return [...deProjetos, ...dePlanos].sort((a, b) => (a.fim ?? "9").localeCompare(b.fim ?? "9") || a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Muda a situação de uma tarefa no quadro. A versão garante que a tarefa ainda é a mesma que a pessoa viu. */
export async function moverTarefa(db: Banco, autor: Autor & { perfil: Perfil }, t: { origem: Origem; id: string; indice: number; versao: number; situacao: string }) {
  if (!SITUACOES_ETAPA.includes(t.situacao)) throw new ErroDeRegra("Situação desconhecida.");
  const mudou = "Este registro mudou depois que você abriu o quadro. Recarregue a página e tente de novo.";
  await db.transaction(async (tx) => {
    const tabela = t.origem === "projeto" ? projetos : planosAcao;
    const [r] = t.origem === "projeto" ? await tx.select().from(projetos).where(eq(projetos.id, t.id)).for("update") : await tx.select().from(planosAcao).where(eq(planosAcao.id, t.id)).for("update");
    const recurso = r && "area" in r ? areaPeloNome(r.area).recurso : "projetos";
    if (!pode(autor.perfil, recurso, "editar")) throw new ErroDeRegra("Seu perfil não pode alterar esta tarefa.");
    if (!r || r.versao !== t.versao || r.situacao !== "Em andamento") throw new ErroDeRegra(mudou);
    const trocar = <T extends { situacao: string }>(lista: T[]) => {
      if (!lista[t.indice]) throw new ErroDeRegra(mudou);
      return lista.map((x, i) => (i === t.indice ? { ...x, situacao: t.situacao } : x));
    };
    const [antes, nome] = "etapas" in r ? [r.etapas[t.indice]?.situacao, r.etapas[t.indice]?.nome] : [r.acoes[t.indice]?.situacao, r.acoes[t.indice]?.oQue];
    await tx.update(tabela).set({ ...("etapas" in r ? { etapas: trocar(r.etapas) } : { acoes: trocar(r.acoes) }), versao: r.versao + 1, alteradoPor: autor.nome, atualizadoEm: new Date() } as never).where(eq(tabela.id, t.id));
    await registrar(tx, autor, "alterou", t.origem === "projeto" ? "projeto" : "plano de ação", t.id, { registro: r.nome, tarefa: nome, situacao: { de: antes, para: t.situacao } });
  });
}
