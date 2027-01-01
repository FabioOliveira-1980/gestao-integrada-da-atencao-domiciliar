import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { obterBanco } from "@/db";
import { abrirSessao, lerSessao } from "@/servicos/usuarios";
import { pode, type Acao, type Recurso } from "./permissoes";

export const COOKIE = "gestao_ad_sessao";

export const sessaoAtual = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? lerSessao(await obterBanco(), token) : null;
});

export async function iniciarSessao(usuarioId: string) {
  const { token, expiraEm } = await abrirSessao(await obterBanco(), usuarioId);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expiraEm,
  });
}

/** Toda tela e toda ação passam por aqui: esconder um botão não protege nada sozinho. */
export async function exigirPermissao(recurso: Recurso, acao: Acao = "ver") {
  const s = await sessaoAtual();
  if (!s) redirect("/login");
  if (s.trocarSenha) redirect("/trocar-senha");
  if (!pode(s.perfil, recurso, acao)) redirect("/sem-acesso");
  return s;
}
