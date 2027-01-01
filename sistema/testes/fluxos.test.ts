import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, expect, test } from "vitest";
import type { Banco } from "@/db";
import * as schema from "@/db/schema";
import { desenhar, paraSvg, type Desenho } from "@/lib/desenho-fluxo";
import { EM_BRANCO, esquemaFluxo, inserir, problemas, retirar, type DadosFluxo, type Etapa } from "@/lib/fluxos";
import { MODELOS_FLUXO } from "@/lib/modelos-fluxos";
import { gerarArquivo, paginasDoDesenho } from "@/servicos/exportar";
import { arquivoDoFluxo, criarBiblioteca, criarFluxo, dadosDoFluxo, duplicarFluxo, excluirFluxo, listarFluxos, obterFluxo, passoAPasso, salvarFluxo } from "@/servicos/fluxos";

const ana = { id: "00000000-0000-4000-8000-000000000001", nome: "Ana" }, bruno = { ...ana, nome: "Bruno" };
const HOJE = "2027-01-15";
const aprovado = { situacao: "Vigente", objetivo: "Organizar", responsavel: "Coordenação", aprovadoPor: "[TESTE] Coordenação", revisarEm: "2027-07-01" };
let db: Banco;

beforeAll(async () => {
  const d = drizzle(new PGlite(), { schema });
  await migrate(d, { migrationsFolder: "drizzle" });
  db = d as unknown as Banco;
});
beforeEach(async () => { await db.delete(schema.fluxos); });

/** Nenhuma caixa sobre outra, nenhuma seta por dentro de uma caixa e todas chegando ao destino. */
function conferir(d: Desenho, etapas: Etapa[]) {
  for (const a of d.nos) {
    expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= d.w && a.y + a.h <= d.h).toBe(true);
    for (const b of d.nos) if (a !== b) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
  }
  expect(d.ligacoes.length).toBe(etapas.flatMap((e) => e.saidas).filter((s) => s.para).length);
  for (const l of d.ligacoes) {
    const alvo = d.nos.find((n) => n.id === etapas.find((e) => e.id === l.de)!.saidas[l.saida].para)!;
    const [x, y] = l.pontos[l.pontos.length - 1];
    expect(Math.abs(y - alvo.y) < 1 && x >= alvo.x && x <= alvo.x + alvo.w).toBe(true);
    l.pontos.slice(1).forEach(([x2, y2], i) => {
      const [x1, y1] = l.pontos[i];
      expect(Math.abs(x1 - x2) < 0.5 || Math.abs(y1 - y2) < 0.5).toBe(true);
      for (const n of d.nos) {
        const dentro = Math.max(x1, x2) > n.x + 1 && Math.min(x1, x2) < n.x + n.w - 1 && Math.max(y1, y2) > n.y + 1 && Math.min(y1, y2) < n.y + n.h - 1;
        expect(dentro, `${l.de} passa por ${n.id}`).toBe(false);
      }
    });
  }
}

test("os dez fluxos iniciais são válidos, completos e bem desenhados", () => {
  expect(MODELOS_FLUXO).toHaveLength(10);
  for (const { slug, dados } of MODELOS_FLUXO) {
    expect(esquemaFluxo.safeParse(dados).error?.issues, slug).toBeUndefined();
    expect(problemas(dados.etapas), slug).toEqual([]);
    for (const c of ["objetivo", "setores", "criterios", "documentos", "indicadores"] as const) expect(dados[c], `${slug} ${c}`).not.toBe("");
    conferir(desenhar(dados.etapas), dados.etapas);
  }
});

test("desenho aguenta fluxos montados ao acaso, com retornos, pulos e pontas soltas", () => {
  let semente = 7;
  const sorte = (n: number) => { semente = (semente * 48271) % 2147483647; return semente % n; };
  for (let v = 0; v < 150; v++) {
    const n = 2 + sorte(20);
    const ids = Array.from({ length: n }, (_, i) => `e${i}`);
    const base = { responsavel: "", prazo: "", detalhe: "" };
    const etapas: Etapa[] = [{ id: "ini", tipo: "inicio", texto: "Início", ...base, saidas: [{ rotulo: "", para: ids[0] }] },
      ...ids.map((id, i): Etapa => {
        const tipo = i === n - 1 ? "fim" : sorte(3) ? "etapa" : "decisao";
        const k = tipo === "fim" ? 0 : tipo === "etapa" ? 1 : 2 + sorte(3);
        return { id, tipo, texto: "palavra ".repeat(1 + sorte(15)), ...base, responsavel: sorte(2) ? "Equipe multiprofissional" : "",
          saidas: Array.from({ length: k }, () => ({ rotulo: "R".repeat(sorte(20)), para: sorte(8) ? ids[sorte(3) ? Math.min(n - 1, i + 1 + sorte(4)) : sorte(n)] : "" })) };
      })];
    conferir(desenhar(etapas), etapas);
  }
});

