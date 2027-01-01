import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { FormPrimeiroAcesso } from "@/componentes/formularios";
import { RestaurarCopia } from "@/componentes/sistema";
import { obterBanco } from "@/db";
import { pedeCodigo } from "@/lib/instalacao";
import { existeUsuario } from "@/servicos/usuarios";

export const metadata: Metadata = { title: "Primeiro acesso" };

export default async function PaginaPrimeiroAcesso() {
  await connection();
  if (await existeUsuario(await obterBanco())) redirect("/login");
  return (
    <>
      <h1 className="text-2xl font-semibold text-azul">Primeiro acesso</h1>
      <p className="mb-6 mt-2 text-suave">Crie a conta do administrador. Ela cadastra as outras pessoas da equipe.</p>
      <FormPrimeiroAcesso pedirCodigo={pedeCodigo()} />
      <RestaurarCopia pedirCodigo={pedeCodigo()} />
    </>
  );
}
