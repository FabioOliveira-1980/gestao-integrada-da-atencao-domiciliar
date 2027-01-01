import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, gt, lt, ne, sql } from "drizzle-orm";
import type { Banco } from "@/db";
import { auditoria, sessoes, usuarios } from "@/db/schema";
import type { Perfil } from "@/lib/permissoes";
import { conferirSenha, gerarHash } from "@/lib/senha";

export const DURACAO_SESSAO_MS = 8 * 60 * 60 * 1000;
export const INATIVIDADE_MS = 60 * 60 * 1000;
const MAX_FALHAS = 5;
const BLOQUEIO_MS = 15 * 60 * 1000;

export class ErroDeRegra extends Error {}

export type Autor = { id: string; nome: string };
type Conexao = Pick<Banco, "insert">;

export async function registrar(
  db: Conexao,
  autor: Autor | null,
  acao: string,
  entidade: string,
  entidadeId?: string,
  detalhes?: Record<string, unknown>,
) {
  await db.insert(auditoria).values({
    usuarioId: autor?.id, usuarioNome: autor?.nome ?? "Não identificado", acao, entidade, entidadeId, detalhes,
  });
}

const resumo = (token: string) => createHash("sha256").update(token).digest("hex");

// Serializa operações que dependem de contar administradores.
const travar = (tx: Pick<Banco, "execute">) => tx.execute(sql`select pg_advisory_xact_lock(7201)`);

export async function existeUsuario(db: Banco) {
  return (await db.select({ id: usuarios.id }).from(usuarios).limit(1)).length > 0;
}

export async function criarPrimeiroAdministrador(db: Banco, d: { nome: string; email: string; senha: string }) {
  const senhaHash = await gerarHash(d.senha);
  return db.transaction(async (tx) => {
    await travar(tx);
    const [{ total }] = await tx.select({ total: count() }).from(usuarios);
    if (total > 0) throw new ErroDeRegra("O primeiro acesso já foi configurado. Entre com seu usuário.");
    const [u] = await tx.insert(usuarios)
      .values({ nome: d.nome, email: d.email, senhaHash, perfil: "administrador" }).returning();
    await registrar(tx, u, "criou", "usuário", u.id, { nome: u.nome, perfil: u.perfil, primeiroAcesso: true });
    return u;
  });
}

export async function criarUsuario(
  db: Banco, autor: Autor, d: { nome: string; email: string; senha: string; perfil: Perfil },
) {
  const senhaHash = await gerarHash(d.senha);
  return db.transaction(async (tx) => {
    const [u] = await tx.insert(usuarios)
      .values({ nome: d.nome, email: d.email, senhaHash, perfil: d.perfil, trocarSenha: true })
      .onConflictDoNothing({ target: usuarios.email }).returning();
    if (!u) throw new ErroDeRegra("Já existe um usuário com esse e-mail.");
    await registrar(tx, autor, "criou", "usuário", u.id, { nome: u.nome, perfil: u.perfil });
    return u;
  });
}

export async function atualizarUsuario(
  db: Banco, autor: Autor, d: { id: string; nome: string; perfil: Perfil; ativo: boolean },
) {
  await db.transaction(async (tx) => {
    await travar(tx);
    const [antes] = await tx.select().from(usuarios).where(eq(usuarios.id, d.id));
    if (!antes) throw new ErroDeRegra("Usuário não encontrado.");
    if (antes.perfil === "administrador" && antes.ativo && (d.perfil !== "administrador" || !d.ativo)) {
      const [{ total }] = await tx.select({ total: count() }).from(usuarios)
        .where(and(eq(usuarios.perfil, "administrador"), eq(usuarios.ativo, true), ne(usuarios.id, d.id)));
      if (total === 0) throw new ErroDeRegra("O sistema precisa de pelo menos um administrador ativo.");
    }
    await tx.update(usuarios)
      .set({ nome: d.nome, perfil: d.perfil, ativo: d.ativo, atualizadoEm: new Date() })
      .where(eq(usuarios.id, d.id));
    if (!d.ativo) await tx.delete(sessoes).where(eq(sessoes.usuarioId, d.id));
    await registrar(tx, autor, "alterou", "usuário", d.id, {
      antes: { nome: antes.nome, perfil: antes.perfil, ativo: antes.ativo },
      depois: { nome: d.nome, perfil: d.perfil, ativo: d.ativo },
    });
  });
}

