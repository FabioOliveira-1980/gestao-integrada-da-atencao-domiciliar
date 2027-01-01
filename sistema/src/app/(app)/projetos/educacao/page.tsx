import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Baixar } from "@/componentes/baixar";
import { lerBusca } from "@/componentes/filtro-nome";
import { Situacao } from "@/componentes/situacao";
import { obterBanco } from "@/db";
import { formatarData, formatarHoras, hoje } from "@/lib/datas";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { educacaoNoAno, participacaoPorProfissional } from "@/servicos/educacao";

export const metadata: Metadata = { title: "Educação permanente" };

export default async function PaginaEducacao({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirPermissao("projetos");
  const s = await exigirPermissao("equipe"), b = await lerBusca(searchParams), dia = hoje();
  const ano = /^20\d\d$/.test(b.ano ?? "") ? b.ano! : dia.slice(0, 4);
  const db = await obterBanco();
  const vePessoas = pode(s.perfil, "gestaoPessoas");
  const [{ linhas, resumo: r }, pessoas] = await Promise.all([educacaoNoAno(db, ano), vePessoas ? participacaoPorProfissional(db, ano) : []]);
  const numeros = [
    { valor: r.realizadas.toLocaleString("pt-BR"), nome: "Capacitações realizadas" }, { valor: formatarHoras(r.horas), nome: "Carga horária oferecida" },
    { valor: r.participacoes.toLocaleString("pt-BR"), nome: "Presenças registradas" },
    { valor: r.satisfacao === null ? "Sem dado" : `${r.satisfacao}%`, nome: r.respostas ? `Ótimo ou Bom, em ${r.respostas} ${r.respostas === 1 ? "resposta" : "respostas"}` : "Ótimo ou Bom nas avaliações" },
  ];
  const celula = "p-4 align-top";
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-azul">Educação permanente em {ano}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`?ano=${+ano - 1}`} className="botao-claro">{+ano - 1}</Link><Link href={`?ano=${+ano + 1}`} className="botao-claro">{+ano + 1}</Link>
          {pode(s.perfil, "equipe", "editar") && <Link href="/equipe/capacitacoes/novo" className="botao"><Plus className="size-5" aria-hidden />Nova capacitação</Link>}
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">{numeros.map((n) => <li key={n.nome} className="cartao p-4"><p className="text-2xl font-semibold text-azul">{n.valor}</p><p className="text-sm text-suave">{n.nome}</p></li>)}</ul>
      {r.semPresenca > 0 && <p className="mt-3 text-sm text-amber-900">{r.semPresenca === 1 ? "1 capacitação realizada ainda está sem presença e não entra" : `${r.semPresenca} capacitações realizadas ainda estão sem presença e não entram`} nas contagens de presença.</p>}
      <h2 className="mb-3 mt-8 font-semibold text-azul">Capacitações</h2>
      {linhas.length === 0 ? <p className="cartao p-8 text-center text-suave">Nenhuma capacitação em {ano}.</p> : (
        <div className="cartao overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-linha text-sm text-suave"><tr>{["Tema", "Data", "Situação", "Presença", "Ótimo ou Bom"].map((t) => <th key={t} className="whitespace-nowrap p-4 font-medium">{t}</th>)}</tr></thead>
            <tbody>
              {linhas.map((c) => (
                <tr key={c.id} className="border-b border-linha last:border-0">
                  <td className={`${celula} min-w-52`}><Link href={`/projetos/educacao/${c.id}`} className="font-medium text-verde-escuro underline">{c.titulo}</Link></td>
                  <td className={`${celula} whitespace-nowrap tabular-nums`}>{formatarData(c.data)}</td>
                  <td className={celula}><Situacao nome={c.situacao} /></td>
                  <td className={celula}>{c.presencaRegistrada ? `${c.compareceram} ${c.compareceram === 1 ? "presente" : "presentes"}` : `${c.inscritos} ${c.inscritos === 1 ? "inscrito" : "inscritos"}`}</td>
                  <td className={celula}>{c.satisfacao === null ? <span className="text-suave">Sem avaliação</span> : `${c.satisfacao}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {vePessoas && pessoas.length > 0 && (
        <section className="mt-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-semibold text-azul">Participação por profissional</h2><p className="text-sm text-suave">Visível só para a gestão. Conta apenas a presença registrada.</p></div>
            <div className="flex gap-2"><Baixar base={`/baixar/participacao/${ano}`} formatos={["pdf", "xlsx"]} /></div>
          </div>
          <div className="cartao overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-linha text-sm text-suave"><tr>{["Profissional", "Categoria", "Participações", "Faltas", "Horas"].map((t, i) => <th key={t} className={`p-4 font-medium ${i > 1 ? "text-right" : ""}`}>{t}</th>)}</tr></thead>
              <tbody>{pessoas.map((p) => (
                <tr key={p.id} className="border-b border-linha last:border-0">
                  <td className={celula}>{p.nome}{!p.ativo && <span className="text-sm text-suave"> (inativo)</span>}</td><td className={celula}>{p.categoria}</td>
                  <td className={`${celula} text-right tabular-nums`}>{p.participacoes}</td><td className={`${celula} text-right tabular-nums`}>{p.faltas}</td><td className={`${celula} whitespace-nowrap text-right tabular-nums`}>{formatarHoras(p.horas)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
