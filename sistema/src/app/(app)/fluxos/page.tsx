import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { acaoCriarBiblioteca } from "@/app/acoes-fluxos";
import { Criar } from "@/componentes/criar";
import { Situacao } from "@/componentes/situacao";
import { obterBanco } from "@/db";
import { formatarData, hoje } from "@/lib/datas";
import { podeVerFluxo, SITUACOES_FLUXO } from "@/lib/fluxos";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { listarFluxos } from "@/servicos/fluxos";

export const metadata: Metadata = { title: "Fluxos Assistenciais" };
const AVISOS: Record<string, string> = { excluido: "Fluxo excluído.", biblioteca: "Os dez fluxos foram criados como rascunhos. Revise cada um com a equipe antes de aprovar." };

export default async function PaginaFluxos({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await exigirPermissao("fluxos");
  const b = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 100) || undefined]));
  const lista = await listarFluxos(await obterBanco(), s.perfil, { q: b.q, situacao: b.situacao });
  const editar = pode(s.perfil, "fluxos", "editar"), filtrou = !!(b.q || b.situacao), dia = hoje();
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-azul">Fluxos Assistenciais</h1>
        {editar && <Link href="/fluxos/novo" className="botao"><Plus className="size-5" aria-hidden />Novo fluxo</Link>}
      </div>
      {b.aviso && AVISOS[b.aviso] && <p role="status" className="mb-4 rounded-lg bg-verde-claro p-3 text-azul">{AVISOS[b.aviso]}</p>}
      {(lista.length > 0 || filtrou) && (
        <form className="mb-4 flex flex-wrap items-end gap-3" role="search">
          <label className="min-w-52 flex-1 text-sm font-medium">Procurar no nome, na ficha e nas etapas<input type="search" name="q" defaultValue={b.q} className="campo font-normal" /></label>
          {podeVerFluxo(s.perfil, "Rascunho") && (
            <label className="text-sm font-medium">Situação
              <select key={b.situacao} name="situacao" defaultValue={b.situacao ?? ""} className="campo font-normal"><option value="">Todas</option>{SITUACOES_FLUXO.map((x) => <option key={x}>{x}</option>)}</select>
            </label>
          )}
          <button className="botao-claro">Filtrar</button>
          {filtrou && <Link href="/fluxos" className="flex h-11 items-center text-verde-escuro underline">Limpar</Link>}
        </form>
      )}
      {lista.length === 0 ? (
        <div className="cartao p-8 text-center text-suave">
          {filtrou ? <p>Nada encontrado com esses filtros.</p> : editar ? (
            <>
              <p className="mx-auto mb-4 max-w-xl">A biblioteca está vazia. Você pode começar pelos dez fluxos iniciais, que entram como rascunhos para a equipe revisar e aprovar.</p>
              <Criar acao={acaoCriarBiblioteca} rotulo="Criar os dez fluxos iniciais" destaque />
            </>
          ) : <p>Nenhum fluxo vigente ainda.</p>}
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {lista.map((f) => (
            <li key={f.id}>
              <Link href={`/fluxos/${f.id}`} className="cartao flex h-full flex-col p-5 hover:border-verde">
                <span className="flex items-start justify-between gap-3"><span className="font-semibold text-azul">{f.titulo}</span><Situacao nome={f.situacao} /></span>
                <span className="mt-2 flex-1 text-suave">{f.objetivo || "Sem objetivo definido."}</span>
                <span className="mt-3 text-sm text-suave">{f.etapas} etapas{f.situacao === "Vigente" && f.revisarEm && (f.revisarEm < dia
                  ? <span className="font-medium text-amber-900">, revisão vencida em {formatarData(f.revisarEm)}</span> : `, revisão em ${formatarData(f.revisarEm)}`)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
