import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, expect, test } from "vitest";
import type { Banco } from "@/db";
import * as schema from "@/db/schema";
import { SUGESTOES, SUGESTOES_PALIATIVOS } from "@/lib/indicadores";
import { MODELOS } from "@/lib/modelos";
import { FRENTES } from "@/lib/paliativos";
import { AREA_PALIATIVOS as AREA, esquemaProjeto, etapasAtrasadas, MODELOS_PROJETO, PROJETO_EM_BRANCO, type DadosProjeto } from "@/lib/projetos";
import { gerarArquivo } from "@/servicos/exportar";
import { listarAlertas, listarIndicadores, usarSugestoes, usarSugestoesPaliativos } from "@/servicos/indicadores";
import { arquivoDoProjeto, criarProjeto, dadosDoProjeto, excluirProjeto, listarProjetos, obterProjeto, salvarProjeto } from "@/servicos/projetos";

const ana = { id: "00000000-0000-4000-8000-000000000001", nome: "Ana" }, bruno = { ...ana, nome: "Bruno" };
const HOJE = "2027-01-15";
const etapa = { nome: "Escrever", responsavel: "", inicio: "2027-01-02", fim: "2027-01-10", situacao: "A fazer" };
const andando: DadosProjeto = { ...PROJETO_EM_BRANCO, nome: "[TESTE] Projeto", situacao: "Em andamento", objetivoGeral: "x", responsavel: "Ana", inicio: "2027-01-02", fim: "2027-06-30", etapas: [etapa] };
let db: Banco;

beforeAll(async () => {
  const d = drizzle(new PGlite(), { schema });
  await migrate(d, { migrationsFolder: "drizzle" });
  db = d as unknown as Banco;
});
beforeEach(async () => { await db.delete(schema.projetos); await db.delete(schema.indicadores); });

test("modelos de projeto são válidos e trazem todos os campos pedidos", () => {
  for (const { slug, dados } of MODELOS_PROJETO) {
    expect(esquemaProjeto.safeParse(dados).success, slug).toBe(true);
    for (const c of ["justificativa", "objetivoGeral", "objetivosEspecificos", "publicoAlvo", "metodologia", "recursos", "indicadores"] as const) expect(dados[c], `${slug} ${c}`).not.toBe("");
    expect(dados.etapas.length).toBeGreaterThan(3);
  }
});

test("validação de datas, situação e identificador", () => {
  const erro = (d: Partial<DadosProjeto>) => esquemaProjeto.safeParse({ ...andando, ...d }).error?.issues[0].message;
  expect(erro({})).toBeUndefined();
  expect(erro({ fim: "2026-12-01" })).toContain("anterior ao início");
  expect(erro({ etapas: [{ ...etapa, fim: "2027-01-01" }] })).toContain("anterior ao início");
  expect(erro({ etapas: [{ ...etapa, nome: " " }] })).toContain("nome da etapa");
  expect(erro({ responsavel: "", fim: null })).toContain("responsáveis, término");
  expect(erro({ situacao: "Concluído" })).toContain("não concluídas");
  expect(erro({ situacao: "Concluído", etapas: [{ ...etapa, situacao: "Concluída" }] })).toBeUndefined();
  expect(erro({ justificativa: "CPF 123.456.789-09" })).toBeTruthy();
});

test("cria, salva com controle de versão, respeita a área e exclui", async () => {
  const id = await criarProjeto(db, ana, AREA, "identificacao");
  expect(await salvarProjeto(db, bruno, AREA, id, 1, andando)).toBe(2);
  await expect(salvarProjeto(db, ana, AREA, id, 1, andando)).rejects.toThrow("Bruno salvou");
  const p = (await obterProjeto(db, AREA, id))!;
  expect(dadosDoProjeto(p)).toEqual(andando);
  expect(await obterProjeto(db, "Outra", id)).toBeNull();
  await expect(salvarProjeto(db, ana, "Outra", id, 2, andando)).rejects.toThrow("foi excluído");
  await expect(excluirProjeto(db, ana, "Outra", id)).rejects.toThrow("não existe");
  expect(await listarProjetos(db, AREA, { q: "teste", situacao: "Em andamento" })).toHaveLength(1);
  for (const f of ["pdf", "docx"] as const) expect((await gerarArquivo(arquivoDoProjeto(p, "agora"), f)).length).toBeGreaterThan(3000);
  await excluirProjeto(db, ana, AREA, id);
  expect(await listarProjetos(db, AREA)).toHaveLength(0);
});

test("atraso só conta em projeto em andamento, e alerta só quem edita", async () => {
  expect(etapasAtrasadas(andando, HOJE)).toBe(1);
  expect(etapasAtrasadas(andando, "2027-01-10")).toBe(0);
  expect(etapasAtrasadas({ ...andando, situacao: "Suspenso" }, HOJE)).toBe(0);
  const id = await criarProjeto(db, ana, AREA, "branco");
  await salvarProjeto(db, ana, AREA, id, 1, andando);
  expect((await listarAlertas(db, "supervisor", HOJE)).map((a) => a.titulo)).toContain("Projeto [TESTE] Projeto: 1 etapa atrasada");
  expect(await listarAlertas(db, "profissional", HOJE)).toEqual([]);
});

test("sugestões de paliativos completam a lista sem duplicar", async () => {
  await usarSugestoes(db, ana);
  await usarSugestoesPaliativos(db, ana);
  await usarSugestoesPaliativos(db, ana);
  const i = await listarIndicadores(db);
  expect(i).toHaveLength(SUGESTOES.length + SUGESTOES_PALIATIVOS.length - 1);
  expect(i.filter((x) => x.area === AREA)).toHaveLength(SUGESTOES_PALIATIVOS.length);
  expect(i.every((x) => x.meta === null)).toBe(true);
});

test("toda frente do cuidado tem material, e o que leva dado de paciente é só para baixar", () => {
  expect(FRENTES).toHaveLength(8);
  for (const s of FRENTES.flatMap((f) => f.materiais)) expect(MODELOS.find((m) => m.slug === s), s).toBeTruthy();
  for (const s of ["pal-avaliacao", "pal-plano", "pal-sintomas", "pal-antecipado"]) expect(MODELOS.find((m) => m.slug === s)?.somenteBaixar, s).toBe(true);
});
