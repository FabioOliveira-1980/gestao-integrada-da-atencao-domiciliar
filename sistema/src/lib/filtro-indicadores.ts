import { mesesAte, mesValido, PERIODOS, ultimoMesFechado } from "./indicadores";

type Busca = Record<string, string | string[] | undefined>;

/** Lê período, mês final e unidade do endereço, trocando qualquer valor inválido pelo padrão. */
export function lerFiltro(busca: Busca, unidades: { id: string }[], hoje: string) {
  const um = (k: string) => { const v = busca[k]; return Array.isArray(v) ? v[0] : v; };
  const ultimo = ultimoMesFechado(hoje);
  const pedido = um("ate");
  const ate = mesValido(pedido) && pedido < ultimo ? pedido : ultimo;
  const periodo = PERIODOS.includes(Number(um("periodo"))) ? Number(um("periodo")) : 12;
  const unidadeId = unidades.find((u) => u.id === um("unidade"))?.id;
  const p = new URLSearchParams();
  if (periodo !== 12) p.set("periodo", String(periodo));
  if (ate !== ultimo) p.set("ate", ate);
  if (unidadeId) p.set("unidade", unidadeId);
  return { ate, periodo, unidadeId, ultimo, meses: mesesAte(ate, periodo), texto: p.size ? `?${p}` : "" };
}