/** Redefinição feita pelo administrador: a pessoa troca a senha ao entrar. */
export async function redefinirSenha(db: Banco, autor: Autor, id: string, senha: string) {
  const senhaHash = await gerarHash(senha);
  await db.transaction(async (tx) => {
    const [u] = await tx.update(usuarios)
      .set({ senhaHash, trocarSenha: true, falhasLogin: 0, bloqueadoAte: null, atualizadoEm: new Date() })
      .where(eq(usuarios.id, id)).returning({ nome: usuarios.nome });
    if (!u) throw new ErroDeRegra("Usuário não encontrado.");
    await tx.delete(sessoes).where(eq(sessoes.usuarioId, id));
    await registrar(tx, autor, "redefiniu a senha", "usuário", id, { nome: u.nome });
  });
}

export async function trocarPropriaSenha(db: Banco, autor: Autor, atual: string, nova: string) {
  const [u] = await db.select().from(usuarios).where(eq(usuarios.id, autor.id));
  if (!u || !(await conferirSenha(atual, u.senhaHash))) throw new ErroDeRegra("A senha atual está incorreta.");
  const senhaHash = await gerarHash(nova);
  await db.transaction(async (tx) => {
    await tx.update(usuarios).set({ senhaHash, trocarSenha: false, atualizadoEm: new Date() })
      .where(eq(usuarios.id, autor.id));
    await tx.delete(sessoes).where(eq(sessoes.usuarioId, autor.id));
    await registrar(tx, autor, "trocou a senha", "usuário", autor.id);
  });
}

let hashFicticio: Promise<string> | undefined;

/** Devolve o usuário ou null. A mensagem ao usuário é sempre a mesma, para não revelar quais e-mails existem. */
export async function autenticar(db: Banco, email: string, senha: string, agora = new Date()) {
  const [u] = await db.select().from(usuarios).where(eq(usuarios.email, email));
  // Calcula o hash mesmo sem usuário, para o tempo de resposta não denunciar o e-mail.
  const confere = await conferirSenha(senha, u?.senhaHash ?? (await (hashFicticio ??= gerarHash("inexistente"))));
  if (!u) {
    await registrar(db, null, "falhou ao entrar", "sessão");
    return null;
  }
  if (!u.ativo || (u.bloqueadoAte && u.bloqueadoAte > agora)) {
    await registrar(db, u, "tentou entrar (inativo ou bloqueado)", "sessão");
    return null;
  }
  if (!confere) {
    const [{ falhas }] = await db.update(usuarios).set({ falhasLogin: sql`${usuarios.falhasLogin} + 1` })
      .where(eq(usuarios.id, u.id)).returning({ falhas: usuarios.falhasLogin });
    if (falhas >= MAX_FALHAS) {
      await db.update(usuarios).set({ falhasLogin: 0, bloqueadoAte: new Date(agora.getTime() + BLOQUEIO_MS) })
        .where(eq(usuarios.id, u.id));
    }
    await registrar(db, u, falhas >= MAX_FALHAS ? "foi bloqueado por tentativas" : "falhou ao entrar", "sessão");
    return null;
  }
  await db.update(usuarios).set({ falhasLogin: 0, bloqueadoAte: null }).where(eq(usuarios.id, u.id));
  await registrar(db, u, "entrou", "sessão");
  return u;
}

export async function abrirSessao(db: Banco, usuarioId: string, agora = new Date()) {
  const token = randomBytes(32).toString("base64url");
  const expiraEm = new Date(agora.getTime() + DURACAO_SESSAO_MS);
  await db.delete(sessoes).where(lt(sessoes.expiraEm, agora));
  await db.insert(sessoes).values({ tokenHash: resumo(token), usuarioId, expiraEm, ultimoUso: agora });
  return { token, expiraEm };
}

export async function lerSessao(db: Banco, token: string, agora = new Date()) {
  const [s] = await db
    .select({
      id: usuarios.id, nome: usuarios.nome, email: usuarios.email, perfil: usuarios.perfil,
      trocarSenha: usuarios.trocarSenha, ultimoUso: sessoes.ultimoUso,
    })
    .from(sessoes).innerJoin(usuarios, eq(usuarios.id, sessoes.usuarioId))
    .where(and(
      eq(sessoes.tokenHash, resumo(token)), eq(usuarios.ativo, true), gt(sessoes.expiraEm, agora),
      gt(sessoes.ultimoUso, new Date(agora.getTime() - INATIVIDADE_MS)),
    ));
  if (!s) return null;
  if (agora.getTime() - s.ultimoUso.getTime() > 60_000) {
    await db.update(sessoes).set({ ultimoUso: agora }).where(eq(sessoes.tokenHash, resumo(token)));
  }
  return s;
}

export async function fecharSessao(db: Banco, token: string) {
  await db.delete(sessoes).where(eq(sessoes.tokenHash, resumo(token)));
}
