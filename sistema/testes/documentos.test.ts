import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, expect, test } from "vitest";
import type { Banco } from "@/db";
import * as schema from "@/db/schema";
import { comoNumero, esquemaDocumento, FORMATOS, type DadosDocumento } from "@/lib/documentos";
import { MODELOS } from "@/lib/modelos";
import { criarDeModelo, duplicar, excluirDocumento, listarDocumentos, obterDocumento, salvarDocumento } from "@/servicos/documentos";
import { gerarArquivo } from "@/servicos/exportar";

const autor = { id: "00000000-0000-4000-8000-000000000001", nome: "Ana" };
const outro = { ...autor, nome: "Bruno" };
const doc = (texto = "Olá"): DadosDocumento => ({ titulo: "Ata de março", categoria: "Atas de reunião", modelo: false, conteudo: { tipo: "texto", secoes: [{ titulo: "Decisões", texto }] } });
let db: Banco;

beforeAll(async () => {
  const d = drizzle(new PGlite(), { schema });
  await migrate(d, { migrationsFolder: "drizzle" });
  db = d as unknown as Banco;
});
beforeEach(async () => { await db.delete(schema.documentos); });

test("todo modelo pronto é válido, e os que levam dados do paciente não viram documento", async () => {
  for (const m of MODELOS) {
    expect(esquemaDocumento.safeParse({ ...m, modelo: false }).success, m.slug).toBe(true);
    if (m.somenteBaixar) await expect(criarDeModelo(db, autor, m.slug)).rejects.toThrow("fora do sistema");
    else await criarDeModelo(db, autor, m.slug);
  }
  expect((await listarDocumentos(db)).total).toBe(MODELOS.filter((m) => !m.somenteBaixar).length);
});

test("quem salva sobre uma versão antiga é avisado, sem perder o que o outro fez", async () => {
  const id = await criarDeModelo(db, autor, "texto");
  expect(await salvarDocumento(db, outro, id, 1, doc("do Bruno"))).toBe(2);
  await expect(salvarDocumento(db, autor, id, 1, doc("da Ana"))).rejects.toThrow("Bruno salvou");
  expect(JSON.stringify((await obterDocumento(db, id))?.conteudo)).toContain("do Bruno");
  await excluirDocumento(db, autor, id);
  await expect(salvarDocumento(db, autor, id, 2, doc())).rejects.toThrow("foi excluído");
});

test("duplicar marca a cópia; usar modelo da equipe mantém o título", async () => {
  const id = await criarDeModelo(db, autor, "texto");
  await salvarDocumento(db, autor, id, 1, doc());
  expect((await obterDocumento(db, await duplicar(db, autor, id)))?.titulo).toBe("Cópia de Ata de março");
  await salvarDocumento(db, autor, id, 2, { ...doc(), modelo: true });
  expect(await obterDocumento(db, await duplicar(db, autor, id))).toMatchObject({ titulo: "Ata de março", modelo: false });
});

test("busca acha o texto escrito, e não a estrutura interna", async () => {
  const id = await criarDeModelo(db, autor, "texto");
  await salvarDocumento(db, autor, id, 1, doc("Comprar curativos"));
  await criarDeModelo(db, autor, "prazos");
  expect((await listarDocumentos(db, { q: "CURATIVOS" })).total).toBe(1);
  expect((await listarDocumentos(db, { q: "decisoes" })).total).toBe(1);
  expect((await listarDocumentos(db, { q: "responsavel" })).total).toBe(1);
  expect((await listarDocumentos(db, { q: "secoes" })).total).toBe(0);
});

test("validação recusa identificadores e planilha irregular", () => {
  expect(esquemaDocumento.safeParse(doc("CPF 123.456.789-09")).success).toBe(false);
  expect(esquemaDocumento.safeParse({ ...doc(), conteudo: { tipo: "planilha", colunas: ["a", "b"], linhas: [["1"]] } }).success).toBe(false);
  expect(esquemaDocumento.safeParse({ ...doc(), conteudo: { tipo: "planilha", colunas: ["a"], linhas: [["0001234-56.2026.8.19.0001"]] } }).success).toBe(false);
});

test("números no padrão brasileiro", () => {
  expect(["12", "1.234,5", "0,5", "-3", "1.234"].map(comoNumero)).toEqual([12, 1234.5, 0.5, -3, 1234]);
  for (const t of ["007", "01/02/2027", "12%", "", "1,2,3", "1.23", "=1+1", "12 h"]) expect(comoNumero(t), t).toBeNull();
});

test("gera todos os formatos, com assinatura de arquivo correta", async () => {
  const especiais = { tipo: "planilha" as const, colunas: ["Ação", "Nº"], linhas: [["=1+1 & <b> ≥ “x”", "1.234,5"], ["", ""]] };
  const lista = [...MODELOS.slice(0, 2), { titulo: "Especiais", conteudo: especiais }, { titulo: "Vazia", conteudo: { ...especiais, linhas: [] } }, { titulo: "T", conteudo: doc("Ação ≥ 1 & <b>\n\n" + "longo ".repeat(3000)).conteudo }];
  for (const m of lista) for (const f of FORMATOS[m.conteudo.tipo]) {
    for (const emBranco of [true, false]) {
      const b = await gerarArquivo({ titulo: m.titulo, subtitulo: "x", conteudo: m.conteudo, emBranco }, f);
      expect(b.subarray(0, 4).toString("latin1"), `${m.titulo} ${f}`).toBe(f === "pdf" ? "%PDF" : "PK\u0003\u0004");
    }
  }
});
