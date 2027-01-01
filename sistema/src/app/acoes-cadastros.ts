"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { obterBanco } from "@/db";
import { acharCadastro, lerFormulario, validar } from "@/lib/cadastros";
import { segundaDaSemana } from "@/lib/datas";
import { exigirPermissao } from "@/lib/sessao";
import type { Estado } from "@/lib/validacao";
import { excluir, salvar } from "@/servicos/cadastros";
import { ErroDeRegra } from "@/servicos/usuarios";

function cadastroOuErro(slug: string) {
  const c = acharCadastro(slug);
  if (!c) throw new Error("Cadastro desconhecido.");
  return c;
}

export async function acaoSalvarCadastro(slug: string, id: string | null, _: Estado, dados: FormData): Promise<Estado> {
  const c = cadastroOuErro(slug);
  const s = await exigirPermissao(c.recurso, "editar");
  const bruto = lerFormulario(c, dados);
  const valores = Object.fromEntries(Object.entries(bruto).map(([k, v]) => [k, Array.isArray(v) ? v.join() : v === true ? "on" : v === false ? "off" : String(v)]));
  const repetir = slug === "escalas" && !id ? String(dados.get("semanas") ?? "1") : "1";

  const r = validar(c, bruto);
  const semanas = z.coerce.number().int().min(1).max(12).safeParse(repetir);
  if (!r.success || !semanas.success || (id && !z.uuid().safeParse(id).success)) {
    return {
      erro: "Confira os campos destacados.",
      campos: { ...(r.success ? {} : z.flattenError(r.error).fieldErrors), ...(semanas.success ? {} : { semanas: ["Informe de 1 a 12 semanas."] }) },
      valores: { ...valores, semanas: repetir },
    };
  }
  try {
    await salvar(await obterBanco(), s, c, id, r.data, semanas.data);
  } catch (e) {
    if (e instanceof ErroDeRegra) return { erro: e.message, valores: { ...valores, semanas: repetir } };
    throw e;
  }
  revalidatePath("/", "layout");
  const semana = slug === "escalas" ? `&semana=${segundaDaSemana(r.data.data as string)}` : "";
  redirect(`${c.rota}?aviso=salvo${semana}`);
}

export async function acaoExcluirCadastro(slug: string, id: string): Promise<Estado> {
  const c = cadastroOuErro(slug);
  const s = await exigirPermissao(c.recurso, "excluir");
  if (!z.uuid().safeParse(id).success) return { erro: "Registro inválido." };
  try {
    await excluir(await obterBanco(), s, c, id);
  } catch (e) {
    if (e instanceof ErroDeRegra) return { erro: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(`${c.rota}?aviso=excluido`);
}
