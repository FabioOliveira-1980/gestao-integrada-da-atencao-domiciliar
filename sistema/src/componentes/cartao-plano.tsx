import Link from "next/link";
import { Progresso } from "@/componentes/progresso";
import { Situacao } from "@/componentes/situacao";

/** Cartão de um projeto ou plano nas listas. */
export function CartaoPlano({ href, nome, situacao, detalhe, etapas, tipo, atraso }: {
  href: string; nome: string; situacao: string; detalhe: string; etapas: { situacao: string }[]; tipo: "etapa" | "acao"; atraso: number;
}) {
  const nomes = tipo === "etapa" ? ["etapa atrasada", "etapas atrasadas"] : ["ação atrasada", "ações atrasadas"];
  return (
    <li>
      <Link href={href} className="cartao flex h-full flex-col p-5 hover:border-verde">
        <span className="flex items-start justify-between gap-3"><span className="min-w-0 font-semibold text-azul [overflow-wrap:anywhere]">{nome}</span><Situacao nome={situacao} /></span>
        <span className="mb-3 mt-1 flex-1 text-sm text-suave">{detalhe}</span>
        <Progresso etapas={etapas} tipo={tipo} />
        {atraso > 0 && <span className="mt-2 text-sm font-medium text-red-700">{atraso} {nomes[atraso === 1 ? 0 : 1]}</span>}
      </Link>
    </li>
  );
}
