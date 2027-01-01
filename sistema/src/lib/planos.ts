import { z } from "zod";
import { texto } from "./documentos";
import { data, SITUACOES_ETAPA, SITUACOES_PROJETO } from "./projetos";

/** Valor em reais. Vazio é "não informado" (null), diferente de zero; texto inválido devolve undefined. */
export function lerReais(t: string): number | null | undefined {
  const v = t.trim().replace(/^R\$\s*/i, "");
  if (!v) return null;
  if (!/^(\d{1,3}(\.\d{3})+|\d{1,9})(,\d{1,2})?$/.test(v)) return undefined;
  return Number(v.replace(/\./g, "").replace(",", "."));
}
export const formatarReais = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const AVISO_REAIS = "Escreva só o valor, como 150 ou 1.200,50.";

const esquemaAcao = z.object({
  oQue: texto(300, "O que será feito").pipe(z.string().trim().min(1, "Escreva o que será feito.")),
  porQue: texto(1000, "Por que"), onde: texto(200, "Onde"), inicio: data("Início"), fim: data("Prazo"),
  quem: texto(120, "Quem"), como: texto(2000, "Como"),
  quanto: texto(30, "Quanto custará").refine((t) => lerReais(t) !== undefined, `Quanto custará: ${AVISO_REAIS.toLowerCase()}`),
  situacao: z.enum(SITUACOES_ETAPA, "Escolha a situação da ação."),
}).refine((a) => !a.inicio || !a.fim || a.fim >= a.inicio, "O prazo não pode ser anterior ao início.");
export type AcaoPlano = z.infer<typeof esquemaAcao>;

export const esquemaPlano = z.object({
  nome: texto(160, "Nome do plano").pipe(z.string().trim().min(3, "Informe o nome do plano.")),
  objetivo: texto(1000, "Objetivo"), meta: texto(1000, "Meta"), responsavel: texto(200, "Responsável"),
  situacao: z.enum(SITUACOES_PROJETO, "Escolha a situação."),
  projetoId: z.uuid("Escolha um projeto da lista.").nullable(),
  acoes: z.array(esquemaAcao).max(60, "Use até 60 ações."),
}).superRefine((p, ctx) => {
  const erro = (message: string) => ctx.addIssue({ code: "custom", message });
  if (p.situacao !== "Em andamento" && p.situacao !== "Concluído") return;
  if (!p.acoes.length) erro(`Para a situação ${p.situacao}, cadastre pelo menos uma ação.`);
  const i = p.acoes.findIndex((a) => !a.quem.trim() || !a.fim);
  if (i >= 0) erro(`Para a situação ${p.situacao}, toda ação precisa de responsável e prazo. Confira a ação ${i + 1}.`);
  if (p.situacao === "Concluído" && p.acoes.some((a) => a.situacao !== "Concluída")) erro("Ainda há ações não concluídas. Atualize as ações ou retire as que não serão feitas.");
});
export type DadosPlano = z.infer<typeof esquemaPlano>;

/** Soma só o que foi informado e diz quantas ações ficaram sem valor. */
export function custo(acoes: AcaoPlano[]) {
  const valores = acoes.map((a) => lerReais(a.quanto)).filter((v): v is number => typeof v === "number");
  return { total: valores.reduce((s, v) => s + Math.round(v * 100), 0) / 100, informados: valores.length, semValor: acoes.length - valores.length };
}
export function textoCusto(acoes: AcaoPlano[]) {
  const c = custo(acoes);
  if (!c.informados) return "Nenhum custo informado";
  return `Custo informado: R$ ${formatarReais(c.total)}${c.semValor ? ` (${c.semValor === 1 ? "1 ação sem valor" : `${c.semValor} ações sem valor`})` : ""}`;
}

export const ACAO_EM_BRANCO: AcaoPlano = { oQue: "", porQue: "", onde: "", inicio: null, fim: null, quem: "", como: "", quanto: "", situacao: SITUACOES_ETAPA[0] };
export const PLANO_EM_BRANCO: DadosPlano = { nome: "Novo plano de ação", objetivo: "", meta: "", responsavel: "", situacao: "Em elaboração", projetoId: null, acoes: [] };

const modelo = (slug: string, nome: string, objetivo: string, acoes: [string, string, string][]) => ({
  slug, dados: { ...PLANO_EM_BRANCO, nome, objetivo, acoes: acoes.map(([oQue, porQue, como]) => ({ ...ACAO_EM_BRANCO, oQue, porQue, como })) } satisfies DadosPlano,
});
/** Os modelos trazem o quê, o porquê e o como. Responsáveis, prazos, locais e custos são do serviço. */
export const MODELOS_PLANO = [
  modelo("capacitacao", "Preparar uma capacitação", "Deixar tudo pronto para realizar e avaliar o encontro.", [
    ["Definir o tema e o objetivo", "Para o encontro responder a uma necessidade da equipe.", "Conversa com a equipe e a supervisão."],
    ["Convidar o facilitador", "Para garantir conteúdo e data.", "Contato e confirmação por escrito."],
    ["Reservar local e material", "Para evitar imprevistos no dia.", "Verificar espaço, equipamento e impressões."],
    ["Divulgar e inscrever a equipe", "Para organizar a escala e a participação.", "Cadastrar a capacitação no sistema e marcar os inscritos."],
    ["Realizar e registrar a presença", "Para acompanhar a participação.", "Imprimir a lista de presença e lançar depois do encontro."],
    ["Avaliar o encontro", "Para melhorar os próximos.", "Ficha anônima, com as respostas somadas no sistema."],
  ]),
  modelo("prazos", "Organizar a resposta às demandas judiciais", "Responder às demandas dentro do prazo, com papéis definidos.", [
    ["Definir quem recebe e registra as demandas", "Para nenhuma demanda ficar sem registro.", "Nomear titular e substituto."],
    ["Combinar o caminho da resposta", "Para cada um saber a sua parte.", "Descrever o fluxo e aprovar com a gestão."],
    ["Conferir os prazos com frequência definida", "Para agir antes do vencimento.", "Consultar os alertas do Painel em dia fixo."],
    ["Revisar o que atrasou", "Para corrigir a causa.", "Discutir os casos sem identificar pacientes."],
  ]),
  modelo("melhoria", "Melhorar um processo de trabalho", "Resolver um problema do processo e confirmar o resultado.", [
    ["Descrever o problema e como ele é medido", "Para todos partirem da mesma informação.", "Usar dados do próprio serviço."],
    ["Encontrar as causas principais", "Para agir na causa.", "Reunião com quem faz o trabalho."],
    ["Escolher e testar uma mudança", "Para aprender antes de ampliar.", "Teste pequeno, com período definido."],
    ["Medir de novo e comparar", "Para saber se melhorou.", "Mesma medida usada no início."],
    ["Padronizar o que deu certo", "Para a melhoria continuar.", "Atualizar o fluxo ou o protocolo e avisar a equipe."],
  ]),
];
