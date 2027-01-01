import type { Metadata } from "next";
import Link from "next/link";
import { acaoUsarSugestoesPaliativos } from "@/app/acoes-indicadores";
import { CartaoIndicador } from "@/componentes/cartao-indicador";
import { obterBanco } from "@/db";
import { hoje } from "@/lib/datas";
import { mesesAte, montarSerie, SUGESTOES_PALIATIVOS, ultimoMesFechado } from "@/lib/indicadores";
import { pode } from "@/lib/permissoes";
import { AREA_PALIATIVOS } from "@/lib/projetos";
import { exigirPermissao } from "@/lib/sessao";
import { lerBase } from "@/servicos/indicadores";

export const metadata: Metadata = { title: "Monitoramento" };

export default async function PaginaMonitoramento({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await exigirPermissao("paliativos");
  const meses = mesesAte(ultimoMesFechado(hoje()), 12);
  const [base, { aviso }] = await Promise.all([lerBase(await obterBanco(), meses), searchParams]);
  const lista = base.indicadores.filter((i) => i.ativo && i.area === AREA_PALIATIVOS);
  const nomes = new Set(base.indicadores.map((i) => i.nome.toLowerCase()));
  const faltam = SUGESTOES_PALIATIVOS.filter((x) => !nomes.has(x.nome.toLowerCase()));
  const editar = pode(s.perfil, "indicadores", "editar");
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-lg font-semibold text-azul">Monitoramento</h1><p className="text-suave">Totais dos últimos 12 meses fechados, somando todas as unidades.</p></div>
        {editar && lista.length > 0 && <Link href="/indicadores/lancar" className="botao-claro">Lançar totais</Link>}
      </div>
      {aviso === "salvo" && <p role="status" className="mb-4 rounded-lg bg-verde-claro p-3 text-azul">Indicadores criados. Eles já aparecem na tela de lançar totais.</p>}
      {lista.length > 0
        ? <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{lista.map((i) => <CartaoIndicador key={i.id} indicador={i} pontos={montarSerie(i.id, { ...base, meses })} comMeta />)}</ul>
        : <p className="cartao p-6 text-suave">Nenhum indicador de cuidados paliativos cadastrado ainda.</p>}
      {editar && faltam.length > 0 && (
        <section className="cartao mt-6 p-5">
          <h2 className="font-semibold text-azul">Indicadores sugeridos</h2>
          <ul className="my-3 space-y-2">{faltam.map((x) => <li key={x.nome}><span className="font-medium">{x.nome}.</span> <span className="text-suave">{x.descricao}</span></li>)}</ul>
          <p className="mb-3 text-sm text-suave">Ao criar, eles passam a ser pedidos no lançamento mensal. Unidades que já enviaram o último mês voltam a aparecer como pendentes até completar.</p>
          <form action={acaoUsarSugestoesPaliativos}><button className="botao">{faltam.length === 1 ? "Criar este indicador" : `Criar estes ${faltam.length} indicadores`}</button></form>
        </section>
      )}
    </>
  );
}
