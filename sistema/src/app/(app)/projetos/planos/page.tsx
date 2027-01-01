import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { CartaoPlano } from "@/componentes/cartao-plano";
import { FiltroNome, lerBusca } from "@/componentes/filtro-nome";
import { obterBanco } from "@/db";
import { hoje } from "@/lib/datas";
import { pode } from "@/lib/permissoes";
import { etapasAtrasadas, SITUACOES_PROJETO } from "@/lib/projetos";
import { exigirPermissao } from "@/lib/sessao";
import { listarPlanos } from "@/servicos/planos";

export const metadata: Metadata = { title: "Planos de ação" };

export default async function PaginaPlanos({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await exigirPermissao("projetos"), b = await lerBusca(searchParams);
  const lista = await listarPlanos(await obterBanco(), { q: b.q, situacao: b.situacao });
  const editar = pode(s.perfil, "projetos", "editar"), filtrou = !!(b.q || b.situacao), dia = hoje();
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-lg font-semibold text-azul">Planos de ação</h1><p className="text-suave">Método 5W2H: o que, por que, onde, quando, quem, como e quanto custa.</p></div>
        {editar && <Link href="/projetos/planos/novo" className="botao"><Plus className="size-5" aria-hidden />Novo plano</Link>}
      </div>
      {b.aviso === "excluido" && <p role="status" className="mb-4 rounded-lg bg-verde-claro p-3 text-azul">Plano excluído.</p>}
      {(lista.length > 0 || filtrou) && <FiltroNome rotulo="Procurar pelo nome" q={b.q} campo={{ nome: "situacao", rotulo: "Situação" }} opcoes={SITUACOES_PROJETO.map((x) => ({ valor: x, nome: x }))} valor={b.situacao} limpar="/projetos/planos" />}
      {lista.length === 0
        ? <p className="cartao p-8 text-center text-suave">{filtrou ? "Nada encontrado com esses filtros." : editar ? "Nenhum plano ainda. Comece por um dos modelos ou em branco." : "Nenhum plano ainda."}</p>
        : (
          <ul className="grid gap-4 md:grid-cols-2">
            {lista.map((p) => <CartaoPlano key={p.id} href={`/projetos/planos/${p.id}`} nome={p.nome} situacao={p.situacao} etapas={p.acoes} tipo="acao" atraso={etapasAtrasadas({ situacao: p.situacao, etapas: p.acoes }, dia)}
              detalhe={[p.responsavel.trim() || "Sem responsável", p.projeto && `projeto ${p.projeto}`].filter(Boolean).join(", ")} />)}
          </ul>
        )}
    </>
  );
}
