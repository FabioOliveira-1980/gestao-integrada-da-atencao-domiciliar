import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { obterBanco } from "@/db";
import { formatarInstante } from "@/lib/datas";
import { CATEGORIAS_DOC } from "@/lib/documentos";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { POR_PAGINA } from "@/servicos/cadastros";
import { listarDocumentos } from "@/servicos/documentos";

export const metadata: Metadata = { title: "Documentos e Planilhas" };

export default async function PaginaDocumentos({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await exigirPermissao("documentos");
  const b = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, (Array.isArray(v) ? v[0] : v)?.slice(0, 100)]));
  const q = b.q?.trim() || undefined, categoria = b.categoria || undefined, so = b.so === "modelos" ? "modelos" : undefined;
  const pagina = Math.min(Math.max(1, Math.trunc(Number(b.pagina)) || 1), 10_000);
  const { linhas, total } = await listarDocumentos(await obterBanco(), { q, categoria, modelo: so ? true : undefined }, pagina);
  const ativos = Object.entries({ q, categoria, so }).filter((e): e is [string, string] => !!e[1]);
  const link = (p: number) => `?${new URLSearchParams([...ativos, ["pagina", String(p)]])}`;
  const editar = pode(s.perfil, "documentos", "editar");
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-azul">Documentos e Planilhas</h1>
        <Link href="/documentos/novo" className="botao">{editar ? <><Plus className="size-5" aria-hidden />Novo documento</> : "Ver modelos"}</Link>
      </div>
      {b.aviso === "excluido" && <p role="status" className="mb-4 rounded-lg bg-verde-claro p-3 text-azul">Documento excluído.</p>}
      <form className="mb-4 flex flex-wrap items-end gap-3" role="search">
        <label className="min-w-52 flex-1 text-sm font-medium">Procurar no título e no texto<input type="search" name="q" defaultValue={q} className="campo font-normal" /></label>
        <label className="text-sm font-medium">Categoria
          <select key={categoria} name="categoria" defaultValue={categoria ?? ""} className="campo font-normal"><option value="">Todas</option>{CATEGORIAS_DOC.map((c) => <option key={c}>{c}</option>)}</select>
        </label>
        <label className="flex h-11 items-center gap-2"><input type="checkbox" name="so" value="modelos" defaultChecked={!!so} className="size-5 accent-verde" />Só modelos</label>
        <button className="botao-claro">Filtrar</button>
        {ativos.length > 0 && <Link href="/documentos" className="flex h-11 items-center text-verde-escuro underline">Limpar</Link>}
      </form>
      {linhas.length === 0 ? (
        <p className="cartao p-8 text-center text-suave">{ativos.length ? "Nada encontrado com esses filtros." : "Nenhum documento ainda. Comece por um dos modelos prontos."}</p>
      ) : (
        <div className="cartao overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-linha text-sm text-suave"><tr>{["Título", "Categoria", "Última alteração"].map((t) => <th key={t} className="p-4 font-medium">{t}</th>)}</tr></thead>
            <tbody>
              {linhas.map((d) => (
                <tr key={d.id} className="border-b border-linha last:border-0">
                  <td className="p-4">
                    <Link href={`/documentos/${d.id}`} className="font-medium text-verde-escuro underline">{d.titulo}</Link>
                    <p className="text-sm text-suave">{d.tipo === "planilha" ? "Planilha" : "Texto"}{d.modelo ? ", modelo da equipe" : ""}</p>
                  </td>
                  <td className="p-4">{d.categoria}</td>
                  <td className="p-4 tabular-nums">{formatarInstante(d.atualizadoEm)}<p className="text-sm text-suave">{d.alteradoPor}</p></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav className="mt-4 flex items-center gap-3" aria-label="Páginas">
        {pagina > 1 && <Link className="botao-claro" href={link(pagina - 1)}>Anterior</Link>}
        {pagina * POR_PAGINA < total && <Link className="botao-claro" href={link(pagina + 1)}>Próxima</Link>}
      </nav>
    </>
  );
}
