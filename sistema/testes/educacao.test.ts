import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, expect, test } from "vitest";
import type { Banco } from "@/db";
import * as schema from "@/db/schema";
import { acharCadastro } from "@/lib/cadastros";
import { esquemaAvaliacao, esquemaPresenca, satisfacao, semanasDoMes } from "@/lib/educacao";
import { resumoDoProfissional, salvar } from "@/servicos/cadastros";
import { agenda, arquivoDeParticipacao, ataDaReuniao, educacaoNoAno, listaDePresenca, obterCapacitacao, participacaoPorProfissional, relatorioDaCapacitacao, salvarAvaliacao, salvarPresenca } from "@/servicos/educacao";
import { gerarArquivo } from "@/servicos/exportar";
import { listarAlertas } from "@/servicos/indicadores";

const cad = (s: string) => acharCadastro(s)!;
const autor = { id: "00000000-0000-4000-8000-000000000001", nome: "Supervisão Teste" };
const pessoa = (nome: string) => ({ nome, categoria: "Enfermagem", registro: null, area: null, email: null, telefone: null, cargaHoraria: 30, ativo: true });
const HOJE = "2027-01-15";
const notas = { otimo: 1, bom: 1, regular: 0, ruim: 0, funcionou: null, melhorar: null, aplicacao: null };
let db: Banco, ana: string, bia: string, caio: string;
const capacitacao = (x: object = {}) => ({ titulo: "Curativos", data: "2027-01-10", cargaHoraria: 1.5, instrutor: null, situacao: "Programada", conteudo: null, participantes: [ana, bia], ...x });
const nova = (x: object = {}) => salvar(db, autor, cad("capacitacoes"), null, capacitacao(x));

beforeAll(async () => {
  const d = drizzle(new PGlite(), { schema });
  await migrate(d, { migrationsFolder: "drizzle" });
  db = d as unknown as Banco;
});
beforeEach(async () => {
  for (const t of [schema.reunioes, schema.capacitacoes, schema.profissionais]) await db.delete(t);
  [ana, bia, caio] = [await salvar(db, autor, cad("profissionais"), null, pessoa("Ana")), await salvar(db, autor, cad("profissionais"), null, pessoa("Bia")), await salvar(db, autor, cad("profissionais"), null, pessoa("Caio"))];
});

test("calendário cobre o mês inteiro, de segunda a domingo", () => {
  const jan = semanasDoMes("2027-01");
  expect([jan.length, jan[0][0], jan.at(-1)![6]]).toEqual([5, "2026-12-28", "2027-01-31"]);
  expect(semanasDoMes("2027-02")).toHaveLength(4); // começa em uma segunda e tem 28 dias
  expect(semanasDoMes("2027-05")).toHaveLength(6);
  for (let m = 1; m <= 12; m++) {
    const mes = `2028-${String(m).padStart(2, "0")}`, dias = semanasDoMes(mes).flat();
    expect(dias.filter((d) => d.startsWith(mes))).toHaveLength(new Date(Date.UTC(2028, m, 0)).getUTCDate());
  }
});

test("presença marca quem veio, aceita quem não estava inscrito e conclui a capacitação", async () => {
  const id = await nova();
  await salvarPresenca(db, autor, id, { presentes: [ana, caio], externos: 2 }, HOJE);
  const c = (await obterCapacitacao(db, id))!;
  expect(c.participantes.map((p) => [p.nome, p.presente])).toEqual([["Ana", true], ["Bia", false], ["Caio", true]]);
  expect([c.situacao, c.compareceram, c.presencaRegistrada]).toEqual(["Realizada", 4, true]);
  expect(await resumoDoProfissional(db, ana, HOJE)).toMatchObject({ capacitacoes: 1, horas: 1.5 });
  expect(await resumoDoProfissional(db, bia, HOJE)).toMatchObject({ capacitacoes: 0, horas: 0 });
  expect((await participacaoPorProfissional(db, "2027")).map((p) => [p.nome, p.participacoes, p.faltas, p.horas])).toEqual([["Ana", 1, 0, 1.5], ["Bia", 0, 1, 0], ["Caio", 1, 0, 1.5]]);
  // Editar o cadastro não apaga a presença de quem continua na lista.
  await salvar(db, autor, cad("capacitacoes"), id, capacitacao({ situacao: "Realizada", participantes: [ana, bia] }));
  expect((await obterCapacitacao(db, id))!.participantes.map((p) => [p.nome, p.presente])).toEqual([["Ana", true], ["Bia", false]]);
});

