import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { eq, getTableName, is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, expect, test } from "vitest";
import type { Banco } from "@/db";
import * as schema from "@/db/schema";
import { acharCadastro } from "@/lib/cadastros";
import { abrirCopia, ACAO_COPIA, copiaAtrasada, gerarCopia, restaurarCopia, TABELAS_DA_COPIA, ultimasCopias, VERSAO_DO_BANCO } from "@/servicos/backup";
import { copiarSePreciso } from "@/servicos/backup-automatico";
import { salvar } from "@/servicos/cadastros";
import { criarDeModelo } from "@/servicos/documentos";
import { salvarPresenca } from "@/servicos/educacao";
import { criarPlano } from "@/servicos/planos";
import { criarProjeto } from "@/servicos/projetos";
import { autenticar, criarPrimeiroAdministrador, registrar } from "@/servicos/usuarios";

const SENHA = "senha-de-teste-1", COPIA = "senha-da-copia";
const novoBanco = async () => {
  const d = drizzle(new PGlite(), { schema });
  await migrate(d, { migrationsFolder: "drizzle" });
  return d as unknown as Banco;
};
const tudo = async (db: Banco) => Object.fromEntries(await Promise.all(TABELAS_DA_COPIA.map(async (x) => [getTableName(x), (await db.select().from(x)).map((l) => JSON.stringify(l)).sort()])));
let db: Banco, vazio: Banco, admin: typeof schema.usuarios.$inferSelect;

beforeAll(async () => {
  [db, vazio] = await Promise.all([novoBanco(), novoBanco()]);
  admin = await criarPrimeiroAdministrador(db, { nome: "Admin Teste", email: "admin@exemplo.test", senha: SENHA });
  const cad = (s: string) => acharCadastro(s)!;
  const p = await salvar(db, admin, cad("profissionais"), null, { nome: "Ana", categoria: "Enfermagem", registro: null, area: null, email: null, telefone: null, cargaHoraria: 30, ativo: true });
  const c = await salvar(db, admin, cad("capacitacoes"), null, { titulo: "Curativos", data: "2027-01-02", cargaHoraria: 1.5, instrutor: null, situacao: "Programada", conteudo: "ação, ç, “aspas”\n\\linha", participantes: [p] });
  await salvarPresenca(db, admin, c, { presentes: [p], externos: 0 }, "2027-01-10");
  await salvar(db, admin, cad("judiciais"), null, { recebidaEm: "2027-01-02", orgao: "Vara", servicos: "Visitas", prazo: "2027-01-20", situacao: "Nova demanda", profissionalId: p, concluidaEm: null, observacoes: null });
  await criarDeModelo(db, admin, "texto");
  await criarPlano(db, admin, "prazos", await criarProjeto(db, admin, "Atenção domiciliar", "protocolo"));
});

test("toda tabela entra na cópia, menos as sessões", () => {
  const todas = Object.values(schema).filter((x) => is(x, PgTable)).map((x) => getTableName(x as PgTable));
  expect(TABELAS_DA_COPIA.map(getTableName).sort()).toEqual(todas.filter((n) => n !== "sessoes").sort());
});

test("cópia protegida volta idêntica em um sistema vazio, e a senha de acesso continua valendo", async () => {
  const antes = await tudo(db);
  const arquivo = await gerarCopia(db, COPIA);
  expect(arquivo.includes("admin@exemplo.test")).toBe(false);
  await expect(abrirCopia(arquivo, "senha-errada")).rejects.toThrow("incorreta");
  await expect(abrirCopia(arquivo, "")).rejects.toThrow("protegida");
  const estragado = Buffer.from(arquivo); estragado[estragado.length - 5] ^= 1;
  await expect(abrirCopia(estragado, COPIA)).rejects.toThrow("danificado");

  const copia = await abrirCopia(arquivo, COPIA);
  // Falha no meio do caminho desfaz tudo.
  const ruim = structuredClone(copia); ruim.tabelas.planos_acao[0].projetoId = admin.id;
  await expect(restaurarCopia(vazio, ruim)).rejects.toThrow();
  expect(await vazio.select().from(schema.usuarios)).toHaveLength(0);

  expect(await restaurarCopia(vazio, copia)).toBe(Object.values(antes).flat().length);
  await vazio.select().from(schema.auditoria).where(eq(schema.auditoria.acao, "restaurou cópia de segurança")).then((l) => expect(l).toHaveLength(1));
  const depois = await tudo(vazio);
  expect(depois.auditoria).toHaveLength(antes.auditoria.length + 1);
  expect({ ...depois, auditoria: 0 }).toEqual({ ...antes, auditoria: 0 });
  expect(await autenticar(vazio, "admin@exemplo.test", SENHA)).not.toBeNull();
  await expect(restaurarCopia(vazio, copia)).rejects.toThrow("já tem dados");
  // A numeração das demandas continua de onde parou.
  const id = await salvar(vazio, admin, acharCadastro("judiciais")!, null, { recebidaEm: "2027-01-03", orgao: "Vara", servicos: "x", prazo: null, situacao: "Nova demanda", profissionalId: null, concluidaEm: null, observacoes: null });
  expect((await vazio.select().from(schema.demandas).where(eq(schema.demandas.id, id)))[0].codigo).toMatch(/0*2$/);
});

test("arquivos estranhos e de versão mais nova são recusados", async () => {
  for (const a of ["", "qualquer coisa", "{}\n", '{"formato":"gestao-ad-copia-1","cifra":"nenhuma"}\nxx']) await expect(abrirCopia(Buffer.from(a), "")).rejects.toThrow("não é uma cópia");
  const { gzipSync } = await import("node:zlib");
  const nova = Buffer.concat([Buffer.from('{"formato":"gestao-ad-copia-1","cifra":"nenhuma"}\n'), gzipSync(JSON.stringify({ versao: VERSAO_DO_BANCO + 1, tabelas: { usuarios: [{}] } }))]);
  await expect(abrirCopia(nova, "")).rejects.toThrow("mais nova");
});

test("cópia automática: uma por dia, guarda 30 e não mexe em outros arquivos", async () => {
  const pasta = mkdtempSync(join(tmpdir(), "copias-"));
  process.env.BACKUP_DIR = pasta;
  (globalThis as { __banco?: Promise<Banco> }).__banco = Promise.resolve(db);
  for (let i = 0; i < 31; i++) writeFileSync(join(pasta, `gestao-ad-2020-01-${String(i + 1).padStart(2, "0")}.copia`), "x");
  writeFileSync(join(pasta, "gestao-ad-minha.copia"), "x");
  const nome = await copiarSePreciso();
  expect(nome).toMatch(/^gestao-ad-\d{4}-\d\d-\d\d\.copia$/);
  expect(await copiarSePreciso()).toBeNull();
  const l = readdirSync(pasta);
  expect(l).toHaveLength(31);
  expect(l).toContain("gestao-ad-minha.copia");
  expect(l).toContain(nome);
  expect(l).not.toContain("gestao-ad-2020-01-02.copia");
  expect((await ultimasCopias(db)).automatica?.quem).toBe("Sistema (automático)");
});

test("aviso de cópia atrasada só olha para as cópias baixadas", async () => {
  const daqui = (d: number) => new Date(Date.now() + d * 86_400_000);
  expect([await copiaAtrasada(db), await copiaAtrasada(db, daqui(31))]).toEqual([false, true]);
  await registrar(db, admin, ACAO_COPIA, "sistema");
  expect([await copiaAtrasada(db, daqui(29)), await copiaAtrasada(db, daqui(31))]).toEqual([false, true]);
});
