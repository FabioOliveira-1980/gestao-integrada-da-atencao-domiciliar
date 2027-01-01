import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, GraduationCap, Plus, Users } from "lucide-react";
import { lerBusca } from "@/componentes/filtro-nome";
import { obterBanco } from "@/db";
import { formatarDia, hoje } from "@/lib/datas";
import { semanasDoMes } from "@/lib/educacao";
import { maiuscula, mesValido, nomeDoMes, somarMeses } from "@/lib/indicadores";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { agenda, type Compromisso } from "@/servicos/educacao";

export const metadata: Metadata = { title: "Calendário" };

const TIPOS = {
  "Capacitação": { Icone: GraduationCap, cor: "bg-verde-claro text-verde-escuro" }, "Reunião": { Icone: Users, cor: "bg-slate-100 text-azul" }, "Prazo": { Icone: CalendarClock, cor: "bg-amber-50 text-amber-900" },
};
const DIAS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
const NO_DIA = 3;

function Item({ c }: { c: Compromisso }) {
  const { Icone, cor } = TIPOS[c.tipo];
  return (
    <Link href={c.href} title={`${c.tipo}: ${c.titulo}${c.detalhe ? ` (${c.detalhe})` : ""}`} className={`flex items-start gap-1.5 rounded px-1.5 py-1 text-sm leading-tight hover:underline ${cor}`}>
      <Icone className="size-4 shrink-0" aria-label={c.tipo} /><span className="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">{c.hora && `${c.hora} `}{c.titulo}</span>
    </Link>
  );
}

export default async function PaginaCalendario({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await exigirPermissao("projetos"), b = await lerBusca(searchParams), dia = hoje();
  const mes = mesValido(b.mes) ? b.mes : dia.slice(0, 7);
  const semanas = semanasDoMes(mes);
  const itens = await agenda(await obterBanco(), s.perfil, semanas[0][0], semanas.at(-1)![6], dia);
  const doMes = itens.filter((i) => i.data.startsWith(mes)), dias = [...new Set(doMes.map((i) => i.data))];
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-azul">{maiuscula(nomeDoMes(mes))}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {mes !== dia.slice(0, 7) && <Link href="/projetos/calendario" className="px-2 text-verde-escuro underline">Mês atual</Link>}
          <Link href={`?mes=${somarMeses(mes, -1)}`} className="botao-claro">Anterior</Link>
          <Link href={`?mes=${somarMeses(mes, 1)}`} className="botao-claro">Próximo</Link>
          {pode(s.perfil, "equipe", "editar") && <>
            <Link href="/equipe/capacitacoes/novo" className="botao-claro"><Plus className="size-5" aria-hidden />Capacitação</Link>
            <Link href="/equipe/reunioes/novo" className="botao-claro"><Plus className="size-5" aria-hidden />Reunião</Link>
          </>}
        </div>
      </div>
      <p className="mb-4 flex flex-wrap gap-3 text-sm">{Object.entries(TIPOS).map(([n, { Icone, cor }]) => <span key={n} className={`flex items-center gap-1.5 rounded px-2 py-1 ${cor}`}><Icone className="size-4" aria-hidden />{n === "Prazo" ? "Prazo de projeto ou plano" : n}</span>)}</p>
      <table className="cartao hidden w-full table-fixed border-separate border-spacing-0 overflow-hidden md:table">
        <thead><tr>{DIAS.map((d) => <th key={d} scope="col" className="border-b border-linha p-2 text-left text-sm font-medium text-suave">{d}</th>)}</tr></thead>
        <tbody>
          {semanas.map((sem) => (
            <tr key={sem[0]}>
              {sem.map((d) => {
                const doDia = itens.filter((i) => i.data === d);
                return (
                  <td key={d} className={`h-28 border-b border-r border-linha p-1.5 align-top last:border-r-0 ${d.startsWith(mes) ? "" : "bg-fundo"}`}>
                    <p className={`mb-1 text-sm ${d === dia ? "inline-block rounded-full bg-azul px-2 font-medium text-white" : d.startsWith(mes) ? "px-1" : "px-1 text-suave"}`}>{+d.slice(8)}{d === dia && <span className="sr-only"> (hoje)</span>}</p>
                    <div className="space-y-1">{doDia.slice(0, NO_DIA).map((c, i) => <Item key={i} c={c} />)}</div>
                    {doDia.length > NO_DIA && (
                      <details className="mt-1"><summary className="cursor-pointer px-1 text-sm text-verde-escuro underline">Mais {doDia.length - NO_DIA}</summary><div className="mt-1 space-y-1">{doDia.slice(NO_DIA).map((c, i) => <Item key={i} c={c} />)}</div></details>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="cartao divide-y divide-linha md:hidden">
        {dias.length === 0 && <p className="p-6 text-center text-suave">Nada marcado neste mês.</p>}
        {dias.map((d) => <section key={d} className="p-4"><h2 className="mb-2 font-medium text-azul">{formatarDia(d)}</h2><div className="space-y-2">{doMes.filter((i) => i.data === d).map((c, i) => <Item key={i} c={c} />)}</div></section>)}
      </div>
    </>
  );
}
