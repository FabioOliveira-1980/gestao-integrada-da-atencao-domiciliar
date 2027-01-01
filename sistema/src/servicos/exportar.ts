import path from "node:path";
import { AlignmentType, Document, Footer, HeadingLevel, Packer, PageNumber, Paragraph, TextRun } from "docx";
import pdfmake from "pdfmake";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import writeExcelFile from "write-excel-file/node";
import { desenhar, paraSvg, type Desenho } from "@/lib/desenho-fluxo";
import { comoNumero, type Conteudo, type Formato } from "@/lib/documentos";
import type { Etapa } from "@/lib/fluxos";

const AZUL = "#193B50", VERDE_CLARO = "#DCEBE8", SUAVE = "#566670";
const MARCA = "GESTÃO AD, Gestão Integrada da Atenção Domiciliar";

export type Arquivo = {
  titulo: string; subtitulo: string; conteudo: Conteudo;
  /** Modelo em branco: imprime a orientação de cada seção e deixa espaço para escrever. */
  emBranco?: boolean;
  /** Largura relativa das colunas no PDF. Sem isto, todas ficam iguais. */
  pesos?: number[];
  /** Texto claro atravessado na página do PDF, como RASCUNHO. */
  marca?: string;
  /** Fluxograma, desenhado no fim do PDF. */
  desenho?: Etapa[];
};

const fontes = path.join(process.cwd(), "node_modules", "pdfmake", "fonts", "Roboto");
const fonte = (nome: string) => path.join(/* turbopackIgnore: true */ fontes, `Roboto-${nome}.ttf`);
pdfmake.setFonts({ Roboto: { normal: fonte("Regular"), bold: fonte("Medium"), italics: fonte("Italic"), bolditalics: fonte("MediumItalic") } });
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy((p) => path.resolve(p).startsWith(fontes));

const AREA_DESENHO = { largura: 495, altura: 690 };
const MENOR_ESCALA = 0.55; // abaixo disso a letra fica pequena demais no papel

/** Faixas do desenho que cabem em cada página, cortadas sempre entre uma fileira e outra. */
export function paginasDoDesenho(d: Desenho): { escala: number; faixas: [number, number][] } {
  const cheia = Math.min(1, AREA_DESENHO.largura / d.w);
  const inteira = Math.min(cheia, AREA_DESENHO.altura / d.h);
  if (inteira >= Math.min(MENOR_ESCALA, cheia)) return { escala: inteira, faixas: [[0, d.h]] };
  const faixas: [number, number][] = [];
  const cabe = AREA_DESENHO.altura / cheia;
  for (let y = 0; y < d.h;) {
    const fim = d.h - y <= cabe ? d.h : d.cortes.filter((c) => c > y && c <= y + cabe).pop() ?? y + cabe;
    faixas.push([y, fim]);
    y = fim;
  }
  return { escala: cheia, faixas };
}

function fluxograma(etapas: Etapa[]): Content[] {
  const d = desenhar(etapas);
  const { escala, faixas } = paginasDoDesenho(d);
  return faixas.flatMap((f, i): Content[] => [
    { text: faixas.length > 1 ? `Fluxograma, parte ${i + 1} de ${faixas.length}` : "Fluxograma", fontSize: 13, bold: true, color: AZUL, pageBreak: "before", margin: [0, 0, 0, 10] },
    { svg: paraSvg(d, "Roboto", f), width: d.w * escala, alignment: "center" },
  ]);
}

