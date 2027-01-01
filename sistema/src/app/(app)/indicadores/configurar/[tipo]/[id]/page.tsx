import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BotaoExcluir, FormCadastro } from "@/componentes/form-cadastro";
import { obterBanco } from "@/db";
import { INDICADORES } from "@/lib/cadastros";
import { paraFormulario } from "@/lib/exibicao";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { obter } from "@/servicos/cadastros";

export const metadata: Metadata = { title: "Configurar indicadores" };

export default async function PaginaItem({ params }: { params: Promise<{ tipo: string; id: string }> }) {
  const { tipo, id } = await params;
  const c = INDICADORES.find((x) => x.slug === tipo);
  if (!c || !z.uuid().safeParse(id).success) notFound();
  const s = await exigirPermissao(c.recurso, "editar");
  const r = await obter(await obterBanco(), c, id);
  if (!r) notFound();
  return (
    <>
      <Link href={c.rota} className="text-verde-escuro underline">Voltar para configurar</Link>
      <h1 className="mb-4 mt-3 text-xl font-semibold text-azul">{String(r.nome)}</h1>
      <div className="cartao max-w-2xl p-5"><FormCadastro slug={c.slug} rota={c.rota} id={id} campos={c.campos} valores={paraFormulario(c, r)} pessoas={[]} /></div>
      {pode(s.perfil, c.recurso, "excluir") && <BotaoExcluir slug={c.slug} id={id} />}
    </>
  );
}
