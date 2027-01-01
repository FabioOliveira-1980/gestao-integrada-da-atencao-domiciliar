import { mesesAte, nomeDoMes, PERIODOS, type Unidade } from "@/lib/indicadores";

export function FiltroIndicadores({ unidades, f }: { unidades: Unidade[]; f: { ate: string; periodo: number; unidadeId?: string; ultimo: string } }) {
  const finais = mesesAte(f.ultimo, 36).reverse();
  if (!finais.includes(f.ate)) finais.push(f.ate);
  return (
    <form className="mb-6 flex flex-wrap items-end gap-3">
      {unidades.length > 1 && (
        <label className="text-sm font-medium">Unidade
          <select key={f.unidadeId} name="unidade" defaultValue={f.unidadeId ?? ""} className="campo font-normal"><option value="">Todas</option>{unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}{u.ativo ? "" : " (inativa)"}</option>)}</select>
        </label>
      )}
      <label className="text-sm font-medium">Período
        <select key={f.periodo} name="periodo" defaultValue={f.periodo} className="campo font-normal">{PERIODOS.map((n) => <option key={n} value={n}>{n} meses</option>)}</select>
      </label>
      <label className="text-sm font-medium">Até
        <select key={f.ate} name="ate" defaultValue={f.ate} className="campo font-normal">{finais.map((m) => <option key={m} value={m}>{nomeDoMes(m)}</option>)}</select>
      </label>
      <button className="botao-claro">Filtrar</button>
    </form>
  );
}
