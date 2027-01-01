import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { acaoExcluirPlano } from "@/app/acoes-projetos";
import { Baixar } from "@/componentes/baixar";
import { Cronograma } from "@/componentes/cronograma";
import { EditorPlano } from "@/componentes/editor-plano";
import { Excluir } from "@/componentes/excluir";
import { Progresso } from "@/componentes/progresso";
import { Situacao } from "@/componentes/situacao";
import { obterBanco } from "@/db";
import { formatarData, formatarInstante, hoje } from "@/lib/datas";
import { pode } from "@/lib/permissoes";
import { textoCusto } from "@/lib/planos";
import { AREAS_PROJETO } from "@/lib/projetos";
import { exigirPermissao } from "@/lib/sessao";
import { dadosDoPlano, obterPlano } from "@/servicos/planos";
import { listarProjetos } from "@/servicos/projetos";

export const metadata: Metadata = { title: "Plano de ação" };

export default async function PaginaPlano({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirPermissao("projetos"), { id } = await params;
  const db = await obterBanco(), dia = hoje();
  const p = z.uuid().safeParse(id).success ? await obterPlano(db, id) : null;
  if (!p) notFound();
  const editar = pode(s.perfil, "projetos", "editar");
  const projetos = editar ? (await listarProjetos(db, AREAS_PROJETO.geral.nome)).map((x) => ({ id: x.id, nome: x.nome })) : [];
  if (p.projetoId && p.projeto && !projetos.some((x) => x.id === p.projetoId)) projetos.push({ id: p.projetoId, nome: p.projeto });
  return (
    <>
      <Link href="/projetos/planos" className="text-verde-escuro underline">Voltar para planos de ação</Link>
      <h1 className="mt-3 text-xl font-semibold text-azul">{p.nome}</h1>
      <p className="mb-4 text-sm text-suave">Criado por {p.autorNome}. Última alteração em {formatarInstante(p.atualizadoEm)}, por {p.alteradoPor}.{p.projetoId && <> Projeto: <Link href={`/projetos/${p.projetoId}`} className="text-verde-escuro underline">{p.projeto}</Link>.</>}</p>
      {editar ? <EditorPlano key={p.id} id={p.id} versao={p.versao} inicial={dadosDoPlano(p)} projetos={projetos} hoje={dia} /> : (
        <>
          <section className="cartao space-y-4 p-5">
            <p className="flex flex-wrap items-center gap-3"><Situacao nome={p.situacao} />{p.responsavel.trim() || "Responsável não definido"}</p>
            {([["Objetivo", p.objetivo], ["Meta", p.meta]] as const).map(([n, t]) => <div key={n}><h2 className="font-semibold text-azul">{n}</h2><p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{t.trim() || "Não preenchido"}</p></div>)}
          </section>
          <section className="cartao my-5 space-y-4 p-5">
            <h2 className="font-semibold text-azul">Ações</h2>
            <Progresso etapas={p.acoes} tipo="acao" />
            <p className="text-sm text-suave">{textoCusto(p.acoes)}</p>
            <Cronograma itens={p.acoes.map((a) => ({ ...a, nome: a.oQue }))} hoje={dia} andando={p.situacao === "Em andamento"} />
            <ol className="list-decimal space-y-4 pl-6">
              {p.acoes.map((a, i) => (
                <li key={i}><span className="font-medium">{a.oQue}</span><span className="block text-sm text-suave">{a.situacao}</span>
                  <dl className="mt-1 text-sm">{([["Por que", a.porQue], ["Onde", a.onde], ["Início", a.inicio && formatarData(a.inicio)], ["Prazo", a.fim && formatarData(a.fim)], ["Quem", a.quem], ["Como", a.como], ["Quanto", a.quanto && `R$ ${a.quanto}`]] as const)
                    .filter(([, v]) => v?.trim()).map(([n, v]) => <div key={n}><dt className="inline font-medium">{n}: </dt><dd className="inline [overflow-wrap:anywhere]">{v}</dd></div>)}</dl>
                </li>
              ))}
            </ol>
          </section>
          <div className="flex gap-3"><Baixar base={`/baixar/plano/${p.id}`} formatos={["pdf", "xlsx"]} /></div>
        </>
      )}
      {pode(s.perfil, "projetos", "excluir") && <Excluir acao={acaoExcluirPlano.bind(null, p.id)} rotulo="Excluir plano" pergunta="Excluir este plano com todas as ações? Não é possível desfazer." />}
    </>
  );
}
