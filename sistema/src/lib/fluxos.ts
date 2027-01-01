import { z } from "zod";
import { dataValida } from "./datas";
import { texto } from "./documentos";
import type { Perfil } from "./permissoes";

export const SITUACOES_FLUXO = ["Rascunho", "Vigente", "Arquivado"];
export const TIPOS_DE_ETAPA = { inicio: "Início", etapa: "Etapa", decisao: "Decisão", fim: "Fim" } as const;
export type TipoEtapa = keyof typeof TIPOS_DE_ETAPA;
export const MAX_ETAPAS = 60;
export const MAX_SAIDAS = 4;

const esquemaEtapa = z.object({
  id: z.string().regex(/^[a-z0-9]{1,12}$/),
  tipo: z.enum(["inicio", "etapa", "decisao", "fim"]),
  texto: texto(140, "Texto da etapa"),
  responsavel: texto(80, "Responsável"),
  prazo: texto(40, "Prazo"),
  detalhe: texto(1000, "Orientações"),
  /** `para` vazio é uma saída ainda sem destino. */
  saidas: z.array(z.object({ rotulo: texto(30, "Resposta"), para: z.string().max(12) })).max(MAX_SAIDAS),
});
export type Etapa = z.infer<typeof esquemaEtapa>;

const ficha = {
  titulo: texto(120, "Nome do fluxo").pipe(z.string().trim().min(3, "Informe o nome do fluxo.")),
  objetivo: texto(600, "Objetivo"), responsavel: texto(120, "Responsável pelo fluxo"), prazo: texto(200, "Prazo"),
  setores: texto(600, "Setores envolvidos"), criterios: texto(2000, "Critérios de decisão"),
  documentos: texto(2000, "Documentos necessários"), indicadores: texto(1000, "Indicadores de acompanhamento"),
};
export const CAMPOS_DA_FICHA: { nome: Exclude<keyof typeof ficha, "titulo">; rotulo: string; linhas: number }[] = [
  { nome: "objetivo", rotulo: "Objetivo", linhas: 2 }, { nome: "responsavel", rotulo: "Responsável pelo fluxo", linhas: 1 },
  { nome: "prazo", rotulo: "Prazo", linhas: 1 }, { nome: "setores", rotulo: "Setores envolvidos", linhas: 2 },
  { nome: "criterios", rotulo: "Critérios de decisão", linhas: 4 }, { nome: "documentos", rotulo: "Documentos necessários", linhas: 4 },
  { nome: "indicadores", rotulo: "Indicadores de acompanhamento", linhas: 2 },
];

const estruturaValida = (etapas: Etapa[]) => {
  const ids = new Set(etapas.map((e) => e.id));
  return ids.size === etapas.length && etapas.filter((e) => e.tipo === "inicio").length === 1 && etapas.every((e) =>
    e.saidas.every((s) => !s.para || (ids.has(s.para) && etapas.find((x) => x.id === s.para)!.tipo !== "inicio"))
    && (e.tipo === "fim" ? e.saidas.length === 0 : e.tipo === "decisao" ? e.saidas.length >= 1 : e.saidas.length === 1));
};

export const esquemaFluxo = z.object({
  ...ficha,
  situacao: z.enum(SITUACOES_FLUXO, "Escolha a situação."),
  aprovadoPor: texto(120, "Aprovado por"),
  revisarEm: z.string().nullable().refine((d) => d === null || dataValida(d), "Informe uma data de revisão válida."),
  etapas: z.array(esquemaEtapa).min(1).max(MAX_ETAPAS, `Use até ${MAX_ETAPAS} etapas.`).refine(estruturaValida, "O desenho do fluxo está inconsistente. Recarregue a página."),
}).superRefine((f, ctx) => {
  if (f.situacao !== "Vigente") return;
  const falta = [!f.objetivo.trim() && "objetivo", !f.responsavel.trim() && "responsável", !f.aprovadoPor.trim() && "quem aprovou", !f.revisarEm && "data da próxima revisão"].filter(Boolean);
  if (falta.length) ctx.addIssue({ code: "custom", message: `Para deixar o fluxo Vigente, preencha: ${falta.join(", ")}.` });
  else {
    const p = problemas(f.etapas);
    if (p.length) ctx.addIssue({ code: "custom", message: `Para deixar o fluxo Vigente, corrija o desenho: ${p[0].texto}` });
  }
});
export type DadosFluxo = z.infer<typeof esquemaFluxo>;

/** A equipe só segue fluxo aprovado: o perfil Profissional não vê rascunhos nem arquivados. */
export const podeVerFluxo = (perfil: Perfil, situacao: string) => situacao === "Vigente" || perfil !== "profissional";

