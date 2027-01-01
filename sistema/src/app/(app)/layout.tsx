import Link from "next/link";
import { redirect } from "next/navigation";
import Form from "next/form";
import { KeyRound, LogOut, Search } from "lucide-react";
import { acaoSair } from "@/app/acoes";
import { Menu, type ItemMenu } from "@/componentes/menu";
import { MODULOS } from "@/lib/modulos";
import { NOME_PERFIL, pode } from "@/lib/permissoes";
import { sessaoAtual } from "@/lib/sessao";
import { obterBanco } from "@/db";
import { iaDisponivel } from "@/servicos/ia";

export default async function LayoutSistema({ children }: { children: React.ReactNode }) {
  const s = await sessaoAtual();
  if (!s) redirect("/login");
  if (s.trocarSenha) redirect("/trocar-senha");

  const itens: ItemMenu[] = [
    { href: "/", nome: "Painel", icone: "painel" },
    ...MODULOS.filter((m) => pode(s.perfil, m.recurso))
      .map((m) => ({ href: `/${m.slug}`, nome: m.nome, icone: m.recurso as ItemMenu["icone"] })),
  ];
  if (pode(s.perfil, "documentos", "editar") && (await iaDisponivel(await obterBanco()))) itens.push({ href: "/assistente", nome: "Assistente de escrita", icone: "assistente" });
  const config: ItemMenu[] = [];
  if (pode(s.perfil, "usuarios")) config.push({ href: "/configuracoes/usuarios", nome: "Usuários", icone: "usuarios" });
  if (pode(s.perfil, "auditoria")) config.push({ href: "/configuracoes/auditoria", nome: "Auditoria", icone: "auditoria" });
  if (pode(s.perfil, "sistema")) config.push({ href: "/configuracoes/sistema", nome: "Cópias e IA", icone: "sistema" });

  return (
    <div className="flex min-h-dvh">
      <Menu itens={itens} config={config} />
      <div className="min-w-0 flex-1">
        <header className="flex min-h-16 items-center justify-end gap-2 border-b border-linha bg-white pl-16 pr-4 lg:px-8">
          <Form action="/busca" role="search" className="mr-auto hidden w-full max-w-sm md:block">
            <label className="relative block">
              <span className="sr-only">Busca geral</span>
              <Search className="absolute left-3 top-3 size-5 text-suave" aria-hidden />
              <input type="search" name="q" placeholder="Procurar em todo o sistema" maxLength={100} className="h-11 w-full rounded-lg border border-slate-400 bg-white pl-10 pr-3" />
            </label>
          </Form>
          <Link href="/busca" className="grid size-11 place-items-center rounded-lg text-azul hover:bg-verde-claro md:hidden" aria-label="Busca geral"><Search className="size-5" aria-hidden /></Link>
          <div className="mr-2 min-w-0 text-right leading-tight">
            <p className="truncate font-medium">{s.nome}</p>
            <p className="text-sm text-suave">{NOME_PERFIL[s.perfil]}</p>
          </div>
          <Link href="/trocar-senha" className="grid size-11 place-items-center rounded-lg text-azul hover:bg-verde-claro" aria-label="Trocar senha" title="Trocar senha">
            <KeyRound className="size-5" aria-hidden />
          </Link>
          <form action={acaoSair}>
            <button className="grid size-11 cursor-pointer place-items-center rounded-lg text-azul hover:bg-verde-claro" aria-label="Sair" title="Sair">
              <LogOut className="size-5" aria-hidden />
            </button>
          </form>
        </header>
        <main className="mx-auto max-w-6xl p-4 lg:p-8">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 pb-6 text-sm text-suave lg:px-8"><Link href="/privacidade" className="underline">Privacidade e uso dos dados</Link></footer>
      </div>
    </div>
  );
}
