import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { SemanaEscalas } from "@/componentes/semana-escalas";
import { obterBanco } from "@/db";
import { EQUIPE } from "@/lib/cadastros";
import { dataValida } from "@/lib/datas";
import { exibir } from "@/lib/exibicao";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { listar, POR_PAGINA } from "@/servicos/cadastros";

const acharCadastro = (aba: string) => EQUIPE.find((c) => c.slug === aba);

type Busca = Record<string, string | string[] | undefined>;
type Props = { params: Promise<{ aba: string }>; searchParams: Promise<Busca> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: acharCadastro((await params).aba)?.nome };
}

const AVISOS: Record<string, string> = { salvo: "Registro salvo.", excluido: "Registro excluído." };

export default async function PaginaLista({ params, searchParams }: Props) {
  const c = acharCadastro((await params).aba);
  if (!c) notFound();
  const s = await exigirPermissao(c.recurso);
  const bruta = await searchParams;
  const b = Object.fromEntries(Object.entries(bruta).map(([k, v]) => [k, (Array.isArray(v) ? v[0] : v)?.slice(0, 100)]));
  const db = await obterBanco();

  const topo = (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-azul">{c.nome}</h1>
        {pode(s.perfil, c.recurso, "editar") && <Link href={`/equipe/${c.slug}/novo`} className="botao"><Plus className="size-5" aria-hidden />{c.novo}</Link>}
      </div>
      {b.aviso && AVISOS[b.aviso] && <p role="status" className="mb-4 rounded-lg bg-verde-claro p-3 text-azul">{AVISOS[b.aviso]}</p>}
    </>
  );
  if (c.slug === "escalas") return <>{topo}<SemanaEscalas db={db} semana={b.semana} profissional={b.profissional} vazio={c.vazio} /></>;

  const temData = c.campos.some((f) => f.nome === "data");
  const filtro = c.campos.find((f) => f.nome === c.filtro);
  const f = {
    q: b.q?.trim() || undefined, filtro: b.filtro || undefined,
    de: dataValida(b.de) ? b.de : undefined, ate: dataValida(b.ate) ? b.ate : undefined,
  };
  const pagina = Math.min(Math.max(1, Math.trunc(Number(b.pagina)) || 1), 10_000);
  const { linhas, total } = await listar(db, c, { ...f, pagina });
  const filtrando = Object.values(f).some(Boolean);
  const campos = c.colunas.map((n) => c.campos.find((x) => x.nome === n)!);
  const link = (p: number) => `?${new URLSearchParams([...Object.entries(f).filter((e): e is [string, string] => !!e[1]), ["pagina", String(p)]])}`;

  return (
    <>
      {topo}
      <form className="mb-4 flex flex-wrap items-end gap-3" role="search">
        <label className="min-w-52 flex-1 text-sm font-medium">Procurar<input type="search" name="q" defaultValue={f.q} className="campo font-normal" /></label>
        {filtro?.tipo === "selecao" && (
          <label className="text-sm font-medium">{filtro.rotulo}
            <select name="filtro" defaultValue={f.filtro ?? ""} className="campo font-normal">
              <option value="">Todas</option>
              {filtro.opcoes.map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
        )}
        {temData && <>
          <label className="text-sm font-medium">De<input type="date" name="de" defaultValue={f.de} className="campo font-normal" /></label>
          <label className="text-sm font-medium">Até<input type="date" name="ate" defaultValue={f.ate} className="campo font-normal" /></label>
        </>}
        <button className="botao-claro">Filtrar</button>
        {filtrando && <Link href={`/equipe/${c.slug}`} className="flex h-11 items-center text-verde-escuro underline">Limpar</Link>}
      </form>
      {linhas.length === 0 ? (
        <p className="cartao p-8 text-center text-suave">{filtrando ? "Nada encontrado com esses filtros." : c.vazio}</p>
      ) : (
        <div className="cartao overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-linha text-sm text-suave">
              <tr>{campos.map((x) => <th key={x.nome} className="whitespace-nowrap p-4 font-medium">{x.tipo === "marcado" ? "Situação" : x.rotulo}</th>)}</tr>
            </thead>
            <tbody>
              {linhas.map((r) => (
                <tr key={r.id} className="border-b border-linha last:border-0">
                  {campos.map((x) => (
                    <td key={x.nome} className={`p-4 ${x.tipo === "data" || x.tipo === "numero" ? "whitespace-nowrap tabular-nums" : ""}`}>
                      {x.nome === c.principal
                        ? <Link href={`/equipe/${c.slug}/${r.id}`} className="font-medium text-verde-escuro underline">{exibir(x, r)}</Link>
                        : exibir(x, r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav className="mt-4 flex items-center gap-3" aria-label="Páginas">
        {pagina > 1 && <Link className="botao-claro" href={link(pagina - 1)}>Anterior</Link>}
        {pagina * POR_PAGINA < total && <Link className="botao-claro" href={link(pagina + 1)}>Próxima</Link>}
        {total > 0 && <span className="text-sm text-suave">{total.toLocaleString("pt-BR")} {total === 1 ? "registro" : "registros"}</span>}
      </nav>
    </>
  );
}
