import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FormTrocarSenha } from "@/componentes/formularios";
import { sessaoAtual } from "@/lib/sessao";

export const metadata: Metadata = { title: "Trocar senha" };

export default async function PaginaTrocarSenha() {
  const s = await sessaoAtual();
  if (!s) redirect("/login");
  return (
    <>
      <h1 className="text-2xl font-semibold text-azul">Trocar senha</h1>
      <p className="mb-6 mt-2 text-suave">
        {s.trocarSenha ? "Sua senha é provisória. Escolha uma senha só sua para continuar." : "As outras sessões abertas com a sua conta serão encerradas."}
      </p>
      <FormTrocarSenha />
      {!s.trocarSenha && <Link href="/" className="mt-5 inline-block text-verde underline">Voltar ao painel</Link>}
    </>
  );
}
