import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Banco } from "@/db";
import { obterBanco } from "@/db";
import type { Acao, Recurso } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import type { Estado } from "@/lib/validacao";
import { ErroDeRegra, type Autor } from "@/servicos/usuarios";

/** `salvo` é o conteúdo exato que está no banco: a tela compara com ele para avisar sobre alterações pendentes. */
export type EstadoEditor = { ok?: string; erro?: string; versao?: number; salvo?: string };

export async function salvarEditor<T>(
  p: { recurso: Recurso; esquema: z.ZodType<T>; ok: string; onde?: (caminho: PropertyKey[]) => string; gravar: (db: Banco, autor: Autor, versao: number, d: T) => Promise<number> },
  id: string, anterior: EstadoEditor, dados: FormData,
): Promise<EstadoEditor> {
  const s = await exigirPermissao(p.recurso, "editar");
  const manter = { versao: anterior.versao, salvo: anterior.salvo };
  const bruto = String(dados.get("dados") ?? "");
  const versao = z.coerce.number().int().positive().safeParse(dados.get("versao"));
  let json: unknown;
  try { json = JSON.parse(bruto); } catch { return { ...manter, erro: "Não foi possível ler o que foi enviado. Tente de novo." }; }
  const r = p.esquema.safeParse(json);
  if (!r.success) return { ...manter, erro: (p.onde?.(r.error.issues[0].path) ?? "") + r.error.issues[0].message };
  if (!versao.success || !z.uuid().safeParse(id).success) return { ...manter, erro: "Registro inválido. Recarregue a página." };
  try {
    const nova = await p.gravar(await obterBanco(), s, versao.data, r.data);
    revalidatePath("/", "layout");
    return { ok: p.ok, versao: nova, salvo: bruto };
  } catch (e) {
    if (e instanceof ErroDeRegra) return { ...manter, erro: e.message };
    throw e;
  }
}

/** Executa uma criação ou exclusão e transforma regra de negócio em mensagem para a tela. */
export async function executar(recurso: Recurso, acao: Acao, fazer: (db: Banco, autor: Autor) => Promise<string | void>): Promise<Estado & { id?: string }> {
  const s = await exigirPermissao(recurso, acao);
  try {
    const id = await fazer(await obterBanco(), s);
    revalidatePath("/", "layout");
    return { id: id ?? undefined };
  } catch (e) {
    if (e instanceof ErroDeRegra) return { erro: e.message };
    throw e;
  }
}
