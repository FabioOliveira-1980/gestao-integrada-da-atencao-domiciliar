import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { lerBusca } from "@/componentes/filtro-nome";
import { obterBanco } from "@/db";
import { hoje } from "@/lib/datas";
import { exigirPermissao } from "@/lib/sessao";
import { buscarEmTudo, MINIMO } from "@/servicos/busca";

export const metadata: Metadata = { title: "Busca" };

export default async function PaginaBusca({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await exigirPermissao("painel"), { q = "" } = await lerBusca(searchParams);
  const grupos = await buscarEmTudo(await obterBanco(), s.perfil, q, hoje());
  return (
    <>
      <h1 className="text-2xl font-semibold text-azul">Busca geral</h1>
      <form className="mt-4 flex flex-wrap items-end gap-3" role="search">
        <label className="min-w-52 flex-1 text-sm font-medium">O que você procura?<input type="search" name="q" key={q} defaultValue={q} maxLength={100} className="campo font-normal" /></label>
        <button className="botao">Procurar</button>
      </form>
      <div className="mt-6 space-y-6">
        {q.length < MINIMO
          ? <p className="cartao p-8 text-center text-suave">Escreva pelo menos {MINIMO} letras. A busca procura em todos os módulos que o seu perfil pode ver.</p>
          : grupos.length === 0 && <p className="cartao p-8 text-center text-suave">Nada encontrado para “{q}”. Tente uma palavra mais curta ou sem plural.</p>}
        {grupos.map((g) => (
          <section key={g.nome} className="cartao overflow-hidden">
            <h2 className="border-b border-linha px-5 py-3 font-semibold text-azul">{g.nome} <span className="font-normal text-suave">({g.total})</span></h2>
            <ul className="divide-y divide-linha">
              {g.itens.map((i) => (
                <li key={i.href}>
                  <Link href={i.href} className="flex min-h-14 items-center gap-3 px-5 py-3 hover:bg-verde-claro">
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><span className="block font-medium">{i.titulo}</span>{i.detalhe && <span className="block text-sm text-suave">{i.detalhe}</span>}</span>
                    <ChevronRight className="size-5 shrink-0 text-suave" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            {g.total > g.itens.length && <Link href={g.todos} className="flex min-h-11 items-center border-t border-linha px-5 font-medium text-verde-escuro underline">Ver todos</Link>}
          </section>
        ))}
      </div>
    </>
  );
}
