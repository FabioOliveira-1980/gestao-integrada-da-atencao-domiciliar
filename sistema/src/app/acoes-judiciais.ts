"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obterBanco } from "@/db";
import { AVISO_IDENTIFICADOR, limparTexto, temIdentificador } from "@/lib/identificadores";
import { exigirPermissao } from "@/lib/sessao";
import type { Estado } from "@/lib/validacao";
import { anotarAndamento, apagarAndamento } from "@/servicos/judiciais";
import { ErroDeRegra } from "@/servicos/usuarios";

const esquema = z.string().transform(limparTexto).pipe(
  z.string().trim().min(3, "Escreva a anotação.").max(2000, "Use até 2000 caracteres.").refine((t) => !temIdentificador(t), AVISO_IDENTIFICADOR),
);

export async function acaoAnotar(demandaId: string, _: Estado, dados: FormData): Promise<Estado> {
  const s = await exigirPermissao("judiciais", "editar");
  const texto = String(dados.get("texto") ?? "");
  const r = esquema.safeParse(texto);
  if (!r.success) return { erro: r.error.issues[0].message, valores: { texto } };
  if (!z.uuid().safeParse(demandaId).success) return { erro: "Demanda inválida." };
  try {
    await anotarAndamento(await obterBanco(), s, demandaId, r.data);
  } catch (e) {
    if (e instanceof ErroDeRegra) return { erro: e.message, valores: { texto } };
    throw e;
  }
  revalidatePath(`/judiciais/${demandaId}`);
  return { ok: "Anotação salva." };
}

export async function acaoApagarAndamento(id: string): Promise<Estado> {
  const s = await exigirPermissao("judiciais", "excluir");
  if (!z.uuid().safeParse(id).success) return { erro: "Anotação inválida." };
  try {
    revalidatePath(`/judiciais/${await apagarAndamento(await obterBanco(), s, id)}`);
  } catch (e) {
    if (e instanceof ErroDeRegra) return { erro: e.message };
    throw e;
  }
  return { ok: "Anotação apagada." };
}
