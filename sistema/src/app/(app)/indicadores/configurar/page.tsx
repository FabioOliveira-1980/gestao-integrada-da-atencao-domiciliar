import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { acaoUsarSugestoes } from "@/app/acoes-indicadores";
import { obterBanco } from "@/db";
import { formatarData } from "@/lib/datas";
import { formatarTotal, SUGESTOES } from "@/lib/indicadores";
import { exigirPermissao } from "@/lib/sessao";
import { listarIndicadores, listarUnidades } from "@/servicos/indicadores";

export const metadata: Metadata = { title: "Configurar indicadores" };
const AVISOS: Record<string, string> = { salvo: "Registro salvo.", excluido: "Registro excluído." };
const link = "font-medium text-verde-escuro underline";

function Topo({ titulo, tipo, novo }: { titulo: string; tipo: string; novo: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold text-azul">{titulo}</h2>
      <Link href={`/indicadores/configurar/${tipo}/novo`} className="botao-claro"><Plus className="size-5" aria-hidden />{novo}</Link>
    </div>
  );
}

export default async function PaginaConfigurar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirPermissao("indicadores", "editar");
  const { aviso } = await searchParams;
  const db = await obterBanco();
  const [unidades, indicadores] = await Promise.all([listarUnidades(db), listarIndicadores(db)]);
  return (
    <>
      <h1 className="sr-only">Configurar indicadores</h1>
      {typeof aviso === "string" && AVISOS[aviso] && <p role="status" className="mb-4 rounded-lg bg-verde-claro p-3 text-azul">{AVISOS[aviso]}</p>}
      <section className="mb-10">
        <Topo titulo="Unidades" tipo="unidades" novo="Nova unidade" />
        {unidades.length === 0 ? (
          <p className="cartao p-6 text-suave">Cadastre cada unidade, região ou equipe que informa totais. Se vocês só têm o número geral, crie uma única unidade com o nome “Total geral”.</p>
        ) : (
          <div className="cartao overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-linha text-sm text-suave"><tr>{["Nome", "Cobrar a partir de", "Situação"].map((t) => <th key={t} className="p-4 font-medium">{t}</th>)}</tr></thead>
              <tbody>{unidades.map((u) => (
                <tr key={u.id} className="border-b border-linha last:border-0">
                  <td className="p-4"><Link href={`/indicadores/configurar/unidades/${u.id}`} className={link}>{u.nome}</Link></td>
                  <td className="p-4 tabular-nums">{formatarData(u.inicio)}</td><td className="p-4">{u.ativo ? "Ativa" : "Inativa"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
      <section>
        <Topo titulo="Indicadores" tipo="indicadores" novo="Novo indicador" />
        {indicadores.length === 0 ? (
          <div className="cartao p-6">
            <p className="text-suave">Comece com esta lista sugerida e ajuste depois, ou crie os seus um a um:</p>
            <ul className="my-4 list-disc space-y-1 pl-5">{SUGESTOES.map((i) => <li key={i.nome}>{i.nome}</li>)}</ul>
            <form action={acaoUsarSugestoes}><button className="botao">Usar esta lista</button></form>
          </div>
        ) : (
          <div className="cartao overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-linha text-sm text-suave"><tr>{["Posição", "Nome", "Tipo de total", "Meta", "Painel", "Situação"].map((t) => <th key={t} className="p-4 font-medium">{t}</th>)}</tr></thead>
              <tbody>{indicadores.map((i) => (
                <tr key={i.id} className="border-b border-linha last:border-0">
                  <td className="p-4 tabular-nums">{i.ordem}</td>
                  <td className="p-4"><Link href={`/indicadores/configurar/indicadores/${i.id}`} className={link}>{i.nome}</Link></td>
                  <td className="p-4">{i.tipo}</td><td className="p-4 tabular-nums">{i.meta === null ? <span className="text-suave">Sem meta</span> : formatarTotal(i.meta)}</td>
                  <td className="p-4">{i.destaque ? "Sim" : "Não"}</td><td className="p-4">{i.ativo ? "Ativo" : "Inativo"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