export const nomeDaEtapa = (e: Etapa) => e.texto.trim() || (e.tipo === "inicio" ? "Início" : e.tipo === "fim" ? "Fim" : "Sem texto");

/** O que ainda impede o fluxo de ser seguido do começo ao fim. */
export function problemas(etapas: Etapa[]): { id: string; texto: string }[] {
  const p: { id: string; texto: string }[] = [];
  const por = new Map(etapas.map((e) => [e.id, e]));
  const vistos = new Set<string>();
  const fila = etapas.filter((e) => e.tipo === "inicio").map((e) => e.id);
  while (fila.length) {
    const id = fila.pop()!;
    if (vistos.has(id)) continue;
    vistos.add(id);
    por.get(id)?.saidas.forEach((s) => s.para && fila.push(s.para));
  }
  // De trás para a frente: quem consegue chegar a algum fim.
  const chega = new Set(etapas.filter((e) => e.tipo === "fim").map((e) => e.id));
  for (let mudou = true; mudou;) {
    mudou = false;
    for (const e of etapas) if (!chega.has(e.id) && e.saidas.some((s) => chega.has(s.para))) { chega.add(e.id); mudou = true; }
  }
  for (const e of etapas) {
    const nome = `“${nomeDaEtapa(e)}”`;
    if ((e.tipo === "etapa" || e.tipo === "decisao") && !e.texto.trim()) p.push({ id: e.id, texto: "há uma etapa sem texto." });
    if (e.saidas.some((s) => !s.para)) p.push({ id: e.id, texto: `${nome} não diz qual é o próximo passo.` });
    else if (!chega.has(e.id)) p.push({ id: e.id, texto: `${nome} não leva a nenhum fim.` });
    if (e.tipo === "decisao" && (e.saidas.length < 2 || e.saidas.some((s) => !s.rotulo.trim()))) p.push({ id: e.id, texto: `a decisão ${nome} precisa de pelo menos duas respostas com nome.` });
    if (!vistos.has(e.id)) p.push({ id: e.id, texto: `nenhum caminho chega a ${nome}.` });
  }
  return p;
}

const novoId = (etapas: Etapa[]) => {
  let n = etapas.length;
  while (etapas.some((e) => e.id === `e${n}`)) n++;
  return `e${n}`;
};

/** Coloca uma etapa nova entre `id` e o destino da saída `k`. Em uma decisão, o destino antigo fica na primeira resposta. */
export function inserir(etapas: Etapa[], id: string, k: number, tipo: "etapa" | "decisao" | "fim"): { etapas: Etapa[]; novo: string } {
  const novo = novoId(etapas);
  const antigo = etapas.find((e) => e.id === id)?.saidas[k]?.para ?? "";
  const nova: Etapa = {
    id: novo, tipo, texto: "", responsavel: "", prazo: "", detalhe: "",
    saidas: tipo === "fim" ? [] : tipo === "etapa" ? [{ rotulo: "", para: antigo }] : [{ rotulo: "Sim", para: antigo }, { rotulo: "Não", para: "" }],
  };
  const i = etapas.findIndex((e) => e.id === id);
  const lista = etapas.map((e) => e.id === id ? { ...e, saidas: e.saidas.map((s, j) => j === k ? { ...s, para: novo } : s) } : e);
  lista.splice(i + 1, 0, nova);
  return { etapas: lista, novo };
}

/** Quem apontava para a etapa retirada passa a apontar para o passo seguinte dela, quando só existe um. */
export function retirar(etapas: Etapa[], id: string): Etapa[] {
  const alvo = etapas.find((e) => e.id === id);
  if (!alvo || alvo.tipo === "inicio") return etapas;
  const destinos = [...new Set(alvo.saidas.map((s) => s.para).filter((p) => p && p !== id))];
  const seguinte = destinos.length === 1 ? destinos[0] : "";
  return etapas.filter((e) => e.id !== id).map((e) => ({
    ...e, saidas: e.saidas.map((s) => s.para === id ? { ...s, para: seguinte === e.id ? "" : seguinte } : s),
  }));
}

export const EM_BRANCO: DadosFluxo = {
  titulo: "Novo fluxo", objetivo: "", responsavel: "", prazo: "", setores: "", criterios: "", documentos: "", indicadores: "",
  situacao: "Rascunho", aprovadoPor: "", revisarEm: null,
  etapas: [
    { id: "ini", tipo: "inicio", texto: "Início", responsavel: "", prazo: "", detalhe: "", saidas: [{ rotulo: "", para: "e1" }] },
    { id: "e1", tipo: "etapa", texto: "Primeira etapa", responsavel: "", prazo: "", detalhe: "", saidas: [{ rotulo: "", para: "fim" }] },
    { id: "fim", tipo: "fim", texto: "Fim", responsavel: "", prazo: "", detalhe: "", saidas: [] },
  ],
};
