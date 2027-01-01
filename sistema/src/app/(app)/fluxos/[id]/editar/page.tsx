import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { EditorFluxo } from "@/componentes/editor-fluxo";
import { obterBanco } from "@/db";
import { exigirPermissao } from "@/lib/sessao";
import { dadosDoFluxo, obterFluxo } from "@/servicos/fluxos";

export const metadata: Metadata = { title: "Editar fluxo" };

export default async function PaginaEditarFluxo({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirPermissao("fluxos", "editar");
  const { id } = await params;
  const f = z.uuid().safeParse(id).success ? await obterFluxo(await obterBanco(), id, s.perfil) : null;
  if (!f) notFound();
  return (
    <>
      <Link href={`/fluxos/${f.id}`} className="text-verde-escuro underline">Ver o fluxo</Link>
      <h1 className="mb-4 mt-3 text-2xl font-semibold text-azul">Editar fluxo</h1>
      <EditorFluxo key={f.id} id={f.id} versao={f.versao} inicial={dadosDoFluxo(f)} />
    </>
  );
}
