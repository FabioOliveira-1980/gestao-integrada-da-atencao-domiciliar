import type { Metadata } from "next";
import Link from "next/link";
import { acaoCriarFluxo } from "@/app/acoes-fluxos";
import { Criar } from "@/componentes/criar";
import { DesenhoFluxo } from "@/componentes/desenho-fluxo";
import { MODELOS_FLUXO } from "@/lib/modelos-fluxos";
import { exigirPermissao } from "@/lib/sessao";

export const metadata: Metadata = { title: "Novo fluxo" };

export default async function PaginaNovoFluxo() {
  await exigirPermissao("fluxos", "editar");
  return (
    <>
      <Link href="/fluxos" className="text-verde-escuro underline">Voltar para fluxos</Link>
      <h1 className="mb-1 mt-3 text-2xl font-semibold text-azul">Novo fluxo</h1>
      <p className="mb-4 max-w-3xl text-suave">Comece em branco ou por um modelo. Os modelos são pontos de partida: não trazem prazos nem critérios clínicos, que vêm do protocolo do serviço.</p>
      <Criar acao={acaoCriarFluxo.bind(null, "modelo", "branco")} rotulo="Fluxo em branco" />
      <h2 className="mb-3 mt-8 text-lg font-semibold text-azul">Modelos</h2>
      <ul className="cartao divide-y divide-linha">
        {MODELOS_FLUXO.map((m) => (
          <li key={m.slug} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="max-w-2xl"><p className="font-medium">{m.dados.titulo}</p><p className="text-sm text-suave">{m.dados.objetivo}</p></div>
              <Criar acao={acaoCriarFluxo.bind(null, "modelo", m.slug)} rotulo="Usar" descricao={`Usar ${m.dados.titulo}`} destaque />
            </div>
            <details className="mt-2">
              <summary className="inline-flex min-h-9 cursor-pointer items-center text-sm text-verde-escuro underline">Ver o desenho</summary>
              <div className="mt-2 max-h-[70vh] overflow-auto rounded-lg border border-linha bg-white"><DesenhoFluxo etapas={m.dados.etapas} titulo={m.dados.titulo} /></div>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
