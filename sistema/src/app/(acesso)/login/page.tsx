import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { FormLogin } from "@/componentes/formularios";
import { obterBanco } from "@/db";
import { sessaoAtual } from "@/lib/sessao";
import { existeUsuario } from "@/servicos/usuarios";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaLogin({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  await connection();
  if (!(await existeUsuario(await obterBanco()))) redirect("/primeiro-acesso");
  if (await sessaoAtual()) redirect("/");
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold text-azul">Entrar no sistema</h1>
      {(await searchParams).aviso === "restaurado" && <p role="status" className="mb-4 rounded-lg bg-verde-claro p-3 text-azul">Cópia restaurada. Entre com o mesmo e-mail e senha de antes.</p>}
      <FormLogin />
      <p className="mt-6 text-sm text-suave">Esqueceu a senha? Peça ao administrador para redefinir.</p>
    </>
  );
}
