import type { Metadata } from "next";
import Link from "next/link";
import { asc, desc } from "drizzle-orm";
import { FormNovoUsuario } from "@/componentes/formularios";
import { obterBanco } from "@/db";
import { usuarios } from "@/db/schema";
import { NOME_PERFIL } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";

export const metadata: Metadata = { title: "Usuários" };

export default async function PaginaUsuarios() {
  await exigirPermissao("usuarios");
  const db = await obterBanco();
  const lista = await db
    .select({ id: usuarios.id, nome: usuarios.nome, email: usuarios.email, perfil: usuarios.perfil, ativo: usuarios.ativo })
    .from(usuarios).orderBy(desc(usuarios.ativo), asc(usuarios.nome));
  return (
    <>
      <h1 className="text-2xl font-semibold text-azul">Usuários</h1>
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_360px]">
        <div className="cartao overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-linha text-sm text-suave">
              <tr><th className="p-4 font-medium">Nome</th><th className="p-4 font-medium">Perfil</th><th className="p-4 font-medium">Situação</th></tr>
            </thead>
            <tbody>
              {lista.map((u) => (
                <tr key={u.id} className="border-b border-linha last:border-0">
                  <td className="p-4">
                    <Link href={`/configuracoes/usuarios/${u.id}`} className="font-medium text-verde-escuro underline">{u.nome}</Link>
                    <p className="text-sm text-suave">{u.email}</p>
                  </td>
                  <td className="p-4">{NOME_PERFIL[u.perfil]}</td>
                  <td className="p-4">{u.ativo ? "Ativo" : "Inativo"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <section className="cartao p-5">
          <h2 className="mb-4 text-lg font-semibold text-azul">Novo usuário</h2>
          <FormNovoUsuario />
        </section>
      </div>
    </>
  );
}
