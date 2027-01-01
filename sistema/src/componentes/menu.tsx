"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ChartColumn, FileText, GraduationCap, HandHeart, LayoutDashboard, Menu as IconeMenu, PanelLeftClose, PanelLeftOpen,
  Scale, ScrollText, Settings, Sparkles, UserCog, Users, Workflow, X,
} from "lucide-react";

const ICONES = {
  painel: LayoutDashboard, equipe: Users, judiciais: Scale, fluxos: Workflow, paliativos: HandHeart,
  indicadores: ChartColumn, projetos: GraduationCap, documentos: FileText, usuarios: UserCog, auditoria: ScrollText, sistema: Settings, assistente: Sparkles,
};

export type ItemMenu = { href: string; nome: string; icone: keyof typeof ICONES };

export function Menu({ itens, config }: { itens: ItemMenu[]; config: ItemMenu[] }) {
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);
  const [recolhido, setRecolhido] = useState(false);

  const lista = (grupo: ItemMenu[]) => (
    <ul className="space-y-1">
      {grupo.map(({ href, nome, icone }) => {
        const Icone = ICONES[icone];
        const atual = href === "/" ? caminho === "/" : caminho.startsWith(href);
        return (
          <li key={href}>
            <Link
              href={href}
              title={nome}
              aria-current={atual ? "page" : undefined}
              onClick={() => setAberto(false)}
              className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-[15px] ${
                atual ? "bg-white/15 font-medium text-white" : "text-slate-200 hover:bg-white/10"
              }`}
            >
              <Icone className={`size-5 shrink-0 ${atual ? "text-dourado" : ""}`} aria-hidden />
              <span className={recolhido ? "lg:sr-only" : ""}>{nome}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <button
        className="fixed left-3 top-3 z-20 grid size-10 place-items-center rounded-lg border border-linha bg-white text-azul hover:bg-verde-claro lg:hidden"
        onClick={() => setAberto(true)} aria-label="Abrir menu" aria-expanded={aberto}
      >
        <IconeMenu aria-hidden />
      </button>
      {aberto && <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setAberto(false)} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 shrink-0 flex-col overflow-y-auto bg-azul p-3 lg:sticky lg:top-0 lg:flex lg:h-dvh ${
          aberto ? "flex" : "hidden"
        } ${recolhido ? "lg:w-[68px]" : "lg:w-72"}`}
      >
        <div className="mb-4 flex min-h-12 items-start justify-between gap-2 px-2 pt-1">
          <div className={recolhido ? "lg:hidden" : ""}>
            <p className="text-lg font-bold tracking-wide text-white">GESTÃO AD</p>
            <p className="text-xs text-slate-300">Gestão Integrada da Atenção Domiciliar</p>
          </div>
          <button className="text-white lg:hidden" onClick={() => setAberto(false)} aria-label="Fechar menu"><X aria-hidden /></button>
        </div>
        <nav aria-label="Menu principal" className="flex-1">
          {lista(itens)}
          {config.length > 0 && (
            <>
              <p className={`mb-1 mt-5 px-3 text-sm text-slate-300 ${recolhido ? "lg:sr-only" : ""}`}>Configurações</p>
              {lista(config)}
            </>
          )}
        </nav>
        <button
          className="mt-3 hidden min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] text-slate-200 hover:bg-white/10 lg:flex"
          onClick={() => setRecolhido(!recolhido)} aria-label={recolhido ? "Expandir menu" : "Recolher menu"}
        >
          {recolhido ? <PanelLeftOpen className="size-5" aria-hidden /> : <><PanelLeftClose className="size-5" aria-hidden />Recolher menu</>}
        </button>
      </aside>
    </>
  );
}
