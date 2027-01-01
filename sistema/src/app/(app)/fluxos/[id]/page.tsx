import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, Pencil } from "lucide-react";
import { z } from "zod";
import { acaoCriarFluxo, acaoExcluirFluxo } from "@/app/acoes-fluxos";
import { BaixarImagem } from "@/componentes/baixar-imagem";
import { Criar } from "@/componentes/criar";
import { DesenhoFluxo } from "@/componentes/desenho-fluxo";
import { Excluir } from "@/componentes/excluir";
import { Situacao } from "@/componentes/situacao";
import { obterBanco } from "@/db";
import { formatarData, formatarInstante, hoje } from "@/lib/datas";
import { CAMPOS_DA_FICHA } from "@/lib/fluxos";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { obterFluxo, passoAPasso, textoProximo } from "@/servicos/fluxos";

export const metadata: Metadata = { title: "Fluxo" };

export default async function PaginaFluxo({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirPermissao("fluxos");
  const { id } = await params;
  const f = z.uuid().safeParse(id).success ? await obterFluxo(await obterBanco(), id, s.perfil) : null;
  if (!f) notFound();
  const editar = pode(s.perfil, "fluxos", "editar"), vigente = f.situacao === "Vigente";
  return (
    <>
      <Link href="/fluxos" className="text-verde-escuro underline">Voltar para fluxos</Link>
      <div className="mb-4 mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-azul">{f.titulo}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-suave"><Situacao nome={f.situacao} />
            {vigente ? `Aprovado por ${f.aprovadoPor} em ${formatarData(f.aprovadoEm!)}. Próxima revisão em ${formatarData(f.revisarEm!)}.` : `Última alteração em ${formatarInstante(f.atualizadoEm)}, por ${f.alteradoPor}.`}</p>
        </div>
        {editar && <div className="flex flex-wrap gap-3"><Link href={`/fluxos/${f.id}/editar`} className="botao"><Pencil className="size-5" aria-hidden />Editar</Link><Criar acao={acaoCriarFluxo.bind(null, "fluxo", f.id)} rotulo="Duplicar" /></div>}
      </div>
      {!vigente && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-amber-900">{f.situacao === "Rascunho" ? "Rascunho: ainda não foi aprovado e não deve orientar o atendimento." : "Arquivado: não está mais em uso."}</p>}
      {vigente && f.revisarEm! < hoje() && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-amber-900">A data de revisão já passou. Confirme com a coordenação se o fluxo continua válido.</p>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="cartao overflow-hidden">
          <h2 className="border-b border-linha px-5 py-3 font-semibold text-azul">Desenho</h2>
          <div className="overflow-x-auto"><DesenhoFluxo etapas={f.etapas} titulo={f.titulo} /></div>
        </section>
        <section className="cartao p-5">
          <h2 className="mb-3 font-semibold text-azul">Ficha</h2>
          <dl className="space-y-3">{CAMPOS_DA_FICHA.map((c) => <div key={c.nome}><dt className="text-sm font-medium text-suave">{c.rotulo}</dt><dd className={`whitespace-pre-wrap [overflow-wrap:anywhere] ${f[c.nome].trim() ? "" : "text-suave"}`}>{f[c.nome].trim() || "Não preenchido"}</dd></div>)}</dl>
        </section>
      </div>
      <section className="cartao mt-5 p-5">
        <h2 className="mb-3 font-semibold text-azul">Passo a passo</h2>
        <ol className="space-y-4">{passoAPasso(f.etapas).map((e) => (
          <li key={e.id} className="flex gap-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-verde-claro text-sm font-semibold text-azul">{e.numero}</span>
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p className="font-medium">{e.nome}</p>
              {(e.responsavel.trim() || e.prazo.trim()) && <p className="text-sm text-suave">{[e.responsavel.trim(), e.prazo.trim() && `prazo: ${e.prazo.trim()}`].filter(Boolean).join(", ")}</p>}
              {e.detalhe.trim() && <p className="whitespace-pre-wrap">{e.detalhe}</p>}
              {e.proximos.length > 0 && <p className="text-sm text-verde-escuro">{e.proximos.map(textoProximo).join("; ")}</p>}
            </div>
          </li>
        ))}</ol>
      </section>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {[["PDF", "pdf"], ["Word", "docx"]].map(([n, x]) => <a key={x} download className="botao-claro" href={`/baixar/fluxo/${f.id}/${x}`}><Download className="size-5" aria-hidden />{n}</a>)}
        <BaixarImagem etapas={f.etapas} nome={f.titulo.replace(/[\\/:*?"<>|]+/g, " ")} rascunho={!vigente} />
        <p className="text-sm text-suave">O Word traz a ficha e o passo a passo, sem o desenho.</p>
      </div>
      {pode(s.perfil, "fluxos", "excluir") && <Excluir acao={acaoExcluirFluxo.bind(null, f.id)} rotulo="Excluir fluxo" pergunta="Excluir este fluxo? Não é possível desfazer." />}
    </>
  );
}
