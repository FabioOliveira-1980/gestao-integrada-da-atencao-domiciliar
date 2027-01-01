"use client";

import { useActionState } from "react";
import {
  acaoCriarUsuario, acaoEditarUsuario, acaoEntrar, acaoPrimeiroAcesso, acaoRedefinirSenha, acaoTrocarSenha,
} from "@/app/acoes";
import { NOME_PERFIL, PERFIS, type Perfil } from "@/lib/permissoes";
import type { Estado } from "@/lib/validacao";

function Campo({ nome, rotulo, estado, ajuda, ...resto }: {
  nome: string; rotulo: string; estado: Estado; ajuda?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const erro = estado.campos?.[nome]?.[0];
  return (
    <div>
      <label htmlFor={nome} className="font-medium">{rotulo}</label>
      <input
        id={nome} name={nome} className="campo" aria-invalid={!!erro}
        aria-describedby={erro || ajuda ? `${nome}-info` : undefined}
        {...resto} defaultValue={estado.valores?.[nome] ?? resto.defaultValue}
      />
      {(erro || ajuda) && (
        <p id={`${nome}-info`} className={`mt-1 text-sm ${erro ? "text-red-700" : "text-suave"}`}>{erro ?? ajuda}</p>
      )}
    </div>
  );
}

function CampoPerfil({ estado, padrao }: { estado: Estado; padrao?: Perfil }) {
  const valor = estado.valores?.perfil ?? padrao ?? "";
  const erro = estado.campos?.perfil?.[0];
  return (
    <div>
      <label htmlFor="perfil" className="font-medium">Perfil de acesso</label>
      <select key={valor} id="perfil" name="perfil" defaultValue={valor} className="campo" aria-invalid={!!erro}>
        <option value="" disabled>Escolha…</option>
        {PERFIS.map((p) => <option key={p} value={p}>{NOME_PERFIL[p]}</option>)}
      </select>
      {erro && <p className="mt-1 text-sm text-red-700">{erro}</p>}
    </div>
  );
}

function Aviso({ estado }: { estado: Estado }) {
  return (
    <div aria-live="polite">
      {estado.erro && <p className="rounded-lg bg-red-50 p-3 text-red-800">{estado.erro}</p>}
      {estado.ok && <p className="rounded-lg bg-verde-claro p-3 text-azul">{estado.ok}</p>}
    </div>
  );
}

const SENHA = "Use pelo menos 10 caracteres.";

export function FormLogin() {
  const [estado, acao, enviando] = useActionState(acaoEntrar, {});
  return (
    <form action={acao} className="space-y-4" noValidate>
      <Aviso estado={estado} />
      <Campo nome="email" rotulo="E-mail" type="email" autoComplete="username" estado={estado} />
      <Campo nome="senha" rotulo="Senha" type="password" autoComplete="current-password" estado={estado} />
      <button className="botao w-full" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}

export function FormPrimeiroAcesso({ pedirCodigo }: { pedirCodigo: boolean }) {
  const [estado, acao, enviando] = useActionState(acaoPrimeiroAcesso, {});
  return (
    <form action={acao} className="space-y-4" noValidate>
      <Aviso estado={estado} />
      <Campo nome="nome" rotulo="Nome completo" autoComplete="name" estado={estado} />
      <Campo nome="email" rotulo="E-mail" type="email" autoComplete="username" estado={estado} />
      <Campo nome="senha" rotulo="Senha" type="password" autoComplete="new-password" ajuda={SENHA} estado={estado} />
      <Campo nome="confirmacao" rotulo="Repita a senha" type="password" autoComplete="new-password" estado={estado} />
      {pedirCodigo && <Campo nome="codigo" rotulo="Código de instalação" type="password" autoComplete="off" estado={estado} />}
      <button className="botao w-full" disabled={enviando}>{enviando ? "Criando…" : "Criar administrador"}</button>
    </form>
  );
}

export function FormTrocarSenha() {
  const [estado, acao, enviando] = useActionState(acaoTrocarSenha, {});
  return (
    <form action={acao} className="space-y-4" noValidate>
      <Aviso estado={estado} />
      <Campo nome="atual" rotulo="Senha atual" type="password" autoComplete="current-password" estado={estado} />
      <Campo nome="senha" rotulo="Nova senha" type="password" autoComplete="new-password" ajuda={SENHA} estado={estado} />
      <Campo nome="confirmacao" rotulo="Repita a nova senha" type="password" autoComplete="new-password" estado={estado} />
      <button className="botao w-full" disabled={enviando}>{enviando ? "Salvando…" : "Salvar nova senha"}</button>
    </form>
  );
}

export function FormNovoUsuario() {
  const [estado, acao, enviando] = useActionState(acaoCriarUsuario, {});
  return (
    <form action={acao} className="space-y-4" noValidate>
      <Aviso estado={estado} />
      <Campo nome="nome" rotulo="Nome completo" autoComplete="off" estado={estado} />
      <Campo nome="email" rotulo="E-mail institucional" type="email" autoComplete="off" estado={estado} />
      <CampoPerfil estado={estado} />
      <Campo nome="senha" rotulo="Senha provisória" type="password" autoComplete="new-password"
        ajuda={`${SENHA} A pessoa escolhe outra ao entrar.`} estado={estado} />
      <button className="botao w-full" disabled={enviando}>{enviando ? "Cadastrando…" : "Cadastrar usuário"}</button>
    </form>
  );
}

export function FormEditarUsuario({ usuario }: { usuario: { id: string; nome: string; perfil: Perfil; ativo: boolean } }) {
  const [estado, acao, enviando] = useActionState(acaoEditarUsuario, {});
  return (
    <form action={acao} className="space-y-4" noValidate>
      <Aviso estado={estado} />
      <input type="hidden" name="id" value={usuario.id} />
      <Campo nome="nome" rotulo="Nome completo" defaultValue={usuario.nome} estado={estado} />
      <CampoPerfil estado={estado} padrao={usuario.perfil} />
      <label className="flex min-h-11 items-center gap-3">
        <input key={String(usuario.ativo)} type="checkbox" name="ativo" defaultChecked={usuario.ativo} className="size-5 accent-verde" />
        Usuário ativo (pode entrar no sistema)
      </label>
      <button className="botao" disabled={enviando}>{enviando ? "Salvando…" : "Salvar alterações"}</button>
    </form>
  );
}

export function FormRedefinirSenha({ id }: { id: string }) {
  const [estado, acao, enviando] = useActionState(acaoRedefinirSenha, {});
  return (
    <form action={acao} className="space-y-4" noValidate>
      <Aviso estado={estado} />
      <input type="hidden" name="id" value={id} />
      <Campo nome="senha" rotulo="Nova senha provisória" type="password" autoComplete="new-password" ajuda={SENHA} estado={estado} />
      <button className="botao-claro" disabled={enviando}>{enviando ? "Redefinindo…" : "Redefinir senha"}</button>
    </form>
  );
}
