"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { obterBanco } from "@/db";
import { esquemaDocumento } from "@/lib/documentos";
import { esquemaPedido, esquemaRascunho, paraDocumento, TAREFAS_IA } from "@/lib/ia";
import { exigirPermissao } from "@/lib/sessao";
import type { Estado } from "@/lib/validacao";
import { criarDocumento } from "@/servicos/documentos";
import { escreverComIa, ligarIa, type RespostaIa } from "@/servicos/ia";
import { ErroDeRegra } from "@/servicos/usuarios";

export async function acaoLigarIa(ligada: boolean): Promise<Estado> {
  const s = await exigirPermissao("sistema", "editar");
  try { await ligarIa(await obterBanco(), s, ligada === true); } catch (e) {
    if (e instanceof ErroDeRegra) return { erro: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: ligada ? "Assistente ligado." : "Assistente desligado." };
}

export type EstadoIa = { erro?: string; resposta?: RespostaIa; tarefa?: string };

export async function acaoEscreverComIa(_: EstadoIa, dados: FormData): Promise<EstadoIa> {
  const s = await exigirPermissao("documentos", "editar");
  const r = esquemaPedido.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: r.error.issues[0].message };
  try {
    return { tarefa: r.data.tarefa, resposta: await escreverComIa(await obterBanco(), s, TAREFAS_IA.find((t) => t.slug === r.data.tarefa)!, r.data.texto) };
  } catch (e) {
    if (e instanceof ErroDeRegra) return { erro: e.message };
    throw e;
  }
}

export async function acaoGuardarRascunho(slug: string, bruto: unknown): Promise<Estado> {
  const s = await exigirPermissao("documentos", "editar");
  const t = TAREFAS_IA.find((x) => x.slug === slug), r = esquemaRascunho.safeParse(bruto);
  if (!t || !r.success) return { erro: "Não foi possível ler o rascunho. Gere de novo." };
  // Passa pela mesma validação de qualquer documento, inclusive a de números de identificação.
  const d = esquemaDocumento.safeParse(paraDocumento(t, r.data));
  if (!d.success) return { erro: d.error.issues[0].message };
  const id = await criarDocumento(await obterBanco(), s, d.data, "assistente de escrita");
  revalidatePath("/documentos", "layout");
  redirect(`/documentos/${id}`);
}
