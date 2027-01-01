import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Baixar } from "@/componentes/baixar";
import { FormAvaliacao, FormPresenca } from "@/componentes/form-capacitacao";
import { Situacao } from "@/componentes/situacao";
import { obterBanco } from "@/db";
import { formatarData, formatarHoras, hoje } from "@/lib/datas";
import { NOTAS, respostas, satisfacao } from "@/lib/educacao";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { opcoesDeProfissionais } from "@/servicos/cadastros";
import { obterCapacitacao } from "@/servicos/educacao";

export const metadata: Metadata = { title: "Capacitação" };

export default async function PaginaCapacitacao({ params }: { params: Promise<{ id: string }> }) {
  await exigirPermissao("projetos");
  const s = await exigirPermissao("equipe"), { id } = await params, db = await obterBanco();
  const c = z.uuid().safeParse(id).success ? await obterCapacitacao(db, id) : null;
  if (!c) notFound();
  const editar = pode(s.perfil, "equipe", "editar"), a = c.avaliacao;
  const inscritos = c.participantes.map((p) => p.id), presentes = c.participantes.filter((p) => p.presente), faltas = c.participantes.filter((p) => p.presente === false);
  const abrePresenca = editar && c.situacao !== "Cancelada" && c.data <= hoje();
  const pessoas = abrePresenca ? (await opcoesDeProfissionais(db, inscritos)).sort((x, y) => Number(inscritos.includes(y.id)) - Number(inscritos.includes(x.id))) : [];
  const nomes = (l: { nome: string }[]) => l.map((p) => p.nome).join(", ");
  return (
    <>
      <Link href="/projetos/educacao" className="text-verde-escuro underline">Voltar para educação permanente</Link>
      <h1 className="mt-3 text-xl font-semibold text-azul">{c.titulo}</h1>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-suave"><Situacao nome={c.situacao} />{[formatarData(c.data), formatarHoras(c.cargaHoraria), c.instrutor].filter(Boolean).join(", ")}
        {editar && <Link href={`/equipe/capacitacoes/${c.id}`} className="text-verde-escuro underline">Alterar dados e inscritos</Link>}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Baixar base={`/baixar/presenca/${c.id}`} formatos={["pdf"]} rotulo="Lista de presença" />
        <Baixar base="/baixar/modelo/avaliacao-capacitacao" formatos={["pdf"]} rotulo="Ficha de avaliação" />
        <Baixar base={`/baixar/capacitacao/${c.id}`} formatos={["pdf", "docx"]} rotulo="Relatório" />
      </div>
      {c.conteudo && <section className="cartao mt-5 p-5"><h2 className="font-semibold text-azul">Conteúdo</h2><p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{c.conteudo}</p></section>}
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <section className="cartao p-5">
          <h2 className="font-semibold text-azul">Presença</h2>
          <p className="mb-3 mt-1 text-suave">{c.presencaRegistrada ? `${c.compareceram} ${c.compareceram === 1 ? "pessoa compareceu" : "pessoas compareceram"}${c.externos ? `, ${c.externos} de fora do cadastro` : ""}.` : `${inscritos.length} ${inscritos.length === 1 ? "inscrito" : "inscritos"}. Presença ainda não registrada.`}</p>
          {abrePresenca ? <FormPresenca id={c.id} pessoas={pessoas} inscritos={inscritos} presentes={presentes.map((p) => p.id)} externos={c.externos} /> : (
            <>
              {c.presencaRegistrada
                ? <dl className="space-y-3">{presentes.length > 0 && <div><dt className="text-sm text-suave">Compareceram</dt><dd>{nomes(presentes)}</dd></div>}{faltas.length > 0 && <div><dt className="text-sm text-suave">Não compareceram</dt><dd>{nomes(faltas)}</dd></div>}</dl>
                : inscritos.length > 0 && <p>{nomes(c.participantes)}</p>}
              {editar && c.situacao !== "Cancelada" && <p className="mt-3 text-sm text-suave">A presença poderá ser registrada a partir de {formatarData(c.data)}.</p>}
            </>
          )}
        </section>
        <section className="cartao p-5">
          <h2 className="font-semibold text-azul">Avaliação</h2>
          <p className="mb-3 mt-1 text-suave">{a ? `${satisfacao(a)}% de Ótimo ou Bom, em ${respostas(a)} ${respostas(a) === 1 ? "resposta" : "respostas"}.` : c.presencaRegistrada ? "Distribua a ficha em branco e lance aqui a soma das respostas." : "Disponível depois de registrar a presença."}</p>
          {editar && c.presencaRegistrada && c.situacao === "Realizada" ? <FormAvaliacao id={c.id} atual={a && { otimo: a.otimo, bom: a.bom, regular: a.regular, ruim: a.ruim, funcionou: a.funcionou, melhorar: a.melhorar, aplicacao: a.aplicacao }} /> : a && (
            <dl className="space-y-3">
              <div><dt className="text-sm text-suave">Respostas</dt><dd>{NOTAS.map((n) => `${n.rotulo}: ${a[n.nome]}`).join(", ")}</dd></div>
              {([["O que funcionou bem", a.funcionou], ["O que pode melhorar", a.melhorar], ["Aplicação no trabalho", a.aplicacao]] as const).map(([n, t]) => t && <div key={n}><dt className="text-sm text-suave">{n}</dt><dd className="whitespace-pre-wrap [overflow-wrap:anywhere]">{t}</dd></div>)}
            </dl>
          )}
        </section>
      </div>
    </>
  );
}
