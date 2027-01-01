"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { obterBanco } from "@/db";
import { esquemaDocumento } from "@/lib/documentos";
import { exigirPermissao } from "@/lib/sessao";
import type { Estado } from "@/lib/validacao";
import { criarDeModelo, duplicar, excluirDocumento, salvarDocumento } from "@/servicos/documentos";
import { ErroDeRegra } from "@/servicos/usuarios";

export async function acaoCriarDocumento(origem: "pronto" | "documento", ref: string): Promise<Estado> {
  const s = await exigirPermissao("documentos", "editar");
  const db = await obterBanco();
  let id: string;
  try {
    if (origem === "documento") {
      if (!z.uuid().safeParse(ref).success) return { erro: "Documento inválido." };
      id = await duplicar(db, s, ref);
    } else id = await criarDeModelo(db, s, String(ref));
  } catch (e) {
    if (e instanceof ErroDeRegra) return { erro: e.message };
    throw e;
  }
  revalidatePath("/documentos", "layout");
  redirect(`/documentos/${id}`);
}

/** `salvo` é o conteúdo exato que está no banco: a tela compara com ele para avisar sobre alterações pendentes. */
export type EstadoDocumento = { ok?: string; erro?: string; versao?: number; salvo?: string };

export async function acaoSalvarDocumento(id: string, anterior: EstadoDocumento, dados: FormData): Promise<EstadoDocumento> {
  const s = await exigirPermissao("documentos", "editar");
  const manter = { versao: anterior.versao, salvo: anterior.salvo };
  const bruto = String(dados.get("dados") ?? "");
  const versao = z.coerce.number().int().positive().safeParse(dados.get("versao"));
  let json: unknown;
  try { json = JSON.parse(bruto); } catch { return { ...manter, erro: "Não foi possível ler o documento. Tente de novo." }; }
  const r = esquemaDocumento.safeParse(json);
  if (!r.success) {
    const { path, message } = r.error.issues[0];
    const onde = path[1] === "secoes" && typeof path[2] === "number" ? `Seção ${path[2] + 1}: `
      : path[1] === "linhas" && typeof path[2] === "number" ? `Linha ${path[2] + 1}: ` : "";
    return { ...manter, erro: onde + message };
  }
  if (!versao.success || !z.uuid().safeParse(id).success) return { ...manter, erro: "Documento inválido. Recarregue a página." };
  try {
    const nova = await salvarDocumento(await obterBanco(), s, id, versao.data, r.data);
    revalidatePath("/documentos", "layout");
    return { ok: "Documento salvo.", versao: nova, salvo: bruto };
  } catch (e) {
    if (e instanceof ErroDeRegra) return { ...manter, erro: e.message };
    throw e;
  }
}

export async function acaoExcluirDocumento(id: string): Promise<Estado> {
  const s = await exigirPermissao("documentos", "excluir");
  if (!z.uuid().safeParse(id).success) return { erro: "Documento inválido." };
  try {
    await excluirDocumento(await obterBanco(), s, id);
  } catch (e) {
    if (e instanceof ErroDeRegra) return { erro: e.message };
    throw e;
  }
  revalidatePath("/documentos", "layout");
  redirect("/documentos?aviso=excluido");
}