test("inserir mantém o caminho e retirar religa os vizinhos", () => {
  const a = inserir(EM_BRANCO.etapas, "ini", 0, "etapa");
  expect(a.etapas.find((e) => e.id === "ini")!.saidas[0].para).toBe(a.novo);
  expect(a.etapas.find((e) => e.id === a.novo)!.saidas[0].para).toBe("e1");
  expect(retirar(a.etapas, a.novo)).toEqual(EM_BRANCO.etapas);
  const b = inserir(EM_BRANCO.etapas, "e1", 0, "decisao");
  expect(problemas(b.etapas).map((p) => p.id)).toContain(b.novo);
  const c = inserir(b.etapas, b.novo, 1, "fim");
  expect(problemas(c.etapas.map((e) => (e.texto ? e : { ...e, texto: "ok" })))).toEqual([]);
  expect(retirar(EM_BRANCO.etapas, "ini")).toBe(EM_BRANCO.etapas);
  const semFim = retirar(EM_BRANCO.etapas, "fim");
  expect(problemas(semFim).length).toBeGreaterThan(0);
  expect(esquemaFluxo.safeParse({ ...EM_BRANCO, etapas: semFim }).success).toBe(true);
});

test("aponta caminho sem saída e etapa fora do fluxo", () => {
  const laco = EM_BRANCO.etapas.map((e) => e.id === "e1" ? { ...e, saidas: [{ rotulo: "", para: "e1" }] } : e);
  const p = problemas(laco).map((x) => x.texto).join(" ");
  expect(p).toContain("não leva a nenhum fim");
  expect(p).toContain("nenhum caminho chega a “Fim”");
});

test("validação recusa identificador, desenho inconsistente e vigente incompleto", () => {
  const f = (d: Partial<DadosFluxo>) => esquemaFluxo.safeParse({ ...EM_BRANCO, ...d });
  const etapa = (x: Partial<Etapa>) => EM_BRANCO.etapas.map((e) => e.id === "e1" ? { ...e, ...x } : e);
  expect(f({}).success).toBe(true);
  expect(f({ etapas: etapa({ texto: "CPF 123.456.789-09" }) }).success).toBe(false);
  expect(f({ criterios: "processo 0001234-56.2026.8.19.0001" }).success).toBe(false);
  expect(f({ etapas: etapa({ saidas: [{ rotulo: "", para: "nada" }] }) }).success).toBe(false);
  expect(f({ etapas: etapa({ saidas: [{ rotulo: "", para: "ini" }] }) }).success).toBe(false);
  expect(f({ etapas: [] }).success).toBe(false);
  expect(f({ situacao: "Vigente" }).error?.issues[0].message).toContain("quem aprovou");
  expect(f({ ...aprovado, etapas: etapa({ saidas: [{ rotulo: "", para: "" }] }) }).error?.issues[0].message).toContain("corrija o desenho");
  expect(f(aprovado).success).toBe(true);
});

test("biblioteca inicial entra como rascunho, uma vez só, e o profissional só vê o que está vigente", async () => {
  await criarBiblioteca(db, ana);
  await expect(criarBiblioteca(db, ana)).rejects.toThrow("já tem fluxos");
  const todos = await listarFluxos(db, "supervisor");
  expect(todos).toHaveLength(10);
  expect(todos.every((f) => f.situacao === "Rascunho")).toBe(true);
  expect(await listarFluxos(db, "profissional")).toHaveLength(0);
  expect(await obterFluxo(db, todos[0].id, "profissional")).toBeNull();
  expect(await listarFluxos(db, "supervisor", { q: "ELEGIBILIDADE", situacao: "Rascunho" })).not.toHaveLength(0);
  expect(await listarFluxos(db, "supervisor", { q: "declaracao de obito" })).toHaveLength(1);
  expect(await listarFluxos(db, "supervisor", { q: "saidas" })).toHaveLength(0);
});

