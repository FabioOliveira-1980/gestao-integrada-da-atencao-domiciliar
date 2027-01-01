import type { Metadata } from "next";
import Link from "next/link";
import { CriarDocumento } from "@/componentes/criar-documento";
import { obterBanco } from "@/db";
import { FORMATOS } from "@/lib/documentos";
import { MODELOS } from "@/lib/modelos";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { listarDocumentos } from "@/servicos/documentos";

export const metadata: Metadata = { title: "Modelos" };

const NOME = { pdf: "PDF", docx: "Word", xlsx: "Excel" };

export default async function PaginaNovoDocumento() {
  const s = await exigirPermissao("documentos");
  const editar = pode(s.perfil, "documentos", "editar");
  const { linhas: daEquipe } = await listarDocumentos(await obterBanco(), { modelo: true });
  return (
    <>
      <Link href="/documentos" className="text-verde-escuro underline">Voltar para documentos</Link>
      <h1 className="mb-1 mt-3 text-2xl font-semibold text-azul">{editar ? "Novo documento" : "Modelos"}</h1>
      {editar && (
        <>
          <p className="mb-4 text-suave">Comece em branco ou por um modelo. O modelo original não muda.</p>
          <div className="mb-8 flex flex-wrap gap-3">
            <CriarDocumento origem="pronto" referencia="texto" rotulo="Texto em branco" />
            <CriarDocumento origem="pronto" referencia="planilha" rotulo="Planilha em branco" />
          </div>
        </>
      )}
      {daEquipe.length > 0 && (
        <>
          <h2 className="mb-3 text-lg font-semibold text-azul">Modelos da equipe</h2>
          <ul className="cartao mb-8 divide-y divide-linha">
            {daEquipe.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div><p className="font-medium">{m.titulo}</p><p className="text-sm text-suave">{m.categoria}</p></div>
                <div className="flex gap-3">
                  <Link href={`/documentos/${m.id}`} className="botao-claro">{editar ? "Editar modelo" : "Abrir"}</Link>
                  {editar && <CriarDocumento origem="documento" referencia={m.id} rotulo="Usar" descricao={`Usar ${m.titulo}`} destaque />}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <h2 className="mb-3 text-lg font-semibold text-azul">Modelos prontos</h2>
      <ul className="cartao divide-y divide-linha">
        {MODELOS.map((m) => (
          <li key={m.slug} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="max-w-md">
              <p className="font-medium">{m.titulo}</p>
              <p className="text-sm text-suave">{m.categoria}{m.somenteBaixar ? ". Leva dados do paciente: baixe e preencha fora do sistema." : ""}</p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              {FORMATOS[m.conteudo.tipo].map((f) => <a key={f} href={`/baixar/modelo/${m.slug}/${f}`} className="text-verde-escuro underline" aria-label={`Baixar ${m.titulo} em branco, ${NOME[f]}`}>{NOME[f]} em branco</a>)}
              {editar && !m.somenteBaixar && <CriarDocumento origem="pronto" referencia={m.slug} rotulo="Usar" descricao={`Usar ${m.titulo}`} destaque />}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
