import { z } from "zod";
import { AVISO_IDENTIFICADOR, limparTexto, temIdentificador } from "./identificadores";

export const CATEGORIAS_DOC = [
  "Relatórios", "Atas de reunião", "Planos de ação", "Projetos assistenciais", "Protocolos institucionais",
  "Fluxos operacionais", "Cuidados paliativos", "Planilhas", "Outros",
];

export const texto = (max: number, oQue: string) =>
  z.string().transform(limparTexto).pipe(z.string().max(max, `${oQue}: use até ${max} caracteres.`).refine((t) => !temIdentificador(t), AVISO_IDENTIFICADOR));

const secao = z.object({ titulo: texto(200, "Título da seção"), texto: texto(20_000, "Texto da seção"), ajuda: z.string().max(500).optional() });

export const esquemaConteudo = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("texto"), secoes: z.array(secao).min(1, "Mantenha pelo menos uma seção.").max(50, "Use até 50 seções.") }),
  z.object({
    tipo: z.literal("planilha"),
    colunas: z.array(texto(100, "Nome da coluna")).min(1, "Mantenha pelo menos uma coluna.").max(15, "Use até 15 colunas."),
    linhas: z.array(z.array(texto(1000, "Célula"))).max(500, "Use até 500 linhas."),
  }).refine((p) => p.linhas.every((l) => l.length === p.colunas.length), "A planilha tem linhas incompletas. Recarregue a página."),
]);
export type Conteudo = z.infer<typeof esquemaConteudo>;

export const esquemaDocumento = z.object({
  titulo: texto(160, "Título").pipe(z.string().trim().min(3, "Informe um título com pelo menos 3 letras.")),
  categoria: z.enum(CATEGORIAS_DOC, "Escolha uma categoria."),
  modelo: z.boolean(),
  conteudo: esquemaConteudo,
});
export type DadosDocumento = z.infer<typeof esquemaDocumento>;

export const FORMATOS = { texto: ["pdf", "docx"], planilha: ["pdf", "xlsx"] } as const;
export type Formato = "pdf" | "docx" | "xlsx";

/** "1.234,5" vira número no Excel; códigos como "007" e datas continuam texto. */
export function comoNumero(celula: string): number | null {
  const t = celula.trim();
  if (!/^-?(0|[1-9]\d{0,2}(\.\d{3})+|[1-9]\d{0,14})(,\d{1,6})?$/.test(t)) return null;
  return Number(t.replace(/\./g, "").replace(",", "."));
}
