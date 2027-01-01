import { z } from "zod";
import { AVISO_IDENTIFICADOR, limparTexto, temIdentificador } from "./identificadores";

export const NOTAS = [
  { nome: "otimo", rotulo: "Ótimo" }, { nome: "bom", rotulo: "Bom" }, { nome: "regular", rotulo: "Regular" }, { nome: "ruim", rotulo: "Ruim" },
] as const;
export type Notas = Record<(typeof NOTAS)[number]["nome"], number>;

const quantidade = z.string().trim().transform((t) => t || "0").pipe(z.string().regex(/^\d{1,4}$/, "Escreva um número inteiro, como 12.").transform(Number));
const texto = z.string().transform(limparTexto).pipe(
  z.string().trim().max(3000, "Use até 3000 caracteres.").refine((t) => !temIdentificador(t), AVISO_IDENTIFICADOR).transform((t) => t || null),
);

export const esquemaPresenca = z.object({ presentes: z.array(z.uuid("Lista de participantes inválida.")).max(500), externos: quantidade });
export const esquemaAvaliacao = z.object({
  otimo: quantidade, bom: quantidade, regular: quantidade, ruim: quantidade, funcionou: texto, melhorar: texto, aplicacao: texto,
});
export type DadosAvaliacao = z.infer<typeof esquemaAvaliacao>;

export const respostas = (n: Notas) => n.otimo + n.bom + n.regular + n.ruim;
/** Percentual de respostas Ótimo ou Bom. Sem respostas, não há percentual. */
export const satisfacao = (n: Notas) => (respostas(n) ? Math.round(((n.otimo + n.bom) / respostas(n)) * 100) : null);

/** Semanas completas, de segunda a domingo, que cobrem o mês "AAAA-MM". */
export function semanasDoMes(mes: string): string[][] {
  const primeiro = new Date(`${mes}-01T00:00:00Z`), dia = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
  const inicio = dia(primeiro, -((primeiro.getUTCDay() + 6) % 7));
  const semanas: string[][] = [];
  for (let i = 0; i === 0 || dia(inicio, i).toISOString().slice(0, 7) === mes; i += 7) {
    semanas.push(Array.from({ length: 7 }, (_, k) => dia(inicio, i + k).toISOString().slice(0, 10)));
  }
  return semanas;
}
