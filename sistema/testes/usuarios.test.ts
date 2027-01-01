import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, expect, test } from "vitest";
import type { Banco } from "@/db";
import * as schema from "@/db/schema";
import { MODULOS } from "@/lib/modulos";
import { pode } from "@/lib/permissoes";
import {
  abrirSessao, atualizarUsuario, autenticar, criarPrimeiroAdministrador, criarUsuario, DURACAO_SESSAO_MS,
  INATIVIDADE_MS, lerSessao, redefinirSenha, trocarPropriaSenha,
} from "@/servicos/usuarios";

const { auditoria, sessoes, usuarios } = schema;
const SENHA = "senha-de-teste-1";
let db: Banco;
let admin: typeof usuarios.$inferSelect;

beforeAll(async () => {
  const d = drizzle(new PGlite(), { schema });
  await migrate(d, { migrationsFolder: "drizzle" });
  db = d as unknown as Banco;
});
beforeEach(async () => {
  await db.delete(usuarios);
  admin = await criarPrimeiroAdministrador(db, { nome: "Admin Teste", email: "admin@exemplo.test", senha: SENHA });
});
const novo = (perfil: "supervisor" | "administrador" = "supervisor") =>
  criarUsuario(db, admin, { nome: "Pessoa Teste", email: "pessoa@exemplo.test", senha: SENHA, perfil });

test("primeiro acesso só funciona uma vez", async () => {
  await expect(criarPrimeiroAdministrador(db, { nome: "Outro", email: "outro@exemplo.test", senha: SENHA })).rejects.toThrow("já foi configurado");
});

test("login aceita a senha certa e recusa a errada", async () => {
  expect((await autenticar(db, admin.email, SENHA))?.id).toBe(admin.id);
  expect(await autenticar(db, admin.email, "errada")).toBeNull();
  expect(await autenticar(db, "ninguem@exemplo.test", SENHA)).toBeNull();
  expect(admin.senhaHash).not.toContain(SENHA);
});

test("cinco erros bloqueiam por 15 minutos", async () => {
  const t = new Date();
  for (let i = 0; i < 5; i++) await autenticar(db, admin.email, "errada", t);
  expect(await autenticar(db, admin.email, SENHA, t)).toBeNull();
  expect(await autenticar(db, admin.email, SENHA, new Date(t.getTime() + 16 * 60_000))).not.toBeNull();
});

test("sessão expira por tempo total e por inatividade", async () => {
  const t = new Date();
  const { token } = await abrirSessao(db, admin.id, t);
  expect(await lerSessao(db, token, t)).not.toBeNull();
  expect(await lerSessao(db, "token-falso", t)).toBeNull();
  expect(await lerSessao(db, token, new Date(t.getTime() + INATIVIDADE_MS + 1))).toBeNull();
  await db.update(sessoes).set({ ultimoUso: new Date(t.getTime() + DURACAO_SESSAO_MS) });
  expect(await lerSessao(db, token, new Date(t.getTime() + DURACAO_SESSAO_MS + 1))).toBeNull();
});

test("desativar encerra a sessão e impede novo login", async () => {
  const u = await novo();
  const { token } = await abrirSessao(db, u.id);
  await atualizarUsuario(db, admin, { id: u.id, nome: u.nome, perfil: u.perfil, ativo: false });
  expect(await lerSessao(db, token)).toBeNull();
  expect(await autenticar(db, u.email, SENHA)).toBeNull();
});

test("o último administrador ativo não pode ser removido", async () => {
  const d = { id: admin.id, nome: admin.nome, perfil: "leitor" as const, ativo: true };
  await expect(atualizarUsuario(db, admin, d)).rejects.toThrow("pelo menos um administrador");
  await expect(atualizarUsuario(db, admin, { ...d, perfil: "administrador", ativo: false })).rejects.toThrow("pelo menos um administrador");
  await novo("administrador");
  await atualizarUsuario(db, admin, d);
});

test("e-mail repetido é recusado", async () => {
  await novo();
  await expect(novo()).rejects.toThrow("Já existe");
});

test("senha provisória exige troca, e redefinir derruba as sessões", async () => {
  const u = await novo();
  expect(u.trocarSenha).toBe(true);
  await expect(trocarPropriaSenha(db, u, "errada", "outra-senha-123")).rejects.toThrow("incorreta");
  await trocarPropriaSenha(db, u, SENHA, "outra-senha-123");
  expect((await autenticar(db, u.email, "outra-senha-123"))?.trocarSenha).toBe(false);
  const { token } = await abrirSessao(db, u.id);
  await redefinirSenha(db, admin, u.id, "provisoria-123");
  expect(await lerSessao(db, token)).toBeNull();
});

test("auditoria registra alterações, sem senhas, e não pode ser mudada", async () => {
  const u = await novo();
  const [r] = await db.select().from(auditoria).where(eq(auditoria.entidadeId, u.id));
  expect(r).toMatchObject({ acao: "criou", usuarioNome: admin.nome });
  expect(JSON.stringify(await db.select().from(auditoria))).not.toContain(SENHA);
  await expect(db.delete(auditoria)).rejects.toThrow();
  await expect(db.update(auditoria).set({ acao: "x" })).rejects.toThrow();
});

test("permissões por perfil", () => {
  for (const m of MODULOS) {
    expect(pode("administrador", m.recurso, "excluir")).toBe(true);
    expect(pode("leitor", m.recurso)).toBe(true);
    expect(pode("leitor", m.recurso, "editar")).toBe(false);
  }
  expect(pode("profissional", "judiciais")).toBe(false);
  expect(pode("profissional", "auditoria")).toBe(false);
  expect(pode("supervisor", "usuarios")).toBe(false);
  expect(pode("gestor", "indicadores", "editar")).toBe(true);
  expect(pode("gestor", "equipe", "editar")).toBe(false);
});
