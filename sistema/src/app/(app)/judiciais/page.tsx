import type { Metadata } from "next";
import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { SeloPrazo } from "@/componentes/selo-prazo";
import { obterBanco } from "@/db";
import { formatarData, hoje } from "@/lib/datas";
import { DIAS_DE_ALERTA, SITUACOES } from "@/lib/judiciais";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { POR_PAGINA } from "@/servicos/cadastros";
import { listarDemandas, resumoDemandas } from "@/servicos/judiciais";

export const metadata: Metadata = { title: "Demandas Judiciais" };

const AVISOS: Record<string, string> = { salvo: "Demanda salva.", excluido: "Demanda excluída." };

export default async function PaginaJudiciais({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await exigirPermissao("judiciais");
  const b = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, (Array.isArray(v) ? v[0] : v)?.slice(0, 100)]));
  const f = { q: b.q?.trim() || undefined, situacao: b.situacao || undefined, prazo: b.prazo || undefined };
  const pagina = Math.min(Math.max(1, Math.trunc(Number(b.pagina)) || 1), 10_000);
  const db = await obterBanco();
  const dia = hoje();
  const [{ linhas, total }, r] = await Promise.all([listarDemandas(db, dia, f, pagina), resumoDemandas(db, dia)]);
  const ativos = Object.entries(f).filter((e): e is [string, string] => !!e[1]);
  const link = (p: number) => `?${new URLSearchParams([...ativos, ["pagina", String(p)]])}`;
  const numeros = [
    { nome: "Abertas", valor: r.abertas, href: "?prazo=abertas" },
    { nome: "Vencidas", valor: r.vencidas, href: "?prazo=vencidas", alerta: r.vencidas > 0 },
    { nome: `Vencem em até ${DIAS_DE_ALERTA} dias`, valor: r.proximas, href: "?prazo=proximas" },
    { nome: "Concluídas no ano", valor: r.concluidasNoAno },
  ];

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-azul">Demandas Judiciais</h1>
        {pode(s.perfil, "judiciais", "editar") && <Link href="/judiciais/novo" className="botao"><Plus className="size-5" aria-hidden />Nova demanda</Link>}
      </div>
      <p className="mb-5 max-w-3xl text-suave">
        Cada demanda recebe um código interno. Guarde a relação entre o código e o processo fora deste sistema, no arquivo oficial da instituição.
      </p>
      {b.aviso && AVISOS[b.aviso] && <p role="status" className="mb-4 rounded-lg bg-verde-claro p-3 text-azul">{AVISOS[b.aviso]}</p>}
      <ul className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {numeros.map((n) => {
          const dentro = <><p className={`text-3xl font-semibold tabular-nums ${n.alerta ? "text-red-700" : "text-azul"}`}>{n.valor.toLocaleString("pt-BR")}</p><p className="text-suave">{n.nome}</p></>;
          return <li key={n.nome}>{n.href ? <Link href={n.href} className="cartao block h-full p-5 hover:border-verde">{dentro}</Link> : <div className="cartao h-full p-5">{dentro}</div>}</li>;
        })}
      </ul>
      <form className="mb-4 flex flex-wrap items-end gap-3" role="search">
        <label className="min-w-52 flex-1 text-sm font-medium">Procurar<input type="search" name="q" defaultValue={f.q} className="campo font-normal" /></label>
        <label className="text-sm font-medium">Situação
          <select key={f.situacao} name="situacao" defaultValue={f.situacao ?? ""} className="campo font-normal"><option value="">Todas</option>{SITUACOES.map((x) => <option key={x}>{x}</option>)}</select>
        </label>
        <label className="text-sm font-medium">Prazo
          <select key={f.prazo} name="prazo" defaultValue={f.prazo ?? ""} className="campo font-normal">
            <option value="">Todos</option><option value="abertas">Só abertas</option><option value="vencidas">Vencidas</option><option value="proximas">Próximas do prazo</option>
          </select>
        </label>
        <button className="botao-claro">Filtrar</button>
        {ativos.length > 0 && <Link href="/judiciais" className="flex h-11 items-center text-verde-escuro underline">Limpar</Link>}
      </form>
      {linhas.length === 0 ? (
        <p className="cartao p-8 text-center text-suave">{ativos.length ? "Nada encontrado com esses filtros." : "Nenhuma demanda registrada."}</p>
      ) : (
        <div className="cartao overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-linha text-sm text-suave">
              <tr>{["Código", "Quem solicitou", "Prazo", "Situação", "Responsável"].map((t) => <th key={t} className="whitespace-nowrap p-4 font-medium">{t}</th>)}</tr>
            </thead>
            <tbody>
              {linhas.map((d) => (
                <tr key={d.id} className="border-b border-linha last:border-0">
                  <td className="whitespace-nowrap p-4">
                    <Link href={`/judiciais/${d.id}`} className="font-medium text-verde-escuro underline">{d.codigo}</Link>
                    <p className="text-sm text-suave">Recebida em {formatarData(d.recebidaEm)}</p>
                  </td>
                  <td className="p-4">{d.orgao}</td>
                  <td className="p-4"><SeloPrazo demanda={d} hoje={dia} /></td>
                  <td className="p-4">{d.situacao}</td>
                  <td className="p-4">{d.responsavel ?? <span className="text-suave">Sem responsável</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav className="mt-4 flex flex-wrap items-center gap-3" aria-label="Páginas">
        {pagina > 1 && <Link className="botao-claro" href={link(pagina - 1)}>Anterior</Link>}
        {pagina * POR_PAGINA < total && <Link className="botao-claro" href={link(pagina + 1)}>Próxima</Link>}
        {total > 0 && <span className="text-sm text-suave">{total.toLocaleString("pt-BR")} {total === 1 ? "demanda" : "demandas"}</span>}
        {total > 0 && <a className="botao-claro ml-auto" href={`/baixar/demandas/lista/xlsx?${new URLSearchParams(ativos)}`}><Download className="size-5" aria-hidden />Baixar lista em Excel</a>}
      </nav>
      <section className="cartao mt-8 p-5">
        <h2 className="font-semibold text-azul">Relatório técnico em branco</h2>
        <p className="mb-4 mt-1 max-w-3xl text-suave">
          Modelo com as doze partes do relatório. Baixe, preencha fora do sistema e submeta à revisão do responsável técnico antes de enviar.
        </p>
        <div className="flex flex-wrap gap-3">
          <a download className="botao-claro" href="/baixar/modelo/relatorio-judicial/docx"><Download className="size-5" aria-hidden />Baixar em Word</a>
          <a download className="botao-claro" href="/baixar/modelo/relatorio-judicial/pdf"><Download className="size-5" aria-hidden />Baixar em PDF</a>
        </div>
      </section>
    </>
  );
}
