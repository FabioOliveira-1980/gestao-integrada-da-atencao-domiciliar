import { PGlite } from "@electric-sql/pglite";
import { desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, expect, test } from "vitest";
import type { Banco } from "@/db";
import * as schema from "@/db/schema";
import { acharCadastro, validar } from "@/lib/cadastros";
import { lerFiltro } from "@/lib/filtro-indicadores";
import {
  alertasDeTotais, atipico, cumpriuMeta, lerTotal, mesesAte, montarSerie, SENTIDOS, somarMeses, SUGESTOES, TIPOS_DE_TOTAL, ultimoMesFechado, variacao, type Indicador, type Unidade,
} from "@/lib/indicadores";
import { excluir, salvar } from "@/servicos/cadastros";
import { excluirEnvio, lerBase, listarAlertas, obterEnvio, salvarEnvio, usarSugestoes } from "@/servicos/indicadores";
import { gerarArquivo } from "@/servicos/exportar";
import { arquivoDeTotais } from "@/servicos/relatorio-totais";

const autor = { id: "00000000-0000-4000-8000-000000000001", nome: "Supervisão Teste" };
const HOJE = "2027-03-05";
const cu = acharCadastro("unidades")!, ci = acharCadastro("indicadores")!;
const dadosIndicador = { nome: "Visitas", descricao: null, area: "Geral", tipo: TIPOS_DE_TOTAL[0], sentido: SENTIDOS[1], meta: 100 as number | null, ordem: 10, destaque: true, ativo: true };
let db: Banco, a: string, b: string, visitas: string;

beforeAll(async () => {
  const d = drizzle(new PGlite(), { schema });
  await migrate(d, { migrationsFolder: "drizzle" });
  db = d as unknown as Banco;
});
beforeEach(async () => {
  for (const t of [schema.envios, schema.unidades, schema.indicadores, schema.demandas]) await db.delete(t);
  a = await salvar(db, autor, cu, null, { nome: "Norte", inicio: "2026-11-15", ativo: true });
  b = await salvar(db, autor, cu, null, { nome: "Sul", inicio: "2027-02-01", ativo: true });
  visitas = await salvar(db, autor, ci, null, dadosIndicador);
});
const lancar = (u: string, mes: string, valor: number | null, versao = 0) =>
  salvarEnvio(db, autor, u, mes, versao, { fonte: "Planilha", observacao: null, valores: { [visitas]: valor } }, HOJE);

test("meses: soma, virada de ano e último mês encerrado", () => {
  expect(somarMeses("2027-01", -1)).toBe("2026-12");
  expect(somarMeses("2026-12", 1)).toBe("2027-01");
  expect(somarMeses("2027-03", -15)).toBe("2025-12");
  expect(ultimoMesFechado("2027-01-01")).toBe("2026-12");
  expect(mesesAte("2027-02", 3)).toEqual(["2026-12", "2027-01", "2027-02"]);
});

test("leitura do total: vazio não é zero, e ponto é milhar", () => {
  expect(["", " ", "0", "120", "1.234", "12,5", "1.234,56"].map(lerTotal)).toEqual([null, null, 0, 120, 1234, 12.5, 1234.56]);
  for (const t of ["12.5", "-3", "abc", "1,234", "1e5", "999.999.999", "10%"]) expect(lerTotal(t), t).toBeUndefined();
});

test("série soma unidades, distingue ausência de zero e conta quem falta", async () => {
  await lancar(a, "2026-12", 0);
  await lancar(a, "2027-02", 60);
  const meses = mesesAte("2027-02", 4);
  const serie = async (unidadeId?: string) => montarSerie(visitas, { ...(await lerBase(db, meses)), meses, unidadeId });
  expect((await serie()).map((p) => [p.valor, p.faltam])).toEqual([[null, 1], [0, 0], [null, 1], [60, 1]]);
  await lancar(b, "2027-02", 40.5);
  expect((await serie())[3]).toMatchObject({ valor: 100.5, faltam: 0 });
  expect((await serie(a))[3]).toMatchObject({ valor: 60, faltam: 0 });
});

