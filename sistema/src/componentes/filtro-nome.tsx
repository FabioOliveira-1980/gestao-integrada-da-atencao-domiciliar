import Link from "next/link";

/** Lê os filtros do endereço, sempre como texto curto. */
export const lerBusca = async (p: Promise<Record<string, string | string[] | undefined>>): Promise<Record<string, string | undefined>> =>
  Object.fromEntries(Object.entries(await p).map(([k, v]) => [k, (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 100) || undefined]));

/** Busca com uma lista de opções ao lado. */
export function FiltroNome({ rotulo, q, campo, opcoes, valor, limpar }: {
  rotulo: string; q?: string; campo: { nome: string; rotulo: string; todos?: string }; opcoes: { valor: string; nome: string }[]; valor?: string; limpar: string;
}) {
  return (
    <form className="mb-4 flex flex-wrap items-end gap-3" role="search">
      <label className="min-w-52 flex-1 text-sm font-medium">{rotulo}<input type="search" name="q" defaultValue={q} className="campo font-normal" /></label>
      <label className="text-sm font-medium">{campo.rotulo}
        <select key={valor} name={campo.nome} defaultValue={valor ?? ""} className="campo max-w-72 font-normal"><option value="">{campo.todos ?? "Todas"}</option>{opcoes.map((x) => <option key={x.valor} value={x.valor}>{x.nome}</option>)}</select>
      </label>
      <button className="botao-claro">Filtrar</button>
      {(q || valor) && <Link href={limpar} className="flex h-11 items-center text-verde-escuro underline">Limpar</Link>}
    </form>
  );
}
