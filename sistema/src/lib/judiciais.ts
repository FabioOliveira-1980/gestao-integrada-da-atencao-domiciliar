import { diasEntre, formatarData } from "./datas";

export const SITUACOES = [
  "Nova demanda", "Em análise técnica", "Aguardando informações", "Relatório em elaboração",
  "Encaminhada ao setor responsável", "Pendente", "Cumprida", "Encerrada",
];
export const SITUACOES_FINAIS = ["Cumprida", "Encerrada"];
export const DIAS_DE_ALERTA = 7;

export function situacaoDoPrazo(d: { prazo: string | null; situacao: string }, hoje: string) {
  if (!d.prazo) return { texto: "Sem prazo", nivel: "normal" as const };
  if (SITUACOES_FINAIS.includes(d.situacao)) return { texto: formatarData(d.prazo), nivel: "normal" as const };
  const dias = diasEntre(hoje, d.prazo);
  if (dias < 0) return { texto: `Vencida há ${-dias} ${dias === -1 ? "dia" : "dias"}`, nivel: "vencida" as const };
  if (dias === 0) return { texto: "Vence hoje", nivel: "proxima" as const };
  if (dias <= DIAS_DE_ALERTA) return { texto: `Vence em ${dias} ${dias === 1 ? "dia" : "dias"}`, nivel: "proxima" as const };
  return { texto: formatarData(d.prazo), nivel: "normal" as const };
}
