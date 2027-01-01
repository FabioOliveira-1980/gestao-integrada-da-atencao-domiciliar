"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { hoje } from "@/lib/datas";
import { esquemaAvaliacao, esquemaPresenca, NOTAS } from "@/lib/educacao";
import { esquemaPlano } from "@/lib/planos";
import { AREAS_PROJETO, esquemaProjeto, type AreaProjeto } from "@/lib/projetos";
import { falhaDeValidacao, type Estado } from "@/lib/validacao";
import { salvarAvaliacao, salvarPresenca } from "@/servicos/educacao";
import { criarPlano, excluirPlano, salvarPlano } from "@/servicos/planos";
import { criarProjeto, excluirProjeto, salvarProjeto } from "@/servicos/projetos";
import { moverTarefa, type Origem } from "@/servicos/tarefas";
import { exigirPermissao } from "@/lib/sessao";
import { executar, salvarEditor, type EstadoEditor } from "./salvar-editor";

const uuid = (id: unknown): id is string => z.uuid().safeParse(id).success;

/** A área decide a permissão e vem do navegador: só vale uma das que existem. */
function lerArea(area: AreaProjeto) {
  if (!Object.hasOwn(AREAS_PROJETO, area)) throw new Error("Área desconhecida.");
  return AREAS_PROJETO[area];
}

export async function acaoCriarProjeto(area: AreaProjeto, slug: string): Promise<Estado> {
  const a = lerArea(area);
  const r = await executar(a.recurso, "editar", (db, s) => criarProjeto(db, s, a.nome, String(slug)));
  if (!r.id) return r;
  redirect(`${a.base}/${r.id}`);
}

export async function acaoSalvarProjeto(area: AreaProjeto, id: string, anterior: EstadoEditor, dados: FormData): Promise<EstadoEditor> {
  const a = lerArea(area);
  return salvarEditor({
    recurso: a.recurso, esquema: esquemaProjeto, ok: "Projeto salvo.",
    onde: (c) => c[0] === "etapas" && typeof c[1] === "number" ? `Etapa ${c[1] + 1}: ` : "",
    gravar: (db, s, versao, d) => salvarProjeto(db, s, a.nome, id, versao, d),
  }, id, anterior, dados);
}

export async function acaoExcluirProjeto(area: AreaProjeto, id: string): Promise<Estado> {
  const a = lerArea(area);
  if (!uuid(id)) return { erro: "Projeto inválido." };
  const r = await executar(a.recurso, "excluir", (db, s) => excluirProjeto(db, s, a.nome, id));
  if (r.erro) return r;
  redirect(`${a.lista}?aviso=excluido`);
}

export async function acaoCriarPlano(slug: string, projetoId: string | null): Promise<Estado> {
  if (projetoId !== null && !uuid(projetoId)) return { erro: "Projeto inválido." };
  const r = await executar("projetos", "editar", (db, s) => criarPlano(db, s, String(slug), projetoId));
  if (!r.id) return r;
  redirect(`/projetos/planos/${r.id}`);
}

export async function acaoSalvarPlano(id: string, anterior: EstadoEditor, dados: FormData): Promise<EstadoEditor> {
  return salvarEditor({
    recurso: "projetos", esquema: esquemaPlano, ok: "Plano salvo.",
    onde: (c) => c[0] === "acoes" && typeof c[1] === "number" ? `Ação ${c[1] + 1}: ` : "",
    gravar: (db, s, versao, d) => salvarPlano(db, s, id, versao, d),
  }, id, anterior, dados);
}

export async function acaoExcluirPlano(id: string): Promise<Estado> {
  if (!uuid(id)) return { erro: "Plano inválido." };
  const r = await executar("projetos", "excluir", (db, s) => excluirPlano(db, s, id));
  if (r.erro) return r;
  redirect("/projetos/planos?aviso=excluido");
}

const esquemaMover = z.object({ origem: z.enum(["projeto", "plano"]), id: z.uuid(), indice: z.number().int().min(0).max(100), versao: z.number().int().positive(), situacao: z.string() });

/** Quem pode mover depende da área da tarefa, conferida no serviço com o perfil desta sessão. */
export async function acaoMoverTarefa(t: { origem: Origem; id: string; indice: number; versao: number; situacao: string }): Promise<Estado> {
  const s = await exigirPermissao("projetos");
  const r = esquemaMover.safeParse(t);
  if (!r.success) return { erro: "Tarefa inválida. Recarregue a página." };
  return executar("projetos", "ver", (db) => moverTarefa(db, s, r.data));
}

export async function acaoSalvarPresenca(id: string, _: Estado, dados: FormData): Promise<Estado> {
  await exigirPermissao("equipe", "editar");
  const r = esquemaPresenca.safeParse({ presentes: dados.getAll("presentes"), externos: dados.get("externos") ?? "" });
  if (!uuid(id)) return { erro: "Capacitação inválida." };
  if (!r.success) return { ...falhaDeValidacao(r.error, dados), erro: "Confira os campos destacados." };
  const e = await executar("equipe", "editar", (db, s) => salvarPresenca(db, s, id, r.data, hoje()));
  return e.erro ? e : { ok: "Presença salva. A capacitação está como Realizada." };
}

export async function acaoSalvarAvaliacao(id: string, _: Estado, dados: FormData): Promise<Estado> {
  await exigirPermissao("equipe", "editar");
  const campos = [...NOTAS.map((n) => n.nome), "funcionou", "melhorar", "aplicacao"];
  const r = esquemaAvaliacao.safeParse(Object.fromEntries(campos.map((c) => [c, dados.get(c) ?? ""])));
  if (!uuid(id)) return { erro: "Capacitação inválida." };
  if (!r.success) return { ...falhaDeValidacao(r.error, dados), erro: "Confira os campos destacados." };
  const e = await executar("equipe", "editar", (db, s) => salvarAvaliacao(db, s, id, r.data));
  return e.erro ? e : { ok: "Avaliação salva." };
}
