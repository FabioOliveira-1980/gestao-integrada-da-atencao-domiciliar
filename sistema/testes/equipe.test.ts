import { PGlite } from "@electric-sql/pglite";
import { desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, expect, test } from "vitest";
import type { Banco } from "@/db";
import * as schema from "@/db/schema";
import { acharCadastro, EQUIPE, validar } from "@/lib/cadastros";
import { dataValida, horas, hoje, segundaDaSemana, sobrepoe, somarDias } from "@/lib/datas";
import { pode } from "@/lib/permissoes";
import { escalaDaSemana, excluir, listar, obter, opcoesDeProfissionais, resumoDaEquipe, resumoDoProfissional, salvar } from "@/servicos/cadastros";

const cad = (s: string) => acharCadastro(s)!;
const autor = { id: "00000000-0000-4000-8000-000000000001", nome: "Supervisão Teste" };
const pessoa = { nome: "José Conceição", categoria: "Enfermagem", registro: null, area: null, email: null, telefone: null, cargaHoraria: 30, ativo: true };
let db: Banco, id: string;

beforeAll(async () => {
  const d = drizzle(new PGlite(), { schema });
  await migrate(d, { migrationsFolder: "drizzle" });
  db = d as unknown as Banco;
});
beforeEach(async () => {
  for (const t of [schema.escalas, schema.reunioes, schema.capacitacoes, schema.ocorrencias, schema.planos, schema.profissionais]) await db.delete(t);
  id = await salvar(db, autor, cad("profissionais"), null, pessoa);
});
const turno = (data: string, inicio: string, fim: string) => ({ profissionalId: id, data, inicio, fim, atividade: "Plantão", local: null });
const capacitacao = (data: string, situacao: string) =>
  ({ titulo: "Curativos", data, cargaHoraria: 1.5, instrutor: null, situacao, conteudo: null, participantes: [id] });

test("datas: semana, virada de ano e datas impossíveis", () => {
  expect(segundaDaSemana("2027-01-01")).toBe("2026-12-28");
  expect(segundaDaSemana("2027-01-03")).toBe("2026-12-28");
  expect(segundaDaSemana("2027-01-04")).toBe("2027-01-04");
  expect(somarDias("2028-02-28", 1)).toBe("2028-02-29");
  expect(dataValida("2027-02-30")).toBe(false);
  expect(dataValida("2027-13-01")).toBe(false);
  expect(hoje(new Date("2027-01-02T01:00:00Z"))).toBe("2027-01-01");
});

test("turnos noturnos atravessam a meia-noite", () => {
  const noite = { data: "2027-01-04", inicio: "19:00", fim: "07:00" };
  expect(horas(noite)).toBe(12);
  expect(horas({ ...noite, fim: "19:00" })).toBe(24);
  expect(sobrepoe(noite, { data: "2027-01-05", inicio: "06:00", fim: "12:00" })).toBe(true);
  expect(sobrepoe(noite, { data: "2027-01-05", inicio: "07:00", fim: "12:00" })).toBe(false);
});

test("validação de cada cadastro", () => {
  for (const c of EQUIPE) expect(validar(c, {}).success).toBe(false);
  const ok = validar(cad("profissionais"), { ...pessoa, registro: "", email: "", telefone: "", area: "", cargaHoraria: "30" });
  expect(ok.data).toEqual(pessoa);
  expect(validar(cad("profissionais"), { ...pessoa, categoria: "Inventada" }).success).toBe(false);
  expect(validar(cad("profissionais"), { ...pessoa, cargaHoraria: "" }).success).toBe(false);
  expect(validar(cad("profissionais"), { ...pessoa, cargaHoraria: "30.5" }).success).toBe(false);
  expect(validar(cad("capacitacoes"), { ...capacitacao("2027-01-05", "Realizada"), cargaHoraria: "1,5" }).data?.cargaHoraria).toBe(1.5);
  expect(validar(cad("escalas"), turno("2027-02-30", "07:00", "13:00")).success).toBe(false);
});

test("escala recusa conflito, inclusive com turno da véspera, e aceita turno encostado", async () => {
  await salvar(db, autor, cad("escalas"), null, turno("2027-01-04", "19:00", "07:00"));
  await expect(salvar(db, autor, cad("escalas"), null, turno("2027-01-05", "06:00", "12:00"))).rejects.toThrow("já tem turno");
  const b = await salvar(db, autor, cad("escalas"), null, turno("2027-01-05", "07:00", "12:00"));
  await salvar(db, autor, cad("escalas"), b, turno("2027-01-05", "07:00", "13:00"));
  await expect(salvar(db, autor, cad("escalas"), b, turno("2027-01-04", "20:00", "22:00"))).rejects.toThrow("já tem turno");
  expect(await escalaDaSemana(db, "2027-01-04")).toHaveLength(2);
});

test("repetição semanal é tudo ou nada", async () => {
  await salvar(db, autor, cad("escalas"), null, turno("2027-01-18", "08:00", "12:00"));
  await expect(salvar(db, autor, cad("escalas"), null, turno("2027-01-04", "08:00", "12:00"), 4)).rejects.toThrow("18/01/2027");
  expect((await listar(db, cad("escalas"))).total).toBe(1);
  await salvar(db, autor, cad("escalas"), null, turno("2027-01-05", "08:00", "12:00"), 4);
  expect((await listar(db, cad("escalas"))).linhas.map((l) => l.data)).toContain("2027-01-26");
});

