import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ResumoIndicador } from "@/componentes/cartao-indicador";
import { FiltroIndicadores } from "@/componentes/filtro-indicadores";
import { Grafico } from "@/componentes/grafico";
import { obterBanco } from "@/db";
import { hoje } from "@/lib/datas";
import { lerFiltro } from "@/lib/filtro-indicadores";
import { cobrada, formatarTotal, maiuscula, mesNumerico, montarSerie, nomeDoMes, TIPOS_DE_TOTAL } from "@/lib/indicadores";
import { exigirPermissao } from "@/lib/sessao";
import { lerTotais, listarIndicadores, listarUnidades } from "@/servicos/indicadores";

export const metadata: Metadata = { title: "Indicador" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function PaginaIndicador({ params, searchParams }: Props) {
  await exigirPermissao("indicadores");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await obterBanco();
  const [unidades, indicadores] = await Promise.all([listarUnidades(db), listarIndicadores(db)]);
  const i = indicadores.find((x) => x.id === id);
  if (!i) notFound();
  const f = lerFiltro(await searchParams, unidades, hoje());
  const totais = (await lerTotais(db, f.meses[0], f.ate)).filter((t) => t.indicadorId === id);
  const pontos = montarSerie(id, { unidades, totais, meses: f.meses, unidadeId: f.unidadeId });
  const posicao = i.tipo === TIPOS_DE_TOTAL[1];
  const completos = pontos.filter((p) => p.valor !== null && !p.faltam);
  const soma = completos.reduce((s, p) => s + p.valor!, 0);
  const colunas = unidades.filter((u) => (!f.unidadeId || u.id === f.unidadeId) && (totais.some((t) => t.unidadeId === u.id) || cobrada(u, f.ate)));
  const doMes = totais.filter((t) => t.mes === f.ate).sort((a, b) => b.valor - a.valor);
  const maior = Math.max(1, ...doMes.map((t) => t.valor));
  const nomeDe = (u: string) => unidades.find((x) => x.id === u)?.nome ?? "";
  const unidade = f.unidadeId && nomeDe(f.unidadeId);

  return (
    <>
      <Link href={`/indicadores${f.texto}`} className="text-verde-escuro underline">Voltar para os gráficos</Link>
      <h1 className="mt-3 text-xl font-semibold text-azul">{i.nome}{unidade ? `, ${unidade}` : ""}</h1>
      <p className="mb-5 mt-1 max-w-3xl text-suave">{i.descricao} {i.tipo}.</p>
      <FiltroIndicadores unidades={unidades} f={f} />
      <section className="cartao p-5">
        <div className="mb-8 flex flex-wrap gap-x-12 gap-y-4">
          <ResumoIndicador indicador={i} pontos={pontos} comMeta={!f.unidadeId} />
          {completos.length > 1 && (
            <div>
              <p className="text-sm text-suave">Média mensal</p>
              <p className="text-3xl font-semibold text-azul">{formatarTotal(Math.round((soma / completos.length) * 10) / 10)}</p>
              <p className="text-sm text-suave">{completos.length} meses completos{posicao ? "" : `, somando ${formatarTotal(soma)}`}</p>
            </div>
          )}
        </div>
        <Grafico nome={i.nome} pontos={pontos} linha={posicao} meta={f.unidadeId ? null : i.meta} alto />
      </section>
      {!f.unidadeId && doMes.length > 1 && (
        <section className="cartao mt-6 p-5">
          <h2 className="mb-4 font-semibold text-azul">Por unidade em {nomeDoMes(f.ate)}</h2>
          <ul className="space-y-3">
            {doMes.map((t) => (
              <li key={t.unidadeId} className="grid items-center gap-x-4 sm:grid-cols-[minmax(8rem,14rem)_1fr]">
                <span className="[overflow-wrap:anywhere]">{nomeDe(t.unidadeId)}</span>
                <span className="flex items-center gap-2">
                  <span className="h-4 rounded-r bg-verde" style={{ width: `${(t.valor / maior) * 85}%` }} /><span className="tabular-nums">{formatarTotal(t.valor)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mt-6">
        <h2 className="mb-3 font-semibold text-azul">Tabela do período</h2>
        <div className="cartao overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-linha text-sm text-suave">
              <tr>
                <th className="p-3 font-medium">Mês</th>
                {colunas.map((u) => <th key={u.id} className="p-3 text-right font-medium">{u.nome}</th>)}
                {!f.unidadeId && <th className="p-3 text-right font-medium">Total</th>}
              </tr>
            </thead>
            <tbody>
              {[...pontos].reverse().map((p) => (
                <tr key={p.mes} className="border-b border-linha tabular-nums last:border-0">
                  <th scope="row" className="whitespace-nowrap p-3 font-normal">{mesNumerico(p.mes)}</th>
                  {colunas.map((u) => {
                    const t = totais.find((x) => x.mes === p.mes && x.unidadeId === u.id);
                    return <td key={u.id} className="p-3 text-right" title={t ? `${maiuscula(t.fonte)}. Lançado por ${t.autorNome}.` : undefined}>{t ? formatarTotal(t.valor) : <span className="text-sm text-suave">sem dado</span>}</td>;
                  })}
                  {!f.unidadeId && <td className="p-3 text-right font-medium">{p.valor === null ? "" : formatarTotal(p.valor)}{p.valor !== null && p.faltam > 0 && <span className="block text-sm font-normal text-suave">incompleto</span>}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
