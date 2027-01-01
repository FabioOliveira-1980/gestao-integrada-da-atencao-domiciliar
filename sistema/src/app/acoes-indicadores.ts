"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { obterBanco } from "@/db";
import { hoje } from "@/lib/datas";
import { AVISO_IDENTIFICADOR, limparTexto, temIdentificador } from "@/lib/identificadores";
import { AVISO_TOTAL, lerTotal, mesValido } from "@/lib/indicadores";
import { exigirPermissao } from "@/lib/sessao";
import type { Estado } from "@/lib/validacao";
import { excluirEnvio, salvarEnvio, usarSugestoes, usarSugestoesPaliativos } from "@/servicos/indicadores";
import { ErroDeRegra } from "@/servicos/usuarios";

const texto = (max: number) => z.string().transform(limparTexto).pipe(
  z.string().trim().max(max, `Use até ${max} caracteres.`).refine((t) => !temIdentificador(t), AVISO_IDENTIFICADOR),
);
const capa = z.object({
  fonte: texto(160).pipe(z.string().min(3, "Informe de onde saíram os números.")),
  observacao: texto(1000).transform((t) => t || null),
  versao: z.coerce.number().int().min(0),
});
const alvoValido = (unidade: string, mes: string) => z.uuid().safeParse(unidade).success && mesValido(mes);

export async function acaoSalvarTotais(unidade: string, mes: string, _: Estado, dados: FormData): Promise<Estado> {
  const s = await exigirPermissao("indicadores", "editar");
  if (!alvoValido(unidade, mes)) return { erro: "Unidade ou mês inválido." };
  const r = capa.safeParse({ fonte: dados.get("fonte") ?? "", observacao: dados.get("observacao") ?? "", versao: dados.get("versao") ?? "0" });
  const campos: Record<string, string[] | undefined> = r.success ? {} : z.flattenError(r.error).fieldErrors;
  const valores: Record<string, number | null> = {};
  for (const [k, v] of dados) {
    if (!k.startsWith("t:")) continue;
    const id = k.slice(2);
    const n = lerTotal(String(v).slice(0, 40));
    if (n === undefined) campos[k] = [AVISO_TOTAL];
    else if (z.uuid().safeParse(id).success) valores[id] = n;
  }
  if (!r.success || Object.keys(campos).length) return { erro: "Confira os campos destacados.", campos };
  try {
    await salvarEnvio(await obterBanco(), s, unidade, mes, r.data.versao, { fonte: r.data.fonte, observacao: r.data.observacao, valores }, hoje());
  } catch (e) {
    if (e instanceof ErroDeRegra) return { erro: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(`/indicadores/lancar?aviso=salvo&ate=${mes}`);
}

export async function acaoExcluirTotais(unidade: string, mes: string): Promise<Estado> {
  const s = await exigirPermissao("indicadores", "excluir");
  if (!alvoValido(unidade, mes)) return { erro: "Unidade ou mês inválido." };
  try {
    await excluirEnvio(await obterBanco(), s, unidade, mes);
  } catch (e) {
    if (e instanceof ErroDeRegra) return { erro: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(`/indicadores/lancar?aviso=excluido&ate=${mes}`);
}

export async function acaoUsarSugestoes(): Promise<void> {
  const s = await exigirPermissao("indicadores", "editar");
  try {
    await usarSugestoes(await obterBanco(), s);
  } catch (e) {
    if (!(e instanceof ErroDeRegra)) throw e;
  }
  revalidatePath("/", "layout");
  redirect("/indicadores/configurar?aviso=salvo");
}

export async function acaoUsarSugestoesPaliativos(): Promise<void> {
  await usarSugestoesPaliativos(await obterBanco(), await exigirPermissao("indicadores", "editar"));
  revalidatePath("/", "layout");
  redirect("/paliativos/monitoramento?aviso=salvo");
}
