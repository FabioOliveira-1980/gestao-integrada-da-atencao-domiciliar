import type { Banco } from "@/db";
import { lerFiltro } from "@/lib/filtro-indicadores";
import { formatarTotal, mesesAte, mesNumerico, montarSerie, nomeDoMes } from "@/lib/indicadores";
import type { Arquivo } from "./exportar";
import { lerTotais, listarIndicadores, listarUnidades } from "./indicadores";

/** Excel: uma linha por total, pronta para filtrar. PDF: meses em colunas, no máximo doze, para caber na folha. */
export async function arquivoDeTotais(db: Banco, busca: URLSearchParams, hoje: string, formato: string, agora: string): Promise<Arquivo> {
  const [unidades, indicadores] = await Promise.all([listarUnidades(db), listarIndicadores(db)]);
  const f = lerFiltro(Object.fromEntries(busca), unidades, hoje);
  const meses = formato === "pdf" ? mesesAte(f.ate, Math.min(12, f.periodo)) : f.meses;
  const totais = (await lerTotais(db, meses[0], f.ate)).filter((t) => !f.unidadeId || t.unidadeId === f.unidadeId);
  const unidade = unidades.find((u) => u.id === f.unidadeId)?.nome ?? "Todas as unidades";
  const titulo = "Totais mensais";
  if (formato !== "pdf") {
    const linhas = meses.flatMap((m) => unidades.flatMap((u) => indicadores.flatMap((i) => {
      const t = totais.find((x) => x.mes === m && x.unidadeId === u.id && x.indicadorId === i.id);
      return t ? [[mesNumerico(m), u.nome, i.nome, i.tipo, formatarTotal(t.valor), t.fonte, t.observacao ?? "", t.autorNome]] : [];
    })));
    return { titulo, subtitulo: "", conteudo: { tipo: "planilha", colunas: ["Mês", "Unidade", "Indicador", "Tipo de total", "Total", "Fonte", "Observação", "Lançado por"], linhas } };
  }
  const comDado = indicadores.filter((i) => i.ativo || totais.some((t) => t.indicadorId === i.id));
  const linhas = comDado.map((i) => [i.nome, ...montarSerie(i.id, { unidades, totais, meses, unidadeId: f.unidadeId })
    .map((p) => p.valor === null ? "" : `${formatarTotal(p.valor)}${p.faltam ? "*" : ""}`)]);
  const incompleto = linhas.some((l) => l.some((c, i) => i > 0 && c.endsWith("*")));
  return {
    titulo, pesos: [3.2, ...meses.map(() => 1)],
    subtitulo: `${unidade}, de ${nomeDoMes(meses[0])} a ${nomeDoMes(f.ate)}. Em branco: sem total lançado.${incompleto ? " *Mês incompleto: faltam unidades." : ""} Gerado em ${agora}.`,
    conteudo: { tipo: "planilha", colunas: ["Indicador", ...meses.map(mesNumerico)], linhas },
  };
}
