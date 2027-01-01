import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, expect, test } from "vitest";
import type { Banco } from "@/db";
import * as schema from "@/db/schema";
import { acharCadastro, JUDICIAIS as c, validar } from "@/lib/cadastros";
import { hoje, somarDias } from "@/lib/datas";
import { limparTexto, temIdentificador } from "@/lib/identificadores";
import { situacaoDoPrazo } from "@/lib/judiciais";
import { excluir, obter, salvar } from "@/servicos/cadastros";
import { anotarAndamento, apagarAndamento, listarAndamentos, listarDemandas, resumoDemandas } from "@/servicos/judiciais";

const autor = { id: "00000000-0000-4000-8000-000000000001", nome: "Supervisão Teste" };
const DIA = "2027-03-10";
const base = { recebidaEm: "2027-03-01", orgao: "Justiça Estadual", servicos: "Fisioterapia", prazo: "2027-03-15" as string | null, situacao: "Nova demanda", concluidaEm: null as string | null, profissionalId: null, observacoes: null };
let db: Banco;

beforeAll(async () => {
  const d = drizzle(new PGlite(), { schema });
  await migrate(d, { migrationsFolder: "drizzle" });
  db = d as unknown as Banco;
});
beforeEach(async () => { await db.delete(schema.demandas); await db.delete(schema.contadores); });
const nova = (x: Partial<typeof base> = {}) => salvar(db, autor, c, null, { ...base, ...x });

test("reconhece processo, CPF e Cartão do SUS, sem barrar números comuns", () => {
  for (const t of ["processo 0001234-56.2026.8.19.0001", "00012345620268190001", "CPF 12345678909", "é 123.456.789-09.", "cartão 700 1234 5678 9012", "898001234567890"]) expect(temIdentificador(t), t).toBe(true);
  for (const t of ["(21) 99999-8888", "21999998888", "COREN-RJ 123.456", "R$ 1.234.567,89", "de 01/01/2027 a 31/12/2027", "DJ-2027-001", "fisioterapia 3 vezes por semana, 12 sessões"]) expect(temIdentificador(t), t).toBe(false);
  expect(limparTexto("a\u0000b\r\nc\td")).toBe("ab\nc\td");
});

test("formulários recusam identificadores em qualquer texto livre", () => {
  const r = validar(c, { ...base, observacoes: "ver 0001234-56.2026.8.19.0001" });
  expect(r.error?.issues[0].message).toContain("Retire o número");
  expect(validar(acharCadastro("reunioes")!, { titulo: "CPF 123.456.789-09", data: DIA, participantes: [] }).success).toBe(false);
});

test("regras de datas e conclusão", () => {
  const ontem = somarDias(hoje(), -1), amanha = somarDias(hoje(), 1);
  const d = { ...base, recebidaEm: ontem, prazo: amanha };
  const erros = (x: object) => validar(c, { ...d, ...x }).error?.issues.map((i) => i.path[0]) ?? [];
  expect(erros({})).toEqual([]);
  expect(erros({ recebidaEm: amanha })).toContain("recebidaEm");
  expect(erros({ prazo: somarDias(ontem, -1) })).toEqual(["prazo"]);
  expect(erros({ situacao: "Cumprida" })).toEqual(["concluidaEm"]);
  expect(erros({ situacao: "Cumprida", concluidaEm: hoje() })).toEqual([]);
  expect(erros({ situacao: "Cumprida", concluidaEm: amanha })).toEqual(["concluidaEm"]);
  expect(erros({ concluidaEm: hoje() })).toEqual(["concluidaEm"]);
});

test("código é sequencial por ano e nunca reaproveitado", async () => {
  const codigo = async (id: string) => (await obter(db, c, id))?.codigo;
  await nova();
  const b = await nova();
  expect(await codigo(b)).toBe("DJ-2027-002");
  await excluir(db, autor, c, b);
  expect(await codigo(await nova())).toBe("DJ-2027-003");
  expect(await codigo(await nova({ recebidaEm: "2026-12-30" }))).toBe("DJ-2026-001");
});

test("prazo: vencida, hoje, próxima, distante e concluída", () => {
  const p = (prazo: string | null, situacao = "Pendente") => situacaoDoPrazo({ prazo, situacao }, DIA);
  expect(p("2027-03-09")).toEqual({ texto: "Vencida há 1 dia", nivel: "vencida" });
  expect(p(DIA)).toEqual({ texto: "Vence hoje", nivel: "proxima" });
  expect(p("2027-03-17")).toEqual({ texto: "Vence em 7 dias", nivel: "proxima" });
  expect(p("2027-03-18").nivel).toBe("normal");
  expect(p("2027-03-01", "Cumprida").nivel).toBe("normal");
  expect(p(null).texto).toBe("Sem prazo");
});

test("lista ordena por urgência, e os totais batem com os filtros", async () => {
  await nova({ situacao: "Cumprida", prazo: "2027-03-02", concluidaEm: "2027-03-02" });
  await nova({ prazo: null });
  await nova({ prazo: "2027-03-12" });
  await nova({ prazo: "2027-03-05", servicos: "Nutrição" });
  const { linhas } = await listarDemandas(db, DIA);
  expect(linhas.map((l) => l.codigo.slice(-1))).toEqual(["4", "3", "2", "1"]);
  const r = await resumoDemandas(db, DIA);
  expect(r).toEqual({ abertas: 3, vencidas: 1, proximas: 1, concluidasNoAno: 1 });
  for (const k of ["abertas", "vencidas", "proximas"] as const) expect((await listarDemandas(db, DIA, { prazo: k })).total).toBe(r[k]);
  expect((await listarDemandas(db, DIA, { q: "nutricao" })).total).toBe(1);
  expect((await listarDemandas(db, DIA, { q: "dj-2027-003" })).total).toBe(1);
});

test("andamento registra mudança de situação, e só anotação manual pode ser apagada", async () => {
  const id = await nova();
  await salvar(db, autor, c, id, { ...base, situacao: "Em análise técnica" });
  await anotarAndamento(db, autor, id, "Contato feito");
  const h = await listarAndamentos(db, id);
  expect(h.map((x) => x.texto)).toEqual(["Contato feito", "Situação alterada de “Nova demanda” para “Em análise técnica”.", "Demanda registrada como “Nova demanda”."]);
  await apagarAndamento(db, autor, h[0].id);
  await expect(apagarAndamento(db, autor, h[1].id)).rejects.toThrow("não existe mais");
  expect(await listarAndamentos(db, id)).toHaveLength(2);
});
