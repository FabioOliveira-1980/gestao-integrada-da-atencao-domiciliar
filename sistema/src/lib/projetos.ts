import { z } from "zod";
import { dataValida } from "./datas";
import { texto } from "./documentos";
import type { Recurso } from "./permissoes";

export const AREA_PALIATIVOS = "Cuidados paliativos";
/** Cada área tem a sua permissão e o seu endereço; as telas e as regras são as mesmas. */
export const AREAS_PROJETO = {
  geral: { nome: "Atenção domiciliar", recurso: "projetos", lista: "/projetos", base: "/projetos" },
  paliativos: { nome: AREA_PALIATIVOS, recurso: "paliativos", lista: "/paliativos", base: "/paliativos/projetos" },
} as const satisfies Record<string, { nome: string; recurso: Recurso; lista: string; base: string }>;
export type AreaProjeto = keyof typeof AREAS_PROJETO;
export const areaPeloNome = (nome: string) => Object.values(AREAS_PROJETO).find((a) => a.nome === nome)!;

export const SITUACOES_PROJETO = ["Em elaboração", "Em andamento", "Suspenso", "Concluído", "Cancelado"];
export const SITUACOES_ETAPA = ["A fazer", "Em andamento", "Concluída"];

export const data = (oQue: string) => z.string().nullable().refine((d) => d === null || dataValida(d), `${oQue}: informe uma data válida.`);

const esquemaEtapa = z.object({
  nome: texto(200, "Etapa").pipe(z.string().trim().min(1, "Escreva o nome da etapa.")),
  responsavel: texto(120, "Responsável"), inicio: data("Início"), fim: data("Prazo"), situacao: z.enum(SITUACOES_ETAPA, "Escolha a situação da etapa."),
}).refine((e) => !e.inicio || !e.fim || e.fim >= e.inicio, "O prazo não pode ser anterior ao início.");
export type EtapaProjeto = z.infer<typeof esquemaEtapa>;

export const esquemaProjeto = z.object({
  nome: texto(160, "Nome do projeto").pipe(z.string().trim().min(3, "Informe o nome do projeto.")),
  situacao: z.enum(SITUACOES_PROJETO, "Escolha a situação."),
  responsavel: texto(200, "Responsáveis"), inicio: data("Início"), fim: data("Término"),
  justificativa: texto(5000, "Justificativa"), objetivoGeral: texto(1000, "Objetivo geral"), objetivosEspecificos: texto(3000, "Objetivos específicos"),
  publicoAlvo: texto(1000, "Público-alvo"), metodologia: texto(5000, "Metodologia"), recursos: texto(3000, "Recursos necessários"), indicadores: texto(3000, "Indicadores de resultado"),
  etapas: z.array(esquemaEtapa).max(60, "Use até 60 etapas."),
}).superRefine((p, ctx) => {
  const erro = (message: string) => ctx.addIssue({ code: "custom", message });
  if (p.inicio && p.fim && p.fim < p.inicio) erro("O término do projeto não pode ser anterior ao início.");
  if (p.situacao === "Em andamento" || p.situacao === "Concluído") {
    const falta = [!p.objetivoGeral.trim() && "objetivo geral", !p.responsavel.trim() && "responsáveis", !p.inicio && "início", !p.fim && "término"].filter(Boolean);
    if (falta.length) erro(`Para a situação ${p.situacao}, preencha: ${falta.join(", ")}.`);
  }
  if (p.situacao === "Concluído" && p.etapas.some((e) => e.situacao !== "Concluída")) erro("Ainda há etapas não concluídas. Atualize as etapas ou retire as que não serão feitas.");
});
export type DadosProjeto = z.infer<typeof esquemaProjeto>;

export const TEXTOS_DO_PROJETO: { nome: "justificativa" | "objetivoGeral" | "objetivosEspecificos" | "publicoAlvo" | "metodologia" | "recursos" | "indicadores"; rotulo: string; ajuda: string; linhas: number }[] = [
  { nome: "justificativa", rotulo: "Justificativa", ajuda: "Que problema o projeto enfrenta e por que agora.", linhas: 4 },
  { nome: "objetivoGeral", rotulo: "Objetivo geral", ajuda: "Uma frase.", linhas: 2 },
  { nome: "objetivosEspecificos", rotulo: "Objetivos específicos", ajuda: "Um por linha, que possam ser verificados.", linhas: 4 },
  { nome: "publicoAlvo", rotulo: "Público-alvo", ajuda: "Perfil de quem será beneficiado, sem nomes.", linhas: 2 },
  { nome: "metodologia", rotulo: "Metodologia", ajuda: "Como o projeto funciona na prática.", linhas: 4 },
  { nome: "recursos", rotulo: "Recursos necessários", ajuda: "Pessoas, materiais e custos.", linhas: 3 },
  { nome: "indicadores", rotulo: "Indicadores de resultado", ajuda: "O que será medido, como e com que frequência.", linhas: 3 },
];

