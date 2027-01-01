// As telas de projeto são as mesmas em Cuidados Paliativos e em Projetos; a área define permissão e endereço.
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { z } from "zod";
import { acaoCriarPlano, acaoCriarProjeto, acaoExcluirProjeto } from "@/app/acoes-projetos";
import { Baixar } from "@/componentes/baixar";
import { CartaoPlano } from "@/componentes/cartao-plano";
import { Criar } from "@/componentes/criar";
import { Cronograma } from "@/componentes/cronograma";
import { EditorProjeto } from "@/componentes/editor-projeto";
import { Excluir } from "@/componentes/excluir";
import { FiltroNome, lerBusca } from "@/componentes/filtro-nome";
import { Progresso } from "@/componentes/progresso";
import { Situacao } from "@/componentes/situacao";
import { obterBanco } from "@/db";
import { formatarData, formatarInstante, hoje } from "@/lib/datas";
import { pode } from "@/lib/permissoes";
import { AREAS_PROJETO, etapasAtrasadas, MODELOS_PROJETO, SITUACOES_PROJETO, TEXTOS_DO_PROJETO, type AreaProjeto } from "@/lib/projetos";
import { exigirPermissao } from "@/lib/sessao";
import { listarPlanos } from "@/servicos/planos";
import { dadosDoProjeto, listarProjetos, obterProjeto } from "@/servicos/projetos";

export async function ListaDeProjetos({ area, searchParams }: { area: AreaProjeto; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const a = AREAS_PROJETO[area], s = await exigirPermissao(a.recurso), b = await lerBusca(searchParams);
  const lista = await listarProjetos(await obterBanco(), a.nome, { q: b.q, situacao: b.situacao });
  const editar = pode(s.perfil, a.recurso, "editar"), filtrou = !!(b.q || b.situacao), dia = hoje();
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-azul">Projetos</h1>
        {editar && <Link href={`${a.base}/novo`} className="botao"><Plus className="size-5" aria-hidden />Novo projeto</Link>}
      </div>
      {b.aviso === "excluido" && <p role="status" className="mb-4 rounded-lg bg-verde-claro p-3 text-azul">Projeto excluído.</p>}
      {(lista.length > 0 || filtrou) && <FiltroNome rotulo="Procurar pelo nome" q={b.q} campo={{ nome: "situacao", rotulo: "Situação" }} opcoes={SITUACOES_PROJETO.map((x) => ({ valor: x, nome: x }))} valor={b.situacao} limpar={a.lista} />}
      {lista.length === 0
        ? <p className="cartao p-8 text-center text-suave">{filtrou ? "Nada encontrado com esses filtros." : editar ? "Nenhum projeto ainda. Comece por um dos modelos ou em branco." : "Nenhum projeto ainda."}</p>
        : (
          <ul className="grid gap-4 md:grid-cols-2">
            {lista.map((p) => <CartaoPlano key={p.id} href={`${a.base}/${p.id}`} nome={p.nome} situacao={p.situacao} etapas={p.etapas} tipo="etapa" atraso={etapasAtrasadas(p, dia)}
              detalhe={[p.responsavel.trim() || "Sem responsável", p.fim && `término em ${formatarData(p.fim)}`].filter(Boolean).join(", ")} />)}
          </ul>
        )}
    </>
  );
}

export async function NovoProjeto({ area }: { area: AreaProjeto }) {
  const a = AREAS_PROJETO[area];
  await exigirPermissao(a.recurso, "editar");
  return (
    <>
      <Link href={a.lista} className="text-verde-escuro underline">Voltar para projetos</Link>
      <h1 className="mb-1 mt-3 text-lg font-semibold text-azul">Novo projeto</h1>
      <p className="mb-4 text-suave">Comece em branco ou por um modelo e adapte à realidade do serviço.</p>
      <Criar acao={acaoCriarProjeto.bind(null, area, "branco")} rotulo="Projeto em branco" />
      <ul className="cartao mt-6 divide-y divide-linha">
        {MODELOS_PROJETO.filter((m) => m.area === area).map((m) => (
          <li key={m.slug} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="max-w-2xl"><p className="font-medium">{m.dados.nome}</p><p className="text-sm text-suave">{m.dados.objetivoGeral} {m.dados.etapas.length} etapas sugeridas.</p></div>
            <Criar acao={acaoCriarProjeto.bind(null, area, m.slug)} rotulo="Usar" descricao={`Usar ${m.dados.nome}`} destaque />
          </li>
        ))}
      </ul>
    </>
  );
}