test("fluxo vigente só muda depois de voltar a rascunho", async () => {
  const id = await criarFluxo(db, ana, "admissao");
  const d = dadosDoFluxo((await obterFluxo(db, id, "supervisor"))!);
  await expect(salvarFluxo(db, ana, id, 1, { ...d, ...aprovado, revisarEm: "2027-01-10" }, HOJE)).rejects.toThrow("data futura");
  expect(await salvarFluxo(db, ana, id, 1, { ...d, ...aprovado }, HOJE)).toBe(2);
  expect(await obterFluxo(db, id, "profissional")).toMatchObject({ situacao: "Vigente", aprovadoEm: HOJE });
  await expect(salvarFluxo(db, ana, id, 2, { ...d, ...aprovado, prazo: "2 dias" }, HOJE)).rejects.toThrow("está Vigente");
  expect(await salvarFluxo(db, ana, id, 2, { ...d, ...aprovado, revisarEm: "2027-09-01" }, "2027-02-01")).toBe(3);
  expect(await obterFluxo(db, id, "supervisor")).toMatchObject({ aprovadoEm: HOJE, revisarEm: "2027-09-01" });
  await expect(excluirFluxo(db, ana, id)).rejects.toThrow("Arquivado antes");
  expect(await obterFluxo(db, id, "supervisor")).not.toBeNull();
  await salvarFluxo(db, ana, id, 3, { ...d, ...aprovado, situacao: "Rascunho", prazo: "2 dias" }, HOJE);
  expect(await obterFluxo(db, id, "supervisor")).toMatchObject({ situacao: "Rascunho", aprovadoPor: "", aprovadoEm: null, revisarEm: null, prazo: "2 dias" });
});

test("quem salva sobre versão antiga é avisado, e a cópia nasce como rascunho", async () => {
  const id = await criarFluxo(db, ana, "branco");
  const d = { ...EM_BRANCO, ...aprovado };
  await salvarFluxo(db, bruno, id, 1, d, HOJE);
  await expect(salvarFluxo(db, ana, id, 1, d, HOJE)).rejects.toThrow("Bruno salvou");
  const copia = await obterFluxo(db, await duplicarFluxo(db, ana, id), "supervisor");
  expect(copia).toMatchObject({ titulo: "Cópia de Novo fluxo", situacao: "Rascunho", aprovadoPor: "", aprovadoEm: null });
  await expect(criarFluxo(db, ana, "nao-existe")).rejects.toThrow("Modelo não encontrado");
});

test("passo a passo e arquivos", async () => {
  const f = (await obterFluxo(db, await criarFluxo(db, ana, "obito"), "supervisor"))!;
  const passos = passoAPasso(f.etapas);
  expect(passos[0].nome).toBe("Família comunica o óbito");
  expect(passos.flatMap((p) => p.proximos).every((p) => p.numero)).toBe(true);
  const a = arquivoDoFluxo(f, "agora");
  expect(a).toMatchObject({ marca: "RASCUNHO" });
  for (const x of ["pdf", "docx"] as const) expect((await gerarArquivo(a, x)).length).toBeGreaterThan(5000);
  expect(paraSvg(desenhar([{ ...f.etapas[0], texto: "<b> & \"x\"" }]), "Arial")).toContain("&lt;b&gt; &amp; &quot;x&quot;");
});

test("fluxo comprido é dividido em páginas sem perder nenhuma caixa", () => {
  let etapas = EM_BRANCO.etapas;
  for (let i = 0; i < 30; i++) etapas = inserir(etapas, "ini", 0, "etapa").etapas.map((e) => ({ ...e, texto: e.texto || "Etapa com um texto razoavelmente comprido" }));
  const d = desenhar(etapas), { faixas } = paginasDoDesenho(d);
  expect(faixas.length).toBeGreaterThan(1);
  for (const n of d.nos) expect(faixas.filter(([a, b]) => n.y >= a && n.y + n.h <= b)).toHaveLength(1);
});