async function pdf(a: Arquivo): Promise<Buffer> {
  const c = a.conteudo;
  const deitado = c.tipo === "planilha" && c.colunas.length > 4;
  const tamanho = c.tipo === "planilha" && c.colunas.length > 9 ? 7 : 9;
  // Largura fixa por coluna; palavra maior que a coluna ganha pontos de quebra invisíveis, para nada sair cortado.
  const nColunas = c.tipo === "planilha" ? c.colunas.length : 1;
  const pesos = a.pesos ?? Array<number>(nColunas).fill(1);
  const util = (deitado ? 842 : 595) - 100 - 9 * nColunas;
  const larguras = pesos.map((p) => (util * p) / pesos.reduce((x, y) => x + y, 0));
  const quebrar = (t: string, i: number) =>
    t.replace(new RegExp(`\\S{${Math.max(3, Math.floor(larguras[i] / (tamanho * 0.62)))}}(?=\\S)`, "g"), "$&\u200b");
  const corpo: Content[] = c.tipo === "texto"
    ? c.secoes.flatMap((s): Content[] => [
        ...(s.titulo ? [{ text: s.titulo, fontSize: 13, bold: true, color: AZUL, margin: [0, 12, 0, 4] as [number, number, number, number], headlineLevel: 1 }] : []),
        ...(a.emBranco
          ? [{ text: s.ajuda ?? "", italics: true, fontSize: 9, color: SUAVE, margin: [0, 0, 0, 70] as [number, number, number, number] }]
          // Blocos curtos, como as etapas de um fluxo, não se partem entre duas páginas.
          : s.texto.split("\n\n").map((t, i, todos): Content => ({
              stack: [{ text: t || " ", lineHeight: 1.3, preserveLeadingSpaces: true }], unbreakable: t.length < 600 && t.split("\n").length < 8,
              margin: [0, 0, 0, i < todos.length - 1 ? 12 : 0],
            }))),
      ])
    : [{
        table: {
          headerRows: 1, widths: larguras, dontBreakRows: true,
          heights: (linha) => (a.emBranco && linha > 0 ? 24 : "auto"), // espaço para escrever à mão
          body: [
            c.colunas.map((t, i) => ({ text: quebrar(t, i), bold: true, color: AZUL, fillColor: VERDE_CLARO })),
            ...c.linhas.map((l) => l.map((t, i) => ({ text: quebrar(t, i) || " ", alignment: comoNumero(t.replace(/\*$/, "")) === null ? "left" as const : "right" as const }))),
          ],
        },
        layout: { hLineColor: () => "#B8C4CA", vLineColor: () => "#B8C4CA", hLineWidth: () => 0.5, vLineWidth: () => 0.5 },
        fontSize: tamanho,
      }];
  const definicao: TDocumentDefinitions = {
    info: { title: a.titulo }, language: "pt-BR", pageSize: "A4", pageOrientation: deitado ? "landscape" : "portrait",
    pageMargins: [50, 50, 50, 55], defaultStyle: { font: "Roboto", fontSize: 11 },
    footer: (pagina, total) => ({
      columns: [{ text: MARCA }, { text: `Página ${pagina} de ${total}`, alignment: "right" }], fontSize: 8, color: SUAVE, margin: [50, 20, 50, 0],
    }),
    pageBreakBefore: (no, outros) => no.headlineLevel === 1 && outros.getFollowingNodesOnPage().length === 0,
    content: [
      { text: a.titulo, fontSize: 18, bold: true, color: AZUL },
      { text: a.subtitulo, fontSize: 9, color: SUAVE, margin: [0, 3, 0, 12] },
      ...corpo,
      ...(a.desenho ? fluxograma(a.desenho) : []),
    ],
    ...(a.marca ? { watermark: { text: a.marca, color: AZUL, opacity: 0.06, bold: true } } : {}),
  };
  return pdfmake.createPdf(definicao).getBuffer();
}

async function docx(a: Arquivo): Promise<Buffer> {
  if (a.conteudo.tipo !== "texto") throw new Error("Formato incompatível.");
  const cor = AZUL.slice(1), suave = SUAVE.slice(1);
  const paragrafos = a.conteudo.secoes.flatMap((s) => [
    ...(s.titulo ? [new Paragraph({ text: s.titulo, heading: HeadingLevel.HEADING_1 })] : []),
    ...(a.emBranco
      ? [new Paragraph({ children: [new TextRun({ text: s.ajuda ?? "", italics: true, size: 18, color: suave })] }), new Paragraph(""), new Paragraph("")]
      : s.texto.split("\n").map((t) => new Paragraph({ children: [new TextRun(t)] }))),
  ]);
  const titulo = (size: number, before: number) => ({ run: { size, bold: true, color: cor, font: "Calibri" }, paragraph: { spacing: { before, after: 80 }, keepNext: true } });
  return Packer.toBuffer(new Document({
    title: a.titulo, creator: "GESTÃO AD",
    styles: { default: {
      document: { run: { font: "Calibri", size: 22, language: { value: "pt-BR" } }, paragraph: { spacing: { after: 100, line: 276 } } },
      title: titulo(36, 0), heading1: titulo(26, 240),
    } },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
      footers: { default: new Footer({ children: [new Paragraph({
        alignment: AlignmentType.RIGHT,
        children: [new TextRun({ size: 16, color: suave, children: [`${MARCA}. Página `, PageNumber.CURRENT, " de ", PageNumber.TOTAL_PAGES] })],
      })] }) },
      children: [
        new Paragraph({ text: a.titulo, heading: HeadingLevel.TITLE }),
        new Paragraph({ children: [new TextRun({ text: a.subtitulo, size: 18, color: suave })] }),
        ...paragrafos,
      ],
    }],
  }));
}

async function xlsx(a: Arquivo): Promise<Buffer> {
  const c = a.conteudo;
  if (c.tipo !== "planilha") throw new Error("Formato incompatível.");
  const largura = (i: number) => Math.min(50, Math.max(12, ...[c.colunas[i], ...c.linhas.map((l) => l[i])].map((t) => t.length + 2)));
  return writeExcelFile([
    c.colunas.map((t) => ({ value: t, type: String, fontWeight: "bold" as const, backgroundColor: VERDE_CLARO, color: AZUL, wrap: true })),
    ...c.linhas.map((l) => l.map((t) => {
      const n = comoNumero(t);
      if (!t) return null;
      // Texto sempre gravado como texto: uma célula que comece com "=" não vira fórmula.
      return n === null ? { value: t, type: String, wrap: true } : { value: n, type: Number };
    })),
  ], { columns: c.colunas.map((_, i) => ({ width: largura(i) })), stickyRowsCount: 1, sheet: "Planilha" }).toBuffer();
}

const GERADORES = { pdf, docx, xlsx };
export const TIPO_MIME: Record<Formato, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
export const gerarArquivo = (a: Arquivo, formato: Formato) => GERADORES[formato](a);
