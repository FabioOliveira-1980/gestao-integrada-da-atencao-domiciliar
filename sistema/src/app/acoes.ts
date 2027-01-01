"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { obterBanco } from "@/db";
import { codigoValido } from "@/lib/instalacao";
import { anotarFalha, AVISO_LIMITE, bloqueado, origemDoPedido } from "@/lib/limite";
import { COOKIE, exigirPermissao, iniciarSessao, sessaoAtual } from "@/lib/sessao";
import {
  esquemaEdicao, esquemaLogin, esquemaPrimeiroAcesso, esquemaRedefinir, esquemaTrocaSenha, esquemaUsuario,
  falhaDeValidacao, valoresDigitados, type Estado,
} from "@/lib/validacao";
import {
  atualizarUsuario, autenticar, criarPrimeiroAdministrador, criarUsuario, ErroDeRegra, fecharSessao,
  redefinirSenha, registrar, trocarPropriaSenha,
} from "@/servicos/usuarios";

/** Regras de negócio viram mensagem na tela; qualquer outra falha segue para a tela de erro. */
async function tentar(dados: FormData, fn: () => Promise<unknown>): Promise<Estado | null> {
  try {
    await fn();
    return null;
  } catch (e) {
    if (e instanceof ErroDeRegra) return { erro: e.message, valores: valoresDigitados(dados) };
    throw e;
  }
}

export async function acaoPrimeiroAcesso(_: Estado, dados: FormData): Promise<Estado> {
  const r = esquemaPrimeiroAcesso.safeParse(Object.fromEntries(dados));
  if (!r.success) return falhaDeValidacao(r.error, dados);
  const origem = await origemDoPedido();
  if (bloqueado(origem)) return { erro: AVISO_LIMITE, valores: valoresDigitados(dados) };
  if (!codigoValido(String(dados.get("codigo") ?? ""))) {
    anotarFalha(origem);
    return { erro: "Código de instalação inválido ou não configurado no servidor.", valores: valoresDigitados(dados) };
  }
  const db = await obterBanco();
  let id = "";
  const falha = await tentar(dados, async () => { id = (await criarPrimeiroAdministrador(db, r.data)).id; });
  if (falha) return falha;
  await iniciarSessao(id);
  redirect("/");
}

export async function acaoEntrar(_: Estado, dados: FormData): Promise<Estado> {
  const r = esquemaLogin.safeParse(Object.fromEntries(dados));
  if (!r.success) return falhaDeValidacao(r.error, dados);
  const origem = await origemDoPedido();
  if (bloqueado(origem)) return { erro: AVISO_LIMITE, valores: valoresDigitados(dados) };
  const u = await autenticar(await obterBanco(), r.data.email, r.data.senha);
  if (!u) {
    anotarFalha(origem);
    return {
      erro: "E-mail ou senha incorretos. Após cinco erros, o acesso fica bloqueado por 15 minutos.",
      valores: valoresDigitados(dados),
    };
  }
  await iniciarSessao(u.id);
  redirect(u.trocarSenha ? "/trocar-senha" : "/");
}

export async function acaoSair() {
  const db = await obterBanco();
  const s = await sessaoAtual();
  const c = await cookies();
  const token = c.get(COOKIE)?.value;
  if (token) await fecharSessao(db, token);
  if (s) await registrar(db, s, "saiu", "sessão");
  c.delete(COOKIE);
  redirect("/login");
}

export async function acaoTrocarSenha(_: Estado, dados: FormData): Promise<Estado> {
  const s = await sessaoAtual();
  if (!s) redirect("/login");
  const r = esquemaTrocaSenha.safeParse(Object.fromEntries(dados));
  if (!r.success) return falhaDeValidacao(r.error, dados);
  const db = await obterBanco();
  const falha = await tentar(dados, () => trocarPropriaSenha(db, s, r.data.atual, r.data.senha));
  if (falha) return falha;
  await iniciarSessao(s.id);
  redirect("/");
}

export async function acaoCriarUsuario(_: Estado, dados: FormData): Promise<Estado> {
  const s = await exigirPermissao("usuarios", "editar");
  const r = esquemaUsuario.safeParse(Object.fromEntries(dados));
  if (!r.success) return falhaDeValidacao(r.error, dados);
  const db = await obterBanco();
  const falha = await tentar(dados, () => criarUsuario(db, s, r.data));
  if (falha) return falha;
  revalidatePath("/configuracoes/usuarios");
  return { ok: `${r.data.nome} já pode entrar com a senha provisória.` };
}

export async function acaoEditarUsuario(_: Estado, dados: FormData): Promise<Estado> {
  const s = await exigirPermissao("usuarios", "editar");
  const r = esquemaEdicao.safeParse({ ...Object.fromEntries(dados), ativo: dados.get("ativo") === "on" });
  if (!r.success) return falhaDeValidacao(r.error, dados);
  const db = await obterBanco();
  const falha = await tentar(dados, () => atualizarUsuario(db, s, r.data));
  if (falha) return falha;
  revalidatePath("/", "layout");
  return { ok: "Alterações salvas." };
}

export async function acaoRedefinirSenha(_: Estado, dados: FormData): Promise<Estado> {
  const s = await exigirPermissao("usuarios", "editar");
  const r = esquemaRedefinir.safeParse(Object.fromEntries(dados));
  if (!r.success) return falhaDeValidacao(r.error, dados);
  const db = await obterBanco();
  const falha = await tentar(dados, () => redefinirSenha(db, s, r.data.id, r.data.senha));
  return falha ?? { ok: "Senha redefinida. A pessoa vai escolher outra ao entrar." };
}
