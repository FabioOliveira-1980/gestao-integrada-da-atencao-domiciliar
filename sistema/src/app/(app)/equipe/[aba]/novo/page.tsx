import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormCadastro } from "@/componentes/form-cadastro";
import { obterBanco } from "@/db";
import { EQUIPE } from "@/lib/cadastros";
import { exigirPermissao } from "@/lib/sessao";
import { opcoesDeProfissionais } from "@/servicos/cadastros";

const acharCadastro = (aba: string) => EQUIPE.find((c) => c.slug === aba);

type Props = { params: Promise<{ aba: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: acharCadastro((await params).aba)?.novo };
}

export default async function PaginaNovo({ params }: Props) {
  const c = acharCadastro((await params).aba);
  if (!c) notFound();
  await exigirPermissao(c.recurso, "editar");
  const pessoas = c.slug === "profissionais" ? [] : await opcoesDeProfissionais(await obterBanco());
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold text-azul">{c.novo}</h1>
      <div className="cartao max-w-2xl p-5"><FormCadastro slug={c.slug} rota={c.rota} id={null} campos={c.campos} valores={{}} pessoas={pessoas} /></div>
    </>
  );
}
