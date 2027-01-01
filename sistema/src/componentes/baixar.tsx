import { Download } from "lucide-react";

const NOMES = { pdf: "PDF", docx: "Word", xlsx: "Excel" };
/** Botões de baixar o que está salvo. `rotulo` vem antes do formato, como em "Ata em PDF". */
export const Baixar = ({ base, formatos, rotulo }: { base: string; formatos: (keyof typeof NOMES)[]; rotulo?: string }) => (
  <>{formatos.map((f) => <a key={f} download className="botao-claro" href={`${base}/${f}`}><Download className="size-5" aria-hidden />{rotulo ? `${rotulo} em ${NOMES[f]}` : NOMES[f]}</a>)}</>
);