test("participantes são gravados, trocados e removidos", async () => {
  const c = cad("reunioes");
  const outra = await salvar(db, autor, cad("profissionais"), null, { ...pessoa, nome: "Ana" });
  const base = { titulo: "Equipe", data: "2027-01-05", hora: null, local: null, pauta: null, registro: null };
  const r = await salvar(db, autor, c, null, { ...base, participantes: [id, outra] });
  expect((await obter(db, c, r))?.participantes).toHaveLength(2);
  await salvar(db, autor, c, r, { ...base, participantes: [outra] });
  expect((await obter(db, c, r))?.participantes).toEqual([outra]);
  await expect(salvar(db, autor, c, r, { ...base, participantes: [autor.id] })).rejects.toThrow("não existe mais");
  await excluir(db, autor, c, r);
  expect(await obter(db, c, r)).toBeNull();
});

test("profissional com histórico não é excluído; sem histórico, é", async () => {
  await salvar(db, autor, cad("escalas"), null, turno("2027-01-04", "08:00", "12:00"));
  await expect(excluir(db, autor, cad("profissionais"), id)).rejects.toThrow("preservar o histórico");
  await db.delete(schema.escalas);
  await excluir(db, autor, cad("profissionais"), id);
  expect((await listar(db, cad("profissionais"))).total).toBe(0);
});

test("busca ignora acentos e trata % como texto; filtros combinam", async () => {
  const c = cad("profissionais");
  expect((await listar(db, c, { q: "jose conceicao" })).total).toBe(1);
  expect((await listar(db, c, { q: "JOSÉ" })).total).toBe(1);
  expect((await listar(db, c, { q: "%" })).total).toBe(0);
  expect((await listar(db, c, { q: "jose", filtro: "Medicina" })).total).toBe(0);
  const o = { titulo: "Pneu furado", data: "2027-01-05", tipo: "Transporte", situacao: "Aberta", profissionalId: id, descricao: "x", providencias: null };
  await salvar(db, autor, cad("ocorrencias"), null, o);
  await salvar(db, autor, cad("ocorrencias"), null, { ...o, profissionalId: null, situacao: "Resolvida" });
  expect((await listar(db, cad("ocorrencias"), { q: "jose" })).linhas[0]).toMatchObject({ profissional: "José Conceição" });
  expect((await listar(db, cad("ocorrencias"), { de: "2027-01-06" })).total).toBe(0);
  expect((await resumoDaEquipe(db, "2027-01-05")).ocorrenciasPendentes).toBe(1);
});

test("inativo some das opções, mas continua nos registros antigos", async () => {
  await salvar(db, autor, cad("profissionais"), id, { ...pessoa, ativo: false });
  expect(await opcoesDeProfissionais(db)).toHaveLength(0);
  expect(await opcoesDeProfissionais(db, [id])).toHaveLength(1);
});

test("resumo conta só capacitação realizada e já ocorrida", async () => {
  const c = cad("capacitacoes");
  await salvar(db, autor, c, null, capacitacao("2027-01-05", "Realizada"));
  await salvar(db, autor, c, null, capacitacao("2027-01-06", "Cancelada"));
  await salvar(db, autor, c, null, capacitacao("2026-12-30", "Realizada"));
  await salvar(db, autor, c, null, capacitacao("2027-03-01", "Realizada"));
  expect((await resumoDoProfissional(db, id, "2027-01-10")).capacitacoes).toBe(0); // inscrito ainda não é presente
  await db.update(schema.capacitacaoParticipantes).set({ presente: true });
  expect(await resumoDoProfissional(db, id, "2027-01-10")).toEqual({ reunioes: 0, capacitacoes: 1, horas: 1.5 });
});

test("auditoria mostra o que mudou, sem copiar textos longos", async () => {
  const c = cad("ocorrencias");
  const o = { titulo: "Atraso", data: "2027-01-05", tipo: "Transporte", situacao: "Aberta", profissionalId: null, descricao: "texto-longo-1", providencias: null };
  const r = await salvar(db, autor, c, null, o);
  await salvar(db, autor, c, r, { ...o, situacao: "Resolvida", descricao: "texto-longo-2" });
  const [a] = await db.select().from(schema.auditoria).orderBy(desc(schema.auditoria.em)).limit(1);
  expect(a.detalhes).toEqual({ registro: "Atraso", mudou: { "Situação": { de: "Aberta", para: "Resolvida" }, "O que aconteceu": "alterado" } });
});

test("ocorrências e planos ficam fora do alcance do perfil Profissional", () => {
  expect(pode("profissional", "equipe")).toBe(true);
  expect(pode("profissional", "equipe", "editar")).toBe(false);
  expect(pode("profissional", "gestaoPessoas")).toBe(false);
  expect(pode("supervisor", "gestaoPessoas", "excluir")).toBe(true);
  expect(pode("gestor", "gestaoPessoas", "editar")).toBe(false);
});
