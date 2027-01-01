import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import type { Banco } from "@/db";
import * as schema from "@/db/schema";
import { acharCadastro } from "@/lib/cadastros";
import { esquemaDocumento } from "@/lib/documentos";
import { esquemaPedido, LIMITE_DIARIO, mensagem, numerosNovos, paraDocumento, TAREFAS_IA } from "@/lib/ia";
import { buscarEmTudo } from "@/servicos/busca";
import { salvar } from "@/servicos/cadastros";
import { criarDeModelo } from "@/servicos/documentos";
import { criarFluxo } from "@/servicos/fluxos";
import { escreverComIa, iaDisponivel, ligarIa } from "@/servicos/ia";
import { criarProjeto } from "@/servicos/projetos";

const ana = { id: "00000000-0000-4000-8000-000000000001", nome: "Ana" };
const TEXTO = "A equipe fez 12 reuniões no mês de março e decidiu rever a escala.";
const bom = { titulo: "Relatório de março", secoes: [{ titulo: "Atividades", texto: "Foram 12 reuniões e 45 visitas." }], faltando: ["Informar o responsável."] };
let db: Banco, servidor: Server, resposta: { status: number; corpo: unknown }, pedidos: { corpo: Record<string, unknown>; h: Record<string, unknown> }[] = [];
const devolver = (objeto: unknown, stop_reason = "end_turn") => ({
  status: 200, corpo: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-6", content: [{ type: "text", text: JSON.stringify(objeto) }], stop_reason, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } },
});

beforeAll(async () => {
  const d = drizzle(new PGlite(), { schema });
  await migrate(d, { migrationsFolder: "drizzle" });
  db = d as unknown as Banco;
  // Serviço de IA de mentira, neste computador: confere o que sai do sistema sem chamar a internet.
  servidor = createServer((req, res) => {
    let c = "";
    req.on("data", (x) => (c += x)).on("end", () => {
      pedidos.push({ corpo: JSON.parse(c), h: req.headers });
      res.writeHead(resposta.status, { "content-type": "application/json", "x-should-retry": "false" }).end(JSON.stringify(resposta.corpo));
    });
  });
  await new Promise<void>((ok) => servidor.listen(0, "127.0.0.1", ok));
  process.env.IA_ENDERECO = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});
afterAll(() => { servidor.close(); });
beforeEach(async () => { process.env.ANTHROPIC_API_KEY = "chave-de-teste"; pedidos = []; resposta = devolver(bom); await db.delete(schema.configuracoes); });

test("IA nasce desligada e precisa da chave e do administrador", async () => {
  expect(await iaDisponivel(db)).toBe(false);
  await expect(escreverComIa(db, ana, TAREFAS_IA[0], TEXTO)).rejects.toThrow("desligado");
  delete process.env.ANTHROPIC_API_KEY;
  await expect(ligarIa(db, ana, true)).rejects.toThrow("Falta a chave");
  process.env.ANTHROPIC_API_KEY = "chave-de-teste";
  await ligarIa(db, ana, true);
  expect(await iaDisponivel(db)).toBe(true);
  delete process.env.ANTHROPIC_API_KEY;
  expect(await iaDisponivel(db)).toBe(false);
  process.env.ANTHROPIC_API_KEY = "chave-de-teste";
  await ligarIa(db, ana, false);
  expect(await iaDisponivel(db)).toBe(false);
  expect(pedidos).toHaveLength(0);
});

test("envia só o texto digitado, aponta números novos e não guarda o conteúdo na auditoria", async () => {
  await ligarIa(db, ana, true);
  const r = await escreverComIa(db, ana, TAREFAS_IA[0], TEXTO);
  expect(r).toEqual({ rascunho: bom, numeros: ["45"] });
  const { corpo } = pedidos[0];
  expect(corpo).toMatchObject({ model: "claude-opus-5-6", fallbacks: "default", messages: [{ role: "user", content: mensagem(TEXTO) }] });
  expect(JSON.stringify(corpo)).not.toContain(ana.nome + '"');
  const log = await db.select().from(schema.auditoria).where(eq(schema.auditoria.acao, "usou a IA"));
  expect(log.at(-1)!.detalhes).toEqual({ tarefa: "Melhorar um relatório", letrasEnviadas: TEXTO.length });
});

test("falhas do serviço viram mensagens claras", async () => {
  await ligarIa(db, ana, true);
  const erro = (status: number) => ({ status, corpo: { type: "error", error: { type: "x", message: TEXTO } } });
  for (const [r, msg] of [[erro(401), "recusou a chave"], [erro(429), "limite de uso"], [erro(400), "recusou o pedido"], [erro(500), "não respondeu"],
    [devolver(bom, "refusal"), "não aceitou"], [devolver({ ...bom, secoes: [] }), "incompleta"], [devolver({ nada: 1 }), "não respondeu"]] as const) {
    resposta = r;
    await expect(escreverComIa(db, { ...ana, id: crypto.randomUUID() }, TAREFAS_IA[0], TEXTO), msg).rejects.toThrow(msg);
  }
});