test("comparação e meta só com meses completos e as mesmas unidades", () => {
  const p = (valor: number | null, informaram: string[], faltam = 0) => ({ mes: "2027-01", valor, informaram, faltam });
  expect(variacao(p(120, ["a"]), p(100, ["a"]))).toBeCloseTo(0.2);
  expect(variacao(p(120, ["a", "b"]), p(100, ["a"]))).toBeNull();
  expect(variacao(p(120, ["a"], 1), p(100, ["a"]))).toBeNull();
  expect(variacao(p(120, ["a"]), p(0, ["a"]))).toBeNull();
  const maior = { meta: 100, sentido: SENTIDOS[1] }, menor = { meta: 100, sentido: SENTIDOS[2] };
  expect([cumpriuMeta(maior, p(100, ["a"])), cumpriuMeta(maior, p(99, ["a"])), cumpriuMeta(menor, p(101, ["a"])), cumpriuMeta(menor, p(0, ["a"]))]).toEqual([true, false, false, true]);
  expect(cumpriuMeta(maior, p(50, ["a"], 1))).toBeNull();
  expect(cumpriuMeta({ meta: null, sentido: SENTIDOS[1] }, p(50, ["a"]))).toBeNull();
});

test("valor atípico precisa de histórico e de volume", () => {
  expect(atipico(200, [100])).toBeNull();
  expect(atipico(9, [3, 3, 3])).toBeNull();
  expect(atipico(120, [100, 100])).toBeNull();
  expect(atipico(1000, [100, 100, 100])).toMatchObject({ media: 100, variacao: 9 });
  expect(atipico(0, [100, 100])?.variacao).toBe(-1);
});

test("lançamento: recusa mês aberto, vazio, repetido e edição sobre versão antiga", async () => {
  await expect(lancar(a, "2027-03", 1)).rejects.toThrow("ainda não terminou");
  await expect(lancar(a, "2027-02", null)).rejects.toThrow("pelo menos um total");
  await lancar(a, "2027-02", 50);
  await expect(lancar(a, "2027-02", 51)).rejects.toThrow("acabou de lançar");
  await lancar(a, "2027-02", 52, 1);
  await expect(lancar(a, "2027-02", 53, 1)).rejects.toThrow("Outra pessoa alterou");
  expect(await obterEnvio(db, a, "2027-02")).toMatchObject({ versao: 2, valores: { [visitas]: 52 } });
  const [h] = await db.select().from(schema.auditoria).orderBy(desc(schema.auditoria.em)).limit(1);
  expect(h.detalhes).toEqual({ registro: "Norte, 2027-02", mudou: { Visitas: { de: 50, para: 52 } } });
});

test("editar não apaga total de indicador que não estava na tela", async () => {
  const obitos = await salvar(db, autor, ci, null, { ...dadosIndicador, nome: "Óbitos", meta: null });
  await salvarEnvio(db, autor, a, "2027-02", 0, { fonte: "Planilha", observacao: null, valores: { [visitas]: 5, [obitos]: 1 } }, HOJE);
  await lancar(a, "2027-02", 6, 1);
  expect((await obterEnvio(db, a, "2027-02"))?.valores).toEqual({ [visitas]: 6, [obitos]: 1 });
});

test("cadastro: nome repetido, exclusão com histórico e meta sem sentido", async () => {
  await expect(salvar(db, autor, cu, null, { nome: "NORTE", inicio: "2027-01-01", ativo: true })).rejects.toThrow("Já existe");
  await lancar(a, "2027-02", 50);
  await expect(excluir(db, autor, cu, a)).rejects.toThrow("Unidade ativa");
  await expect(excluir(db, autor, ci, visitas)).rejects.toThrow("Indicador ativo");
  await excluirEnvio(db, autor, a, "2027-02");
  const [h] = await db.select().from(schema.auditoria).orderBy(desc(schema.auditoria.em)).limit(1);
  expect(h.detalhes).toMatchObject({ valores: { Visitas: 50 } });
  await excluir(db, autor, cu, a);
  const form = { ...dadosIndicador, meta: "100", ordem: "1", descricao: "" };
  expect(validar(ci, form).success).toBe(true);
  expect(validar(ci, { ...form, sentido: SENTIDOS[0] }).error?.issues[0].path).toEqual(["sentido"]);
  expect(validar(ci, { ...form, sentido: SENTIDOS[0], meta: "" }).success).toBe(true);
});

test("sugestões entram uma única vez e passam na validação", async () => {
  await expect(usarSugestoes(db, autor)).rejects.toThrow("Já existem");
  await db.delete(schema.indicadores);
  await usarSugestoes(db, autor);
  expect(await db.select().from(schema.indicadores)).toHaveLength(SUGESTOES.length);
  for (const s of SUGESTOES) expect(validar(ci, { ...s, sentido: SENTIDOS[0], meta: "", ordem: "1", destaque: true, ativo: true }).success, s.nome).toBe(true);
});

