import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { acaoExcluirDocumento } from "@/app/acoes-documentos";
import { CriarDocumento } from "@/componentes/criar-documento";
import { EditorDocumento } from "@/componentes/editor-documento";
import { Excluir } from "@/componentes/excluir";
import { obterBanco } from "@/db";
import { formatarInstante } from "@/lib/datas";
import { FORMATOS } from "@/lib/documentos";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { obterDocumento } from "@/servicos/documentos";

export const metadata: Metadata = { title: "Documento" };

const NOME = { pdf: "PDF", docx: "Word", xlsx: "Excel" };

export default async function PaginaDocumento({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirPermissao("documentos");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const d = await obterDocumento(await obterBanco(), id);
  if (!d) notFound();
  const c = d.conteudo;
  const editar = pode(s.perfil, "documentos", "editar");
  return (
    <>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/documentos" className="text-verde-escuro underline">Voltar para documentos</Link>
          <h1 className="mt-3 text-2xl font-semibold text-azul">{d.titulo}</h1>
          <p className="text-sm text-suave">Criado por {d.autorNome}. Última alteração em {formatarInstante(d.atualizadoEm)}, por {d.alteradoPor}.</p>
        </div>
        {editar && <CriarDocumento origem="documento" referencia={d.id} rotulo={d.modelo ? "Criar documento deste modelo" : "Duplicar"} />}
      </div>
      {editar ? (
        <EditorDocumento key={d.id} id={d.id} versao={d.versao} inicial={{ titulo: d.titulo, categoria: d.categoria, modelo: d.modelo, conteudo: c }} />
      ) : (
        <>
          {c.tipo === "texto" ? (
            <div className="cartao space-y-5 p-5">
              {c.secoes.map((x, i) => <section key={i}><h2 className="font-semibold text-azul">{x.titulo}</h2><p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{x.texto || "Não preenchido"}</p></section>)}
            </div>
          ) : (
            <div className="cartao overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-verde-claro text-azul"><tr>{c.colunas.map((t, i) => <th key={i} className="p-3">{t}</th>)}</tr></thead>
                <tbody>{c.linhas.map((l, i) => <tr key={i} className="h-11 border-t border-linha">{l.map((v, k) => <td key={k} className="p-3">{v}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
          <div className="mt-4 flex gap-3">{FORMATOS[c.tipo].map((f) => <a key={f} className="botao-claro" href={`/baixar/documento/${d.id}/${f}`}>Baixar em {NOME[f]}</a>)}</div>
        </>
      )}
      {pode(s.perfil, "documentos", "excluir") && <Excluir acao={acaoExcluirDocumento.bind(null, d.id)} rotulo="Excluir documento" pergunta="Excluir este documento? Não é possível desfazer." />}
    </>
  );
}
