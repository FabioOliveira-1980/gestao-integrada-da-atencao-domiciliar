import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { FormEditarUsuario, FormRedefinirSenha } from "@/componentes/formularios";
import { obterBanco } from "@/db";
import { usuarios } from "@/db/schema";
import { exigirPermissao } from "@/lib/sessao";

export const metadata: Metadata = { title: "Editar usuário" };

export default async function PaginaEditarUsuario({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirPermissao("usuarios", "editar");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await obterBanco();
  const [u] = await db
    .select({ id: usuarios.id, nome: usuarios.nome, email: usuarios.email, perfil: usuarios.perfil, ativo: usuarios.ativo })
    .from(usuarios).where(eq(usuarios.id, id));
  if (!u) notFound();
  return (
    <>
      <Link href="/configuracoes/usuarios" className="text-verde-escuro underline">Voltar para usuários</Link>
      <h1 className="mt-3 text-2xl font-semibold text-azul">{u.nome}</h1>
      <p className="text-suave">{u.email}</p>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <section className="cartao p-5"><FormEditarUsuario usuario={u} /></section>
        {u.id !== s.id && (
          <section className="cartao p-5">
            <h2 className="mb-4 text-lg font-semibold text-azul">Redefinir senha</h2>
            <FormRedefinirSenha id={u.id} />
          </section>
        )}
      </div>
    </>
  );
}
