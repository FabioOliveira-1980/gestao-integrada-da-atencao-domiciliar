import type { Metadata } from "next";
import Link from "next/link";
import { acaoCriarPlano } from "@/app/acoes-projetos";
import { Criar } from "@/componentes/criar";
import { MODELOS_PLANO } from "@/lib/planos";
import { exigirPermissao } from "@/lib/sessao";

export const metadata: Metadata = { title: "Novo plano de ação" };

export default async function PaginaNovoPlano() {
  await exigirPermissao("projetos", "editar");
  return (
    <>
      <Link href="/projetos/planos" className="text-verde-escuro underline">Voltar para planos de ação</Link>
      <h1 className="mb-1 mt-3 text-lg font-semibold text-azul">Novo plano de ação</h1>
      <p className="mb-4 text-suave">Os modelos já trazem o quê, o porquê e o como. Responsáveis, prazos, locais e custos são preenchidos por você.</p>
      <Criar acao={acaoCriarPlano.bind(null, "branco", null)} rotulo="Plano em branco" />
      <ul className="cartao mt-6 divide-y divide-linha">
        {MODELOS_PLANO.map((m) => (
          <li key={m.slug} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="max-w-2xl"><p className="font-medium">{m.dados.nome}</p><p className="text-sm text-suave">{m.dados.objetivo} {m.dados.acoes.length} ações sugeridas.</p></div>
            <Criar acao={acaoCriarPlano.bind(null, m.slug, null)} rotulo="Usar" descricao={`Usar ${m.dados.nome}`} destaque />
          </li>
        ))}
      </ul>
    </>
  );
}
