import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormCadastro } from "@/componentes/form-cadastro";
import { INDICADORES } from "@/lib/cadastros";
import { exigirPermissao } from "@/lib/sessao";

export const metadata: Metadata = { title: "Configurar indicadores" };

export default async function PaginaNovoItem({ params }: { params: Promise<{ tipo: string }> }) {
  const { tipo } = await params;
  const c = INDICADORES.find((x) => x.slug === tipo);
  if (!c) notFound();
  await exigirPermissao(c.recurso, "editar");
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold text-azul">{c.novo}</h1>
      <div className="cartao max-w-2xl p-5"><FormCadastro slug={c.slug} rota={c.rota} id={null} campos={c.campos} valores={{}} pessoas={[]} /></div>
    </>
  );
}