export async function FichaDoProjeto({ area, params }: { area: AreaProjeto; params: Promise<{ id: string }> }) {
  const a = AREAS_PROJETO[area], s = await exigirPermissao(a.recurso), { id } = await params;
  const db = await obterBanco(), dia = hoje();
  const p = z.uuid().safeParse(id).success ? await obterProjeto(db, a.nome, id) : null;
  if (!p) notFound();
  const planos = area === "geral" ? await listarPlanos(db, { projetoId: p.id }) : null;
  const editar = pode(s.perfil, a.recurso, "editar"), base = `/baixar/${area === "geral" ? "projeto" : "projeto-paliativos"}/${p.id}`;
  return (
    <>
      <Link href={a.lista} className="text-verde-escuro underline">Voltar para projetos</Link>
      <h1 className="mt-3 text-xl font-semibold text-azul">{p.nome}</h1>
      <p className="mb-4 text-sm text-suave">Criado por {p.autorNome}. Última alteração em {formatarInstante(p.atualizadoEm)}, por {p.alteradoPor}.</p>
      {planos && (planos.length > 0 || editar) && (
        <section className="cartao mb-5 flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="font-semibold text-azul">Planos de ação deste projeto</h2>
            {planos.length === 0 ? <p className="text-sm text-suave">Nenhum plano ligado a este projeto.</p>
              : <ul className="mt-2 space-y-1">{planos.map((x) => <li key={x.id}><Link href={`/projetos/planos/${x.id}`} className="text-verde-escuro underline">{x.nome}</Link> <span className="text-sm text-suave">{x.situacao}</span></li>)}</ul>}
          </div>
          {editar && <Criar acao={acaoCriarPlano.bind(null, "branco", p.id)} rotulo="Novo plano 5W2H" />}
        </section>
      )}
      {editar ? <EditorProjeto key={p.id} area={area} id={p.id} versao={p.versao} inicial={dadosDoProjeto(p)} hoje={dia} baixar={base} /> : (
        <>
          <section className="cartao space-y-4 p-5">
            <p className="flex flex-wrap items-center gap-3"><Situacao nome={p.situacao} />{p.responsavel.trim() || "Responsáveis não definidos"}</p>
            {(p.inicio || p.fim) && <p>{[p.inicio && `Início em ${formatarData(p.inicio)}`, p.fim && `término em ${formatarData(p.fim)}`].filter(Boolean).join(", ")}</p>}
            {TEXTOS_DO_PROJETO.map((c) => <div key={c.nome}><h2 className="font-semibold text-azul">{c.rotulo}</h2><p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{p[c.nome].trim() || "Não preenchido"}</p></div>)}
          </section>
          <section className="cartao my-5 space-y-4 p-5">
            <h2 className="font-semibold text-azul">Etapas e cronograma</h2>
            <Progresso etapas={p.etapas} />
            <Cronograma itens={p.etapas} hoje={dia} andando={p.situacao === "Em andamento"} />
            <ol className="list-decimal space-y-3 pl-6">{p.etapas.map((e, i) => <li key={i}>{e.nome}<span className="block text-sm text-suave">{[e.situacao, e.responsavel.trim(), e.fim && `prazo ${formatarData(e.fim)}`].filter(Boolean).join(", ")}</span></li>)}</ol>
          </section>
          <div className="flex gap-3"><Baixar base={base} formatos={["pdf", "docx"]} /></div>
        </>
      )}
      {pode(s.perfil, a.recurso, "excluir") && <Excluir acao={acaoExcluirProjeto.bind(null, area, p.id)} rotulo="Excluir projeto"
        pergunta={`Excluir este projeto com todas as etapas?${planos?.length ? " Os planos de ação continuam, sem o vínculo." : ""} Não é possível desfazer.`} />}
    </>
  );
}
