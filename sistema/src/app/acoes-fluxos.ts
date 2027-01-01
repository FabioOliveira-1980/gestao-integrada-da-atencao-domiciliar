"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { hoje } from "@/lib/datas";
import { esquemaFluxo } from "@/lib/fluxos";
import type { Estado } from "@/lib/validacao";
import { criarBiblioteca, criarFluxo, duplicarFluxo, excluirFluxo, salvarFluxo } from "@/servicos/fluxos";
import { executar, salvarEditor, type EstadoEditor } from "./salvar-editor";

export async function acaoCriarFluxo(origem: "modelo" | "fluxo", ref: string): Promise<Estado> {
  if (origem === "fluxo" && !z.uuid().safeParse(ref).success) return { erro: "Fluxo inválido." };
  const r = await executar("fluxos", "editar", (db, s) => origem === "fluxo" ? duplicarFluxo(db, s, ref) : criarFluxo(db, s, String(ref)));
  if (!r.id) return r;
  redirect(`/fluxos/${r.id}/editar`);
}

export async function acaoCriarBiblioteca(): Promise<Estado> {
  const r = await executar("fluxos", "editar", criarBiblioteca);
  if (r.erro) return r;
  redirect("/fluxos?aviso=biblioteca");
}

export async function acaoSalvarFluxo(id: string, anterior: EstadoEditor, dados: FormData): Promise<EstadoEditor> {
  return salvarEditor({ recurso: "fluxos", esquema: esquemaFluxo, ok: "Fluxo salvo.", gravar: (db, s, versao, d) => salvarFluxo(db, s, id, versao, d, hoje()) }, id, anterior, dados);
}

export async function acaoExcluirFluxo(id: string): Promise<Estado> {
  if (!z.uuid().safeParse(id).success) return { erro: "Fluxo inválido." };
  const r = await executar("fluxos", "excluir", (db, s) => excluirFluxo(db, s, id));
  if (r.erro) return r;
  redirect("/fluxos?aviso=excluido");
}