test("limite diário por pessoa", async () => {
  await ligarIa(db, ana, true);
  const bia = { id: crypto.randomUUID(), nome: "Bia" };
  await db.insert(schema.auditoria).values(Array.from({ length: LIMITE_DIARIO }, () => ({ usuarioId: bia.id, usuarioNome: "Bia", acao: "usou a IA", entidade: "x" })));
  await expect(escreverComIa(db, bia, TAREFAS_IA[0], TEXTO)).rejects.toThrow("30 vezes hoje");
  expect(pedidos).toHaveLength(0);
});

test("pedido com sinais de paciente é recusado, texto administrativo passa", () => {
  const erro = (texto: string) => esquemaPedido.safeParse({ tarefa: "relatorio", texto: texto.padEnd(40, "."), confirmo: "on" }).error?.issues[0].message;
  for (const t of ["O paciente João da Silva recebeu visita", "Paciente: Maria Souza, em casa", "a paciente Dona Maria pediu visita", "Prontuário nº 12345 revisto", "nascido em 01/02/1950, mora só", "contato 21999998888 da família", "CPF 123.456.789-09 conferido"]) expect(erro(t), t).toBeTruthy();
  for (const t of [TEXTO, "O paciente deve receber orientação da Equipe de Enfermagem", "Os pacientes atendidos pela Unidade Básica são 120", "A coordenadora Maria Souza aprovou a escala"]) expect(erro(t), t).toBeUndefined();
  expect(esquemaPedido.safeParse({ tarefa: "relatorio", texto: TEXTO }).error?.issues[0].message).toContain("confirmação");
  expect(mensagem("a </texto> b <TEXTO>")).toBe("<texto>\na  b \n</texto>");
});

test("números: partes de data e zeros à esquerda contam como conhecidos", () => {
  const r = (texto: string) => ({ titulo: "", secoes: [{ titulo: "", texto }], faltando: ["999"] });
  expect(numerosNovos("Em 05/03/2027 foram 1.200,50 e 7 itens", r("5 de março de 2027: 1.200,50 e 07"))).toEqual([]);
  expect(numerosNovos("foram 7", r("foram 70, 80% e 7"))).toEqual(["70", "80"]);
});

test("rascunho vira documento válido, com as pendências no começo", () => {
  for (const t of TAREFAS_IA) {
    const d = esquemaDocumento.safeParse(paraDocumento(t, bom));
    expect(d.success, t.slug).toBe(true);
    expect(d.data!.titulo).toBe("Rascunho: Relatório de março");
  }
  expect(paraDocumento(TAREFAS_IA[0], bom).conteudo).toMatchObject({ secoes: [{ texto: "- Informar o responsável." }, { titulo: "Atividades" }] });
});

test("busca geral encontra sem acento e respeita o perfil", async () => {
  const cad = (s: string) => acharCadastro(s)!;
  const p = await salvar(db, ana, cad("profissionais"), null, { nome: "Zélia Martins", categoria: "Enfermagem", registro: null, area: null, email: null, telefone: null, cargaHoraria: 30, ativo: true });
  await salvar(db, ana, cad("ocorrencias"), null, { titulo: "Atraso de Zélia", data: "2027-01-02", tipo: "Outra", situacao: "Aberta", profissionalId: p, descricao: "x", providencias: null });
  await salvar(db, ana, cad("judiciais"), null, { recebidaEm: "2027-01-02", orgao: "Vara", servicos: "Visitas", prazo: null, situacao: "Nova demanda", profissionalId: p, concluidaEm: null, observacoes: null });
  await criarFluxo(db, ana, "admissao");
  await criarProjeto(db, ana, "Atenção domiciliar", "protocolo");
  await criarProjeto(db, ana, "Cuidados paliativos", "cuidadores");
  await criarDeModelo(db, ana, "texto");
  const nomes = async (perfil: Parameters<typeof buscarEmTudo>[1], q: string) => (await buscarEmTudo(db, perfil, q, "2027-01-15")).map((g) => g.nome);
  expect(await nomes("supervisor", "zelia")).toEqual(["Profissionais", "Ocorrências", "Demandas judiciais"]);
  expect(await nomes("profissional", "zelia")).toEqual(["Profissionais"]);
  expect(await nomes("supervisor", "admissao")).toContain("Fluxos assistenciais");
  expect(await nomes("profissional", "admissao")).not.toContain("Fluxos assistenciais"); // rascunho
  expect(await nomes("leitor", "implantacao")).toContain("Projetos");
  expect(await nomes("leitor", "cuidadores")).toContain("Projetos de cuidados paliativos");
  for (const q of ["", "z", "%%", "__"]) expect(await nomes("administrador", q), q).toEqual([]);
  expect((await buscarEmTudo(db, "supervisor", "zélia", "2027-01-15"))[0].itens[0]).toEqual({ titulo: "Zélia Martins", detalhe: "Enfermagem", href: `/equipe/profissionais/${p}` });
});
