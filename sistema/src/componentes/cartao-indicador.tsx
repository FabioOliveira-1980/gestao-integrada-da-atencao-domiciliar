import Link from "next/link";
import { Check, TriangleAlert } from "lucide-react";
import { Grafico } from "@/componentes/grafico";
import { cumpriuMeta, formatarTotal, maiuscula, nomeDoMes, textoVariacao, TIPOS_DE_TOTAL, variacao, type Indicador, type Ponto } from "@/lib/indicadores";

/** Número do último mês do período, com comparação e meta. A meta só vale para o total de todas as unidades. */
export function ResumoIndicador({ indicador: i, pontos, comMeta }: { indicador: Indicador; pontos: Ponto[]; comMeta: boolean }) {
  const p = pontos[pontos.length - 1];
  const anterior = pontos[pontos.length - 2];
  const v = variacao(p, anterior);
  const meta = comMeta ? cumpriuMeta(i, p) : null;
  return (
    <div className="min-h-20">
      <p className="text-sm text-suave">{maiuscula(nomeDoMes(p.mes))}</p>
      <p className={p.valor === null ? "text-lg text-suave" : "text-3xl font-semibold text-azul"}>{p.valor === null ? "Sem total lançado" : formatarTotal(p.valor)}</p>
      <p className="text-sm text-suave">
        {p.valor !== null && p.faltam > 0 ? `Incompleto: ${p.faltam === 1 ? "falta 1 unidade" : `faltam ${p.faltam} unidades`}` : v !== null ? textoVariacao(v, anterior.mes) : ""}
      </p>
      {meta !== null && (
        <p className={`mt-1 inline-flex items-center gap-1.5 text-sm font-medium ${meta ? "text-verde-escuro" : "text-amber-900"}`}>
          {meta ? <Check className="size-4" aria-hidden /> : <TriangleAlert className="size-4" aria-hidden />}{meta ? "Dentro da meta" : "Fora da meta"}
        </p>
      )}
    </div>
  );
}

export function CartaoIndicador({ indicador: i, pontos, comMeta, busca = "" }: { indicador: Indicador; pontos: Ponto[]; comMeta: boolean; busca?: string }) {
  return (
    <li className="cartao flex flex-col p-5">
      <h3 className="mb-2 font-semibold"><Link href={`/indicadores/${i.id}${busca}`} className="text-azul underline decoration-linha underline-offset-4 hover:decoration-verde">{i.nome}</Link></h3>
      <ResumoIndicador indicador={i} pontos={pontos} comMeta={comMeta} />
      <div className="mt-6"><Grafico nome={i.nome} pontos={pontos} linha={i.tipo === TIPOS_DE_TOTAL[1]} meta={comMeta ? i.meta : null} /></div>
    </li>
  );
}