type Item = { situacao: string; fim: string | null };
export const atrasada = (e: Item, hoje: string) => e.situacao !== "Concluída" && !!e.fim && e.fim < hoje;
/** Só conta atraso em projeto em andamento: suspenso ou em elaboração ainda não tem compromisso. */
export const etapasAtrasadas = (p: { situacao: string; etapas: Item[] }, hoje: string) =>
  p.situacao === "Em andamento" ? p.etapas.filter((e) => atrasada(e, hoje)).length : 0;
export const concluidas = (etapas: { situacao: string }[]) => etapas.filter((e) => e.situacao === "Concluída").length;

const modelo = (area: AreaProjeto, slug: string, nome: string, d: Omit<DadosProjeto, "nome" | "situacao" | "responsavel" | "inicio" | "fim" | "etapas">, etapas: string[]): { area: AreaProjeto; slug: string; dados: DadosProjeto } => ({
  area, slug, dados: {
    nome, ...d, situacao: "Em elaboração", responsavel: "", inicio: null, fim: null,
    etapas: etapas.map((e) => ({ nome: e, responsavel: "", inicio: null, fim: null, situacao: "A fazer" })),
  },
});

/** A justificativa pede dados do próprio serviço: o modelo não traz números nem afirma resultados. */
export const MODELOS_PROJETO = [
  modelo("paliativos", "identificacao", "Identificação de necessidades paliativas", {
    justificativa: "Descreva como a identificação acontece hoje, com os dados do próprio serviço.",
    objetivoGeral: "Implantar a identificação sistemática de necessidades paliativas na Atenção Domiciliar.",
    objetivosEspecificos: "Escolher e padronizar o instrumento de identificação.\nCapacitar a equipe para aplicá-lo.\nIncluir a avaliação na rotina de admissão e de revisão do plano terapêutico.",
    publicoAlvo: "Usuários acompanhados pelo serviço e seus cuidadores.",
    metodologia: "Escolha do instrumento em reunião técnica, teste em uma equipe, ajustes e ampliação para as demais. O instrumento apoia a avaliação; a decisão é da equipe com o usuário e a família.",
    recursos: "Tempo protegido da equipe.\nInstrumento impresso ou digital.\nResponsável pela capacitação.",
    indicadores: "Pacientes em cuidados paliativos no fim do mês.\nPlanos de cuidados paliativos elaborados.",
  }, ["Descrever a situação atual", "Escolher o instrumento e escrever o protocolo", "Aprovar o protocolo com o responsável técnico", "Capacitar a equipe", "Testar em uma equipe", "Ajustar e ampliar", "Avaliar os resultados"]),
  modelo("paliativos", "cuidadores", "Apoio a cuidadores e familiares", {
    justificativa: "Descreva as dificuldades mais relatadas pelos cuidadores, sem identificar pessoas.",
    objetivoGeral: "Oferecer orientação e apoio contínuo a cuidadores de pessoas em cuidados paliativos.",
    objetivosEspecificos: "Entregar material de orientação em linguagem simples.\nRealizar encontros periódicos com cuidadores.\nDefinir o caminho de apoio em situações de sobrecarga e luto.",
    publicoAlvo: "Cuidadores e familiares de usuários em acompanhamento.",
    metodologia: "Produção do guia com a equipe multiprofissional, encontros em grupo e contato de acompanhamento.",
    recursos: "Equipe de psicologia, serviço social e enfermagem.\nImpressão do guia.\nEspaço ou meio remoto para os encontros.",
    indicadores: "Reuniões familiares realizadas.\nEncontros com cuidadores e número de participantes.",
  }, ["Levantar as principais dúvidas dos cuidadores", "Escrever o guia", "Revisar e aprovar o guia", "Definir o calendário de encontros", "Realizar os primeiros encontros", "Avaliar com os participantes"]),
  modelo("paliativos", "capacitacao", "Capacitação da equipe em cuidados paliativos", {
    justificativa: "Descreva as necessidades de formação levantadas com a equipe.",
    objetivoGeral: "Preparar a equipe multiprofissional para oferecer cuidados paliativos no domicílio.",
    objetivosEspecificos: "Levantar as necessidades de formação por categoria.\nRealizar um ciclo de encontros.\nAcompanhar a aplicação na rotina.",
    publicoAlvo: "Profissionais da Atenção Domiciliar.",
    metodologia: "Encontros curtos com discussão de situações, treino de comunicação e apoio de profissionais de referência.",
    recursos: "Facilitadores.\nMaterial de estudo.\nTempo protegido na escala.",
    indicadores: "Capacitações em cuidados paliativos realizadas.\nParticipantes por encontro.",
  }, ["Levantar as necessidades de formação", "Definir temas e facilitadores", "Montar o calendário", "Realizar os encontros", "Avaliar a aprendizagem", "Planejar a continuidade"]),
  modelo("geral", "educacao-permanente", "Programa anual de educação permanente", {
    justificativa: "Descreva as necessidades de formação levantadas com a equipe e de onde vieram.",
    objetivoGeral: "Organizar a formação da equipe ao longo do ano a partir das necessidades do serviço.",
    objetivosEspecificos: "Levantar as necessidades por categoria profissional.\nDefinir temas, datas e facilitadores.\nAcompanhar a participação e a avaliação de cada encontro.",
    publicoAlvo: "Profissionais da Atenção Domiciliar.",
    metodologia: "Encontros planejados com a equipe, ligados a situações do trabalho. Cada encontro tem lista de presença e avaliação.",
    recursos: "Facilitadores.\nEspaço ou meio remoto.\nTempo protegido na escala.",
    indicadores: "Capacitações realizadas.\nParticipação nos encontros.\nRespostas da avaliação.",
  }, ["Levantar as necessidades de formação", "Definir temas e prioridades", "Montar o calendário", "Realizar os encontros", "Avaliar cada encontro", "Apresentar os resultados do ano"]),
  modelo("geral", "protocolo", "Implantação de protocolo assistencial", {
    justificativa: "Descreva o que varia hoje entre as equipes e por que padronizar.",
    objetivoGeral: "Implantar o protocolo em todas as equipes da Atenção Domiciliar.",
    objetivosEspecificos: "Escrever e aprovar o protocolo.\nCapacitar as equipes.\nAcompanhar o uso na rotina.",
    publicoAlvo: "Equipes da Atenção Domiciliar.",
    metodologia: "Grupo de trabalho escreve a proposta, o responsável técnico aprova, uma equipe testa e as demais adotam depois dos ajustes.",
    recursos: "Grupo de trabalho.\nMaterial de referência em vigor.\nTempo para capacitação.",
    indicadores: "Equipes capacitadas.\nEquipes que usam o protocolo.",
  }, ["Formar o grupo de trabalho", "Escrever a proposta", "Aprovar com o responsável técnico", "Testar em uma equipe", "Ajustar e capacitar as demais", "Avaliar o uso"]),
  modelo("geral", "satisfacao", "Pesquisa de satisfação", {
    justificativa: "Descreva o que o serviço quer saber e como os resultados serão usados.",
    objetivoGeral: "Conhecer a opinião de usuários e cuidadores sobre o atendimento e melhorar o serviço.",
    objetivosEspecificos: "Definir poucas perguntas, em linguagem simples.\nColher respostas sem identificar quem respondeu.\nDevolver os resultados à equipe e escolher melhorias.",
    publicoAlvo: "Usuários e cuidadores acompanhados pelo serviço.",
    metodologia: "Questionário curto e anônimo, teste com poucas pessoas, coleta por período definido e discussão dos totais com a equipe.",
    recursos: "Questionário impresso ou digital.\nResponsável pela soma das respostas.",
    indicadores: "Respostas recebidas.\nTotal de respostas por opção.",
  }, ["Definir as perguntas", "Testar o questionário", "Colher as respostas", "Somar os resultados", "Discutir com a equipe", "Escolher as melhorias"]),
];

export const PROJETO_EM_BRANCO: DadosProjeto = {
  nome: "Novo projeto", situacao: "Em elaboração", responsavel: "", inicio: null, fim: null,
  justificativa: "", objetivoGeral: "", objetivosEspecificos: "", publicoAlvo: "", metodologia: "", recursos: "", indicadores: "", etapas: [],
};