test("alertas: pendência, atraso, meta e variação por unidade", () => {
  const un: Unidade[] = [{ id: "a", nome: "Norte", inicio: "2026-11-01", ativo: true }, { id: "b", nome: "Sul", inicio: "2026-11-01", ativo: false }];
  const ind: Indicador[] = [{ id: "v", ...dadosIndicador }];
  const t = (mes: string, valor: number) => ({ unidadeId: "a", indicadorId: "v", mes, valor });
  const titulos = (totais: ReturnType<typeof t>[], hoje = HOJE, lanca = true) => alertasDeTotais({ unidades: un, indicadores: ind, totais, hoje }, lanca).map((x) => `${x.nivel} ${x.titulo}`);
  expect(titulos([])).toEqual(["atencao Totais de fevereiro de 2027: 1 unidade pendente", "urgente Meses anteriores sem nenhum total"]);
  expect(titulos([], "2027-03-11")[0]).toMatch(/^urgente/);
  expect(titulos([], HOJE, false)).toEqual([]);
  const normal = [t("2026-11", 110), t("2026-12", 110), t("2027-01", 110)];
  expect(titulos([...normal, t("2027-02", 105)])).toEqual([]);
  expect(titulos([...normal, t("2027-02", 50)])).toEqual(["atencao Visitas: fora da meta em fevereiro de 2027", "atencao Visitas em Norte: 55% abaixo do habitual"]);
});

test("alertas respeitam o perfil e põem urgentes primeiro", async () => {
  await salvar(db, autor, acharCadastro("judiciais")!, null, { recebidaEm: "2027-02-01", orgao: "Justiça Estadual", servicos: "Nutrição", prazo: "2027-02-10", situacao: "Pendente", concluidaEm: null, profissionalId: null, observacoes: null });
  const sup = await listarAlertas(db, "supervisor", HOJE);
  expect(sup[0].titulo).toBe("1 demanda judicial vencida");
  expect(sup.map((x) => x.nivel)).toEqual([...sup.map((x) => x.nivel)].sort().reverse());
  expect(sup.some((x) => x.titulo.startsWith("Totais de fevereiro"))).toBe(true);
  expect(await listarAlertas(db, "profissional", HOJE)).toEqual([]);
});

test("filtro do endereço ignora valores inválidos e meses futuros", () => {
  const f = (b: Record<string, string>) => lerFiltro(b, [{ id: "u1" }], HOJE);
  expect(f({})).toMatchObject({ ate: "2027-02", periodo: 12, unidadeId: undefined, texto: "" });
  expect(f({ ate: "2030-01", periodo: "9999", unidade: "x" })).toMatchObject({ ate: "2027-02", periodo: 12, unidadeId: undefined });
  expect(f({ ate: "2026-06", periodo: "6", unidade: "u1" })).toMatchObject({ texto: "?periodo=6&ate=2026-06&unidade=u1", meses: mesesAte("2026-06", 6) });
});

test("relatório: PDF com meses em colunas e aviso de incompleto; Excel com uma linha por total", async () => {
  await lancar(a, "2027-01", 1234);
  await lancar(a, "2027-02", 60);
  const gerar = (formato: string, b = "") => arquivoDeTotais(db, new URLSearchParams(b), HOJE, formato, "agora");
  const pdf = await gerar("pdf", "periodo=24");
  const t = pdf.conteudo.tipo === "planilha" ? pdf.conteudo : null;
  expect(t?.colunas).toHaveLength(13);
  expect(t?.linhas[0].slice(-3)).toEqual(["", "1.234", "60*"]);
  expect(pdf.subtitulo).toContain("faltam unidades");
  expect((await gerar("pdf", `unidade=${a}`)).subtitulo).toMatch(/^Norte, .*lançado\. Gerado/);
  expect((await gerarArquivo(pdf, "pdf")).subarray(0, 4).toString()).toBe("%PDF");
  const x = (await gerar("xlsx")).conteudo;
  expect(x.tipo === "planilha" && x.linhas.map((l) => l.slice(0, 5))).toEqual([["01/2027", "Norte", "Visitas", "Soma do mês", "1.234"], ["02/2027", "Norte", "Visitas", "Soma do mês", "60"]]);
});