test("presença é recusada antes da data, em cancelada, vazia ou com pessoa inexistente", async () => {
  const futura = await nova({ data: "2027-02-01" }), cancelada = await nova({ situacao: "Cancelada" }), id = await nova();
  const d = { presentes: [ana], externos: 0 };
  await expect(salvarPresenca(db, autor, futura, d, HOJE)).rejects.toThrow("01/02/2027");
  await expect(salvarPresenca(db, autor, cancelada, d, HOJE)).rejects.toThrow("cancelada");
  await expect(salvarPresenca(db, autor, id, { presentes: [], externos: 0 }, HOJE)).rejects.toThrow("Marque quem compareceu");
  await expect(salvarPresenca(db, autor, id, { presentes: [autor.id], externos: 0 }, HOJE)).rejects.toThrow("não existe mais");
  expect((await obterCapacitacao(db, id))!.presencaRegistrada).toBe(false);
});

test("avaliação só depois da presença e nunca com mais respostas que presentes", async () => {
  const id = await nova();
  await expect(salvarAvaliacao(db, autor, id, notas)).rejects.toThrow("Registre a presença");
  await salvarPresenca(db, autor, id, { presentes: [ana, bia], externos: 0 }, HOJE);
  await expect(salvarAvaliacao(db, autor, id, { ...notas, ruim: 1 })).rejects.toThrow("3 respostas para 2 pessoas");
  await expect(salvarAvaliacao(db, autor, id, { ...notas, otimo: 0, bom: 0 })).rejects.toThrow("pelo menos uma opção");
  await salvarAvaliacao(db, autor, id, { ...notas, bom: 0, regular: 1 });
  await salvarAvaliacao(db, autor, id, { ...notas, bom: 0, regular: 1, funcionou: "Prática" });
  await expect(salvarPresenca(db, autor, id, { presentes: [ana], externos: 0 }, HOJE)).rejects.toThrow("Corrija a avaliação");
  await nova({ data: "2026-12-10", situacao: "Realizada" });
  const { resumo, linhas } = await educacaoNoAno(db, "2027");
  expect(resumo).toEqual({ realizadas: 1, horas: 1.5, participacoes: 2, satisfacao: 50, respostas: 2, semPresenca: 0 });
  expect(linhas[0].satisfacao).toBe(50);
  expect((await educacaoNoAno(db, "2026")).resumo).toMatchObject({ realizadas: 1, participacoes: 0, satisfacao: null, semPresenca: 1 });
});

test("formulários: vazio vira zero, e identificador é recusado", () => {
  const a = { otimo: "", bom: " 3 ", regular: "", ruim: "", funcionou: " ", melhorar: "", aplicacao: "x" };
  expect(esquemaAvaliacao.parse(a)).toEqual({ otimo: 0, bom: 3, regular: 0, ruim: 0, funcionou: null, melhorar: null, aplicacao: "x" });
  expect(esquemaAvaliacao.safeParse({ ...a, bom: "-1" }).success).toBe(false);
  expect(esquemaAvaliacao.safeParse({ ...a, melhorar: "CPF 123.456.789-09" }).success).toBe(false);
  expect(esquemaPresenca.safeParse({ presentes: ["x"], externos: "1" }).success).toBe(false);
  expect(satisfacao({ otimo: 0, bom: 0, regular: 0, ruim: 0 })).toBeNull();
});

