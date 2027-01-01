import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, expect, test } from "vitest";
import type { Banco } from "@/db";
import * as schema from "@/db/schema";
import { ACAO_EM_BRANCO, custo, esquemaPlano, lerReais, MODELOS_PLANO, PLANO_EM_BRANCO, textoCusto, type DadosPlano } from "@/lib/planos";
import { AREAS_PROJETO, PROJETO_EM_BRANCO, type DadosProjeto } from "@/lib/projetos";
import { gerarArquivo } from "@/servicos/exportar";
import { listarAlertas } from "@/servicos/indicadores";
import { arquivoDoPlano, criarPlano, dadosDoPlano, excluirPlano, listarPlanos, obterPlano, salvarPlano } from "@/servicos/planos";
import { criarProjeto, excluirProjeto, listarProjetos, salvarProjeto } from "@/servicos/projetos";
import { listarTarefas, moverTarefa } from "@/servicos/tarefas";

const ana = { id: "00000000-0000-4000-8000-000000000001", nome: "Ana", perfil: "supervisor" as const }, bruno = { ...ana, nome: "Bruno" };
const HOJE = "2027-01-15", GERAL = AREAS_PROJETO.geral.nome, PAL = AREAS_PROJETO.paliativos.nome;
const acao = { ...ACAO_EM_BRANCO, oQue: "Reservar sala", quem: "Ana", fim: "2027-01-10", quanto: "1.200,50" };
const andando: DadosPlano = { ...PLANO_EM_BRANCO, nome: "[TESTE] Plano", situacao: "Em andamento", acoes: [acao, { ...acao, oQue: "Divulgar", fim: "2027-02-01", quanto: "" }] };
const projeto: DadosProjeto = { ...PROJETO_EM_BRANCO, nome: "[TESTE] Projeto", situacao: "Em andamento", objetivoGeral: "x", responsavel: "Ana", inicio: "2027-01-02", fim: "2027-06-30",
  etapas: [{ nome: "Escrever", responsavel: "", inicio: null, fim: "2027-01-10", situacao: "A fazer" }] };
let db: Banco;

beforeAll(async () => {
  const d = drizzle(new PGlite(), { schema });
  await migrate(d, { migrationsFolder: "drizzle" });
  db = d as unknown as Banco;
});
beforeEach(async () => { await db.delete(schema.planosAcao); await db.delete(schema.projetos); });

test("valores em reais: vazio não é zero, e texto inválido é recusado", () => {
  expect([lerReais(""), lerReais("0"), lerReais("R$ 1.200,50"), lerReais("150"), lerReais("1200,5")]).toEqual([null, 0, 1200.5, 150, 1200.5]);
  for (const t of ["1.2", "1,234", "-5", "abc", "1.20,00", "10.50"]) expect(lerReais(t), t).toBeUndefined();
  expect(custo([{ ...acao, quanto: "0,10" }, { ...acao, quanto: "0,20" }, { ...acao, quanto: "" }])).toEqual({ total: 0.3, informados: 2, semValor: 1 });
  expect(textoCusto([{ ...acao, quanto: "" }])).toBe("Nenhum custo informado");
  expect(textoCusto(andando.acoes)).toBe("Custo informado: R$ 1.200,50 (1 ação sem valor)");
});

test("validação do plano", () => {
  const erro = (d: Partial<DadosPlano>) => esquemaPlano.safeParse({ ...andando, ...d }).error?.issues[0].message;
  expect(erro({})).toBeUndefined();
  expect(erro({ acoes: [] })).toContain("pelo menos uma ação");
  expect(erro({ acoes: [acao, { ...acao, quem: " " }] })).toContain("ação 2");
  expect(erro({ acoes: [{ ...acao, oQue: "" }] })).toContain("o que será feito");
  expect(erro({ acoes: [{ ...acao, inicio: "2027-01-11" }] })).toContain("anterior ao início");
  expect(erro({ acoes: [{ ...acao, quanto: "caro" }] })).toContain("Quanto custará");
  expect(erro({ situacao: "Concluído" })).toContain("não concluídas");
  expect(erro({ situacao: "Em elaboração", acoes: [{ ...acao, quem: "", fim: null }] })).toBeUndefined();
  expect(erro({ objetivo: "CPF 123.456.789-09" })).toBeTruthy();
  for (const m of MODELOS_PLANO) {
    expect(esquemaPlano.safeParse(m.dados).success, m.slug).toBe(true);
    // Modelo não inventa prazo, responsável nem custo.
    for (const a of m.dados.acoes) expect([a.fim, a.quem, a.quanto]).toEqual([null, "", ""]);
  }
});

