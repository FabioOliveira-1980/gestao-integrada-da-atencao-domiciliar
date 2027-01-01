import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { and, count, eq, gte } from "drizzle-orm";
import type { Banco } from "@/db";
import { auditoria, configuracoes } from "@/db/schema";
import { hoje } from "@/lib/datas";
import { esquemaRascunho, instrucoes, LIMITE_DIARIO, mensagem, numerosNovos, type Rascunho, type TarefaIa } from "@/lib/ia";
import { ErroDeRegra, registrar, type Autor } from "./usuarios";

const MODELO = "claude-opus-5-6";
const ACAO = "usou a IA";
const ENTIDADE = "assistente de escrita";

/** Duas travas: a chave fica no servidor e o administrador precisa ligar na tela. */
export const temChave = () => !!process.env.ANTHROPIC_API_KEY;

export async function iaLigada(db: Banco) {
  const [c] = await db.select({ valor: configuracoes.valor }).from(configuracoes).where(eq(configuracoes.chave, "ia"));
  return (c?.valor as { ligada?: boolean } | undefined)?.ligada === true;
}
export const iaDisponivel = async (db: Banco) => temChave() && (await iaLigada(db));

export async function ligarIa(db: Banco, autor: Autor, ligada: boolean) {
  if (ligada && !temChave()) throw new ErroDeRegra("Falta a chave do serviço de IA no servidor. Veja as instruções em PUBLICACAO.md.");
  await db.transaction(async (tx) => {
    const novo = { valor: { ligada }, alteradoPor: autor.nome, atualizadoEm: new Date() };
    await tx.insert(configuracoes).values({ chave: "ia", ...novo }).onConflictDoUpdate({ target: configuracoes.chave, set: novo });
    await registrar(tx, autor, ligada ? "ligou a IA" : "desligou a IA", "sistema");
  });
}

const inicioDoDia = () => new Date(`${hoje()}T00:00:00-03:00`);
export async function usosHoje(db: Banco, usuarioId: string) {
  const [{ n }] = await db.select({ n: count() }).from(auditoria).where(and(eq(auditoria.acao, ACAO), eq(auditoria.usuarioId, usuarioId), gte(auditoria.em, inicioDoDia())));
  return n;
}

export type RespostaIa = { rascunho: Rascunho; numeros: string[] };

/** Envia somente o texto digitado. A auditoria guarda quem usou e o tamanho, nunca o conteúdo. */
export async function escreverComIa(db: Banco, autor: Autor, tarefa: TarefaIa, texto: string): Promise<RespostaIa> {
  if (!(await iaDisponivel(db))) throw new ErroDeRegra("O assistente está desligado. Fale com o administrador.");
  if ((await usosHoje(db, autor.id)) >= LIMITE_DIARIO) throw new ErroDeRegra(`Você já usou o assistente ${LIMITE_DIARIO} vezes hoje. Tente de novo amanhã.`);
  await registrar(db, autor, ACAO, ENTIDADE, undefined, { tarefa: tarefa.nome, letrasEnviadas: texto.length });

  const cliente = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, baseURL: process.env.IA_ENDERECO || "https://api.anthropic.com", timeout: 120_000, maxRetries: 1 });
  let r;
  try {
    r = await cliente.beta.messages.parse({
      model: MODELO, max_tokens: 16_000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      system: instrucoes(tarefa), messages: [{ role: "user", content: mensagem(texto) }],
      output_config: { effort: "medium", format: betaZodOutputFormat(esquemaRascunho) },
    });
  } catch (e) {
    throw new ErroDeRegra(explicar(e));
  }
  if (r.stop_reason === "refusal") throw new ErroDeRegra("O serviço de IA não aceitou este texto. Reescreva o pedido ou faça sem o assistente.");
  if (r.stop_reason === "max_tokens") throw new ErroDeRegra("O texto é longo demais para uma resposta só. Envie em partes menores.");
  if (r.stop_reason !== "end_turn" || !r.parsed_output?.secoes.length) throw new ErroDeRegra("A resposta veio incompleta. Tente de novo.");
  return { rascunho: r.parsed_output, numeros: numerosNovos(texto, r.parsed_output) };
}

function explicar(e: unknown) {
  // Só o tipo da falha vai para o registro do servidor: a mensagem original pode repetir o texto enviado.
  console.error("Falha no serviço de IA:", e instanceof Error ? e.name : "erro", e instanceof Anthropic.APIError ? e.status : "");
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return "O serviço de IA recusou a chave do sistema. Avise o administrador.";
  if (e instanceof Anthropic.RateLimitError) return "O serviço de IA está no limite de uso. Espere alguns minutos e tente de novo.";
  if (e instanceof Anthropic.APIConnectionError) return "Não foi possível falar com o serviço de IA. Confira a internet e tente de novo.";
  if (e instanceof Anthropic.BadRequestError) return "O serviço de IA recusou o pedido. Avise o administrador: pode faltar crédito ou configuração na conta.";
  return "O serviço de IA não respondeu como esperado. Tente de novo em alguns minutos.";
}
