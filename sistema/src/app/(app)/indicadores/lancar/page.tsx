import type { Metadata } from "next";
import Link from "next/link";
import { Check, CircleDashed } from "lucide-react";
import { obterBanco } from "@/db";
import { hoje } from "@/lib/datas";
import { cobrada, DIA_LIMITE, mesesAte, mesNumerico, mesValido, nomeDoMes, somarMeses, ultimoMesFechado } from "@/lib/indicadores";
import { exigirPermissao } from "@/lib/sessao";
import { lerBase } from "@/servicos/indicadores";

export const metadata: Metadata = { title: "Lançar totais" };
const AVISOS: Record<string, string> = { salvo: "Totais salvos.", excluido: "Totais excluídos." };

export default async function PaginaLancar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirPermissao("indicadores", "editar");
  const { aviso, ate: pedido } = await searchParams;
  const ultimo = ultimoMesFechado(hoje());
  // Mês recente abre na página mais nova; só um mês antigo muda a janela.
  const ate = typeof pedido === "string" && mesValido(pedido) && pedido < somarMeses(ultimo, -5) ? pedido : ultimo;
  const meses = mesesAte(ate, 6).reverse();
  const { unidades, indicadores, totais } = await lerBase(await obterBanco(), mesesAte(ate, 6));
  const ativos = indicadores.filter((i) => i.ativo);
  if (!unidades.length || !ativos.length) {
    return <div className="cartao p-8 text-center text-suave"><p>Antes de lançar, cadastre as unidades e os indicadores.</p><Link href="/indicadores/configurar" className="botao mt-4">Configurar</Link></div>;
  }
  const mostradas = unidades.filter((u) => u.ativo || totais.some((t) => t.unidadeId === u.id));

  return (
    <>
      <h1 className="text-xl font-semibold text-azul">Lançar totais</h1>
      <p className="mb-5 mt-1 max-w-3xl text-suave">
        Escolha a unidade e o mês. Só meses encerrados podem ser lançados, e o prazo é o dia {DIA_LIMITE} do mês seguinte.
      </p>
      {typeof aviso === "string" && AVISOS[aviso] && <p role="status" className="mb-4 rounded-lg bg-verde-claro p-3 text-azul">{AVISOS[aviso]}</p>}
      <div className="cartao overflow-x-auto">
        <table className="w-full text-left">
          <thead className="border-b border-linha text-sm text-suave"><tr><th className="p-3 font-medium">Unidade</th>{meses.map((m) => <th key={m} className="p-3 font-medium">{mesNumerico(m)}</th>)}</tr></thead>
          <tbody>
            {mostradas.map((u) => (
              <tr key={u.id} className="border-b border-linha last:border-0">
                <th scope="row" className="min-w-40 p-3 font-medium">{u.nome}</th>
                {meses.map((m) => {
                  const feitos = ativos.filter((i) => totais.some((t) => t.unidadeId === u.id && t.mes === m && t.indicadorId === i.id)).length;
                  const pronto = feitos === ativos.length;
                  const texto = pronto ? "Completo" : feitos ? `${feitos} de ${ativos.length}` : "Lançar";
                  return (
                    <td key={m} className="p-2">
                      <Link href={`/indicadores/lancar/${u.id}/${m}`} aria-label={`${u.nome}, ${nomeDoMes(m)}: ${texto}`}
                        className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm ${pronto ? "text-verde-escuro hover:bg-verde-claro" : cobrada(u, m) ? "bg-amber-50 font-medium text-amber-900 hover:bg-amber-100" : "text-suave underline hover:bg-verde-claro"}`}>
                        {pronto ? <Check className="size-4" aria-hidden /> : cobrada(u, m) && <CircleDashed className="size-4" aria-hidden />}{texto}
                      </Link>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav className="mt-4 flex flex-wrap gap-3" aria-label="Meses">
        <Link className="botao-claro" href={`?ate=${somarMeses(ate, -6)}`}>Meses anteriores</Link>
        {ate < ultimo && <Link className="botao-claro" href={`?ate=${somarMeses(ate, 6)}`}>Meses seguintes</Link>}
      </nav>
    </>
  );
}
