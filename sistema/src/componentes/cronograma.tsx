import { dataValida, diasEntre, formatarData } from "@/lib/datas";
import { atrasada } from "@/lib/projetos";

type Item = { nome: string; inicio: string | null; fim: string | null; situacao: string };

/** Linha do tempo das etapas que têm prazo. Os mesmos dados estão em texto na lista, por isso o desenho é só visual. */
export function Cronograma({ itens, hoje, andando }: { itens: Item[]; hoje: string; andando: boolean }) {
  const com = itens.filter((i) => dataValida(i.fim ?? "") && (!i.inicio || (dataValida(i.inicio) && i.inicio <= i.fim!))).map((i) => ({ ...i, de: i.inicio ?? i.fim!, ate: i.fim! }));
  if (com.length < 2) return null;
  const de = com.map((i) => i.de).sort()[0], ate = com.map((i) => i.ate).sort().at(-1)!;
  const dias = diasEntre(de, ate) + 1, pos = (d: string) => (diasEntre(de, d) / dias) * 100;
  return (
    <div className="rounded-lg border border-linha p-3" aria-hidden>
      <div className="mb-2 flex justify-between text-sm text-suave sm:ml-52"><span>{formatarData(de)}</span><span>{formatarData(ate)}</span></div>
      <ul className="space-y-2">
        {com.map((i, k) => (
          <li key={k} className="sm:flex sm:items-center sm:gap-3">
            <span className="block truncate text-sm sm:w-49 sm:shrink-0" title={i.nome}>{i.nome || "Sem nome"}</span>
            <span className="relative block h-4 flex-1 rounded bg-fundo">
              <span className={`absolute inset-y-0 min-w-1.5 rounded ${i.situacao === "Concluída" ? "bg-azul" : andando && atrasada({ situacao: i.situacao, fim: i.ate }, hoje) ? "bg-red-700" : i.situacao === "Em andamento" ? "bg-verde" : "bg-slate-400"}`}
                style={{ left: `${pos(i.de)}%`, width: `${((diasEntre(i.de, i.ate) + 1) / dias) * 100}%` }} />
              {hoje >= de && hoje <= ate && <span className="absolute -inset-y-1 w-0.5 bg-dourado" style={{ left: `${pos(hoje)}%` }} />}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-suave">
        {[["bg-slate-400", "A fazer"], ["bg-verde", "Em andamento"], ["bg-azul", "Concluída"], ...(andando ? [["bg-red-700", "Atrasada"]] : []), ["bg-dourado", "Hoje"]].map(([cor, n]) =>
          <span key={n} className="flex items-center gap-1.5"><span className={`size-3 rounded-sm ${cor}`} />{n}</span>)}
      </p>
    </div>
  );
}
