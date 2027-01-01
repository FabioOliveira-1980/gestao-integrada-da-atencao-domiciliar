import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { CartaoIndicador } from "@/componentes/cartao-indicador";
import { FiltroIndicadores } from "@/componentes/filtro-indicadores";
import { obterBanco } from "@/db";
import { hoje } from "@/lib/datas";
import { lerFiltro } from "@/lib/filtro-indicadores";
import { montarSerie } from "@/lib/indicadores";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { lerTotais, listarIndicadores, listarUnidades } from "@/servicos/indicadores";

export const metadata: Metadata = { title: "Indicadores" };

export default async function PaginaIndicadores({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await exigirPermissao("indicadores");
  const db = await obterBanco();
  const [unidades, todos] = await Promise.all([listarUnidades(db), listarIndicadores(db)]);
  const indicadores = todos.filter((i) => i.ativo);
  if (!unidades.length || !indicadores.length) {
    return (
      <div className="cartao p-8 text-center text-suave">
        <p>Os gráficos aparecem depois que as unidades e os indicadores forem cadastrados.</p>
        {pode(s.perfil, "indicadores", "editar") && <Link href="/indicadores/configurar" className="botao mt-4">Configurar</Link>}
      </div>
    );
  }
  const f = lerFiltro(await searchParams, unidades, hoje());
  const totais = await lerTotais(db, f.meses[0], f.ate);
  const serie = { unidades, totais, meses: f.meses, unidadeId: f.unidadeId };

  return (
    <>
      <FiltroIndicadores unidades={unidades} f={f} />
      {!totais.length && <p role="status" className="mb-6 rounded-lg bg-verde-claro p-3 text-azul">Nenhum total lançado neste período.</p>}
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {indicadores.map((i) => <CartaoIndicador key={i.id} indicador={i} pontos={montarSerie(i.id, serie)} comMeta={!f.unidadeId} busca={f.texto} />)}
      </ul>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <a download className="botao-claro" href={`/baixar/indicadores/totais/pdf${f.texto}`}><Download className="size-5" aria-hidden />Tabela em PDF</a>
        <a download className="botao-claro" href={`/baixar/indicadores/totais/xlsx${f.texto}`}><Download className="size-5" aria-hidden />Dados em Excel</a>
      </div>
    </>
  );
}
