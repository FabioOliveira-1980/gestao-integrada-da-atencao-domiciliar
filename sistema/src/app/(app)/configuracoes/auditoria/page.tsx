import type { Metadata } from "next";
import Link from "next/link";
import { count, desc } from "drizzle-orm";
import { obterBanco } from "@/db";
import { auditoria } from "@/db/schema";
import { exigirPermissao } from "@/lib/sessao";

export const metadata: Metadata = { title: "Auditoria" };

const POR_PAGINA = 50;
const formato = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Sao_Paulo" });

export default async function PaginaAuditoria({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  await exigirPermissao("auditoria");
  const pagina = Math.min(Math.max(1, Math.trunc(Number((await searchParams).pagina)) || 1), 100_000);
  const db = await obterBanco();
  const [linhas, [{ total }]] = await Promise.all([
    db.select().from(auditoria).orderBy(desc(auditoria.em), desc(auditoria.id)).limit(POR_PAGINA).offset((pagina - 1) * POR_PAGINA),
    db.select({ total: count() }).from(auditoria),
  ]);
  return (
    <>
      <h1 className="text-2xl font-semibold text-azul">Auditoria</h1>
      <p className="mt-1 text-suave">Registro de acessos e alterações. Não pode ser editado nem apagado pelo sistema.</p>
      <div className="cartao mt-6 overflow-x-auto">
        <table className="w-full text-left">
          <thead className="border-b border-linha text-sm text-suave">
            <tr>{["Data e hora", "Quem", "O que fez", "Detalhes"].map((t) => <th key={t} className="p-4 font-medium">{t}</th>)}</tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.id} className="border-b border-linha align-top last:border-0">
                <td className="whitespace-nowrap p-4 tabular-nums">{formato.format(l.em)}</td>
                <td className="p-4">{l.usuarioNome}</td>
                <td className="p-4">{l.acao} ({l.entidade})</td>
                <td className="p-4 text-sm text-suave [overflow-wrap:anywhere]">{l.detalhes ? JSON.stringify(l.detalhes) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav className="mt-4 flex gap-3" aria-label="Páginas">
        {pagina > 1 && <Link className="botao-claro" href={`?pagina=${pagina - 1}`}>Mais recentes</Link>}
        {pagina * POR_PAGINA < total && <Link className="botao-claro" href={`?pagina=${pagina + 1}`}>Mais antigos</Link>}
      </nav>
    </>
  );
}