test("cria, salva com controle de versão, exporta e exclui", async () => {
  const id = await criarPlano(db, ana, "capacitacao");
  expect(await salvarPlano(db, bruno, id, 1, andando)).toBe(2);
  await expect(salvarPlano(db, ana, id, 1, andando)).rejects.toThrow("Bruno salvou");
  const p = (await obterPlano(db, id))!;
  expect(dadosDoPlano(p)).toEqual(andando);
  for (const f of ["pdf", "xlsx"] as const) expect((await gerarArquivo(arquivoDoPlano(p, "agora"), f)).length).toBeGreaterThan(3000);
  expect(await listarPlanos(db, { q: "teste" })).toHaveLength(1);
  await excluirPlano(db, ana, id);
  await expect(excluirPlano(db, ana, id)).rejects.toThrow("não existe");
  await expect(criarPlano(db, ana, "inventado")).rejects.toThrow("Modelo");
});

test("plano se liga só a projeto da área geral e sobrevive à exclusão dele", async () => {
  const geral = await criarProjeto(db, ana, GERAL, "protocolo"), pal = await criarProjeto(db, ana, PAL, "cuidadores");
  await expect(criarProjeto(db, ana, GERAL, "cuidadores")).rejects.toThrow("Modelo");
  await expect(criarPlano(db, ana, "branco", pal)).rejects.toThrow("não existe mais");
  const id = await criarPlano(db, ana, "branco", geral);
  expect((await listarPlanos(db, { projetoId: geral }))[0].projeto).toBe("Implantação de protocolo assistencial");
  expect(await listarProjetos(db, GERAL)).toHaveLength(1);
  await excluirProjeto(db, ana, GERAL, geral);
  expect((await obterPlano(db, id))?.projetoId).toBeNull();
});

test("quadro junta projetos e planos em andamento e respeita a permissão de cada área", async () => {
  const pl = await criarPlano(db, ana, "branco"), pal = await criarProjeto(db, ana, PAL, "branco"), parado = await criarPlano(db, ana, "prazos");
  await salvarPlano(db, ana, pl, 1, andando);
  await salvarProjeto(db, ana, PAL, pal, 1, projeto);
  const t = await listarTarefas(db, "supervisor", HOJE);
  expect(t.map((x) => x.nome)).toEqual(["Escrever", "Reservar sala", "Divulgar"]);
  expect(t.filter((x) => x.atrasada)).toHaveLength(2);
  expect(t.some((x) => x.id === parado)).toBe(false);
  const prof = await listarTarefas(db, "profissional", HOJE);
  expect(Object.fromEntries(prof.map((x) => [x.nome, x.editavel]))).toEqual({ Escrever: false, "Reservar sala": true, Divulgar: true });

  const alvo = { origem: "plano" as const, id: pl, indice: 0, versao: 2, situacao: "Concluída" };
  await moverTarefa(db, { ...ana, perfil: "profissional" }, alvo);
  const p = (await obterPlano(db, pl))!;
  expect([p.acoes[0].situacao, p.acoes[1].situacao, p.versao]).toEqual(["Concluída", "A fazer", 3]);
  await expect(moverTarefa(db, ana, alvo)).rejects.toThrow("mudou");
  await expect(moverTarefa(db, ana, { ...alvo, versao: 3, indice: 9 })).rejects.toThrow("mudou");
  await expect(moverTarefa(db, ana, { ...alvo, versao: 3, situacao: "Outra" })).rejects.toThrow("desconhecida");
  const dePal = { origem: "projeto" as const, id: pal, indice: 0, versao: 2, situacao: "Em andamento" };
  await expect(moverTarefa(db, { ...ana, perfil: "profissional" }, dePal)).rejects.toThrow("perfil");
  await expect(moverTarefa(db, { ...ana, perfil: "leitor" }, { ...alvo, versao: 3 })).rejects.toThrow("perfil");
  await moverTarefa(db, ana, dePal);
  expect((await listarProjetos(db, PAL))[0].etapas[0].situacao).toBe("Em andamento");
});

test("alertas de atraso levam ao endereço certo de cada área", async () => {
  const pl = await criarPlano(db, ana, "branco"), g = await criarProjeto(db, ana, GERAL, "branco");
  await salvarPlano(db, ana, pl, 1, andando);
  await salvarProjeto(db, ana, GERAL, g, 1, projeto);
  const a = await listarAlertas(db, "gestor", HOJE);
  expect(a.map((x) => [x.titulo, x.href])).toEqual([["Projeto [TESTE] Projeto: 1 etapa atrasada", `/projetos/${g}`], ["Plano [TESTE] Plano: 1 ação atrasada", `/projetos/planos/${pl}`]]);
  expect((await listarAlertas(db, "leitor", HOJE)).filter((x) => x.href.startsWith("/projetos"))).toEqual([]);
});