test("alerta de capacitação realizada sem presença", async () => {
  const id = await nova({ situacao: "Realizada" });
  const alerta = async () => (await listarAlertas(db, "supervisor", HOJE)).find((a) => a.titulo.includes("sem presença"))?.href;
  expect(await alerta()).toBe(`/projetos/educacao/${id}`);
  expect((await listarAlertas(db, "gestor", HOJE)).some((a) => a.titulo.includes("sem presença"))).toBe(false);
  await salvarPresenca(db, autor, id, { presentes: [], externos: 5 }, HOJE);
  expect(await alerta()).toBeUndefined();
});

test("agenda reúne capacitações e reuniões do intervalo, sem as canceladas", async () => {
  await nova(); await nova({ situacao: "Cancelada" }); await nova({ data: "2027-03-01" });
  await salvar(db, autor, cad("reunioes"), null, { titulo: "Equipe", data: "2027-01-05", hora: "09:00", local: "Sede", pauta: null, registro: null, encaminhamentos: null, participantes: [] });
  const a = await agenda(db, "leitor", "2027-01-01", "2027-01-31", HOJE);
  expect(a.map((x) => [x.tipo, x.data, x.hora])).toEqual([["Reunião", "2027-01-05", "09:00"], ["Capacitação", "2027-01-10", null]]);
});

test("arquivos: lista de presença, relatório, participação e ata", async () => {
  const id = await nova();
  await salvarPresenca(db, autor, id, { presentes: [ana], externos: 1 }, HOJE);
  await salvarAvaliacao(db, autor, id, notas);
  const c = (await obterCapacitacao(db, id))!;
  const r = await salvar(db, autor, cad("reunioes"), null, { titulo: "Equipe", data: "2027-01-05", hora: "09:00", local: null, pauta: "Escala", registro: "Aprovada", encaminhamentos: "Avisar, Ana, 10/01", participantes: [ana, bia] });
  const ata = (await ataDaReuniao(db, r, "agora"))!;
  expect(JSON.stringify(ata.conteudo)).toContain("Ana (Enfermagem)\\nBia (Enfermagem)");
  expect(JSON.stringify(ata.conteudo)).toContain("Avisar, Ana, 10/01");
  const casos = [[listaDePresenca(c), "pdf"], [relatorioDaCapacitacao(c, "agora"), "pdf"], [relatorioDaCapacitacao(c, "agora"), "docx"], [await arquivoDeParticipacao(db, "2027", "agora"), "xlsx"], [ata, "pdf"], [ata, "docx"]] as const;
  for (const [a, f] of casos) expect((await gerarArquivo(a, f)).length, `${a.titulo} ${f}`).toBeGreaterThan(2000);
  expect(await ataDaReuniao(db, autor.id, "agora")).toBeNull();
});

test("migração preserva como presentes os participantes de capacitações já realizadas", async () => {
  const pg = new PGlite();
  const arquivos = readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort();
  for (const f of arquivos.filter((f) => f < "0006")) await pg.exec(readFileSync(`drizzle/${f}`, "utf8"));
  await pg.exec(`insert into profissionais (id, nome, categoria, carga_horaria) values ('${autor.id}', 'Ana', 'Enfermagem', 30);
    insert into capacitacoes (id, titulo, data, carga_horaria, situacao) values ('${ana}', 'Feita', '2026-12-01', 1, 'Realizada'), ('${bia}', 'Futura', '2027-12-01', 1, 'Programada');
    insert into capacitacao_participantes (capacitacao_id, profissional_id) values ('${ana}', '${autor.id}'), ('${bia}', '${autor.id}');`);
  await pg.exec(readFileSync(`drizzle/${arquivos.find((f) => f.startsWith("0006"))}`, "utf8"));
  const { rows } = await pg.query("select c.titulo, p.presente from capacitacao_participantes p join capacitacoes c on c.id = p.capacitacao_id order by 1");
  expect(rows).toEqual([{ titulo: "Feita", presente: true }, { titulo: "Futura", presente: null }]);
});
