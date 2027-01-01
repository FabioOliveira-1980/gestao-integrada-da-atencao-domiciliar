import { z } from "zod";
import { dataValida, hoje } from "./datas";
import { AVISO_IDENTIFICADOR, limparTexto, temIdentificador } from "./identificadores";
import { SITUACOES, SITUACOES_FINAIS } from "./judiciais";
import { AREAS, SENTIDOS, TIPOS_DE_TOTAL } from "./indicadores";
import type { Recurso } from "./permissoes";

type Base = { nome: string; rotulo: string; obrigatorio?: boolean; ajuda?: string };
export type Campo = Base & (
  | { tipo: "texto" | "email" | "area"; max?: number }
  | { tipo: "numero"; min: number; max: number; passo?: number; unidade?: string }
  | { tipo: "data" | "hora" | "profissional" | "participantes" | "marcado" }
  | { tipo: "selecao"; opcoes: string[] }
);

/** Descrição de um cadastro. Lista, ficha, formulário e validação são montados a partir dela. */
export type Cadastro = {
  slug: string;
  rota: string;
  /** Como o cadastro aparece na auditoria. */
  entidade: string;
  nome: string;
  novo: string;
  vazio: string;
  recurso: Recurso;
  /** Campo que identifica o registro nas listas e na auditoria. */
  principal: string;
  colunas: string[];
  filtro?: string;
  ordem: { campo: string; direcao: "asc" | "desc" };
  campos: Campo[];
  /** Regras que envolvem mais de um campo: devolve o erro de cada campo. */
  regras?: (d: Record<string, unknown>) => Record<string, string>;
};

const SEM_PACIENTE = "Não escreva nome, endereço nem outro dado que identifique pacientes.";

export const CATEGORIAS = [
  "Enfermagem", "Técnico de enfermagem", "Medicina", "Fisioterapia", "Nutrição", "Psicologia", "Serviço social",
  "Fonoaudiologia", "Terapia ocupacional", "Farmácia", "Odontologia", "Administrativo", "Outra",
];

export const EQUIPE: Cadastro[] = [
  {
    slug: "profissionais", rota: "/equipe/profissionais", entidade: "equipe: profissionais", nome: "Profissionais", novo: "Novo profissional", vazio: "Nenhum profissional cadastrado.",
    recurso: "equipe", principal: "nome", colunas: ["nome", "categoria", "area", "cargaHoraria", "ativo"],
    filtro: "categoria", ordem: { campo: "nome", direcao: "asc" },
    campos: [
      { nome: "nome", rotulo: "Nome completo", tipo: "texto", obrigatorio: true, max: 120 },
      { nome: "categoria", rotulo: "Categoria profissional", tipo: "selecao", opcoes: CATEGORIAS, obrigatorio: true },
      { nome: "registro", rotulo: "Registro profissional", tipo: "texto", max: 40, ajuda: "Quando houver. Exemplo: COREN-RJ 000000." },
      { nome: "area", rotulo: "Área de atuação", tipo: "texto", max: 120, ajuda: "Região, unidade ou equipe." },
      { nome: "email", rotulo: "E-mail institucional", tipo: "email" },
      { nome: "telefone", rotulo: "Telefone institucional", tipo: "texto", max: 30 },
      { nome: "cargaHoraria", rotulo: "Carga horária semanal", tipo: "numero", min: 1, max: 60, unidade: "h", obrigatorio: true },
      { nome: "ativo", rotulo: "Profissional ativo", tipo: "marcado" },
    ],
  },
  {
    slug: "escalas", rota: "/equipe/escalas", entidade: "equipe: escalas", nome: "Escalas", novo: "Novo turno", vazio: "Nenhum turno nesta semana.",
    recurso: "equipe", principal: "atividade", colunas: ["data", "inicio", "fim", "profissionalId", "atividade"],
    ordem: { campo: "data", direcao: "desc" },
    campos: [
      { nome: "profissionalId", rotulo: "Profissional", tipo: "profissional", obrigatorio: true },
      { nome: "data", rotulo: "Data", tipo: "data", obrigatorio: true },
      { nome: "inicio", rotulo: "Início", tipo: "hora", obrigatorio: true },
      { nome: "fim", rotulo: "Fim", tipo: "hora", obrigatorio: true, ajuda: "Se for menor ou igual ao início, o turno termina no dia seguinte." },
      { nome: "atividade", rotulo: "Atividade", tipo: "texto", obrigatorio: true, max: 120, ajuda: `Exemplo: visitas domiciliares, plantão. ${SEM_PACIENTE}` },
      { nome: "local", rotulo: "Unidade ou região", tipo: "texto", max: 120 },
    ],
  },
  {
    slug: "reunioes", rota: "/equipe/reunioes", entidade: "equipe: reuniões", nome: "Reuniões", novo: "Nova reunião", vazio: "Nenhuma reunião registrada.",
    recurso: "equipe", principal: "titulo", colunas: ["titulo", "data", "hora", "local"],
    ordem: { campo: "data", direcao: "desc" },
    campos: [
      { nome: "titulo", rotulo: "Assunto", tipo: "texto", obrigatorio: true, max: 160 },
      { nome: "data", rotulo: "Data", tipo: "data", obrigatorio: true },
      { nome: "hora", rotulo: "Horário", tipo: "hora" },
      { nome: "local", rotulo: "Local", tipo: "texto", max: 120 },
      { nome: "pauta", rotulo: "Pauta", tipo: "area" },
      { nome: "registro", rotulo: "O que foi decidido", tipo: "area", ajuda: SEM_PACIENTE },
      { nome: "encaminhamentos", rotulo: "Encaminhamentos", tipo: "area", ajuda: "Um por linha: tarefa, responsável e prazo." },
      { nome: "participantes", rotulo: "Participantes", tipo: "participantes" },
    ],
  },
  {
    slug: "capacitacoes", rota: "/equipe/capacitacoes", entidade: "equipe: capacitações", nome: "Capacitações", novo: "Nova capacitação", vazio: "Nenhuma capacitação registrada.",
    recurso: "equipe", principal: "titulo", colunas: ["titulo", "data", "cargaHoraria", "situacao"],
    filtro: "situacao", ordem: { campo: "data", direcao: "desc" },
    campos: [
      { nome: "titulo", rotulo: "Tema", tipo: "texto", obrigatorio: true, max: 160 },
      { nome: "data", rotulo: "Data", tipo: "data", obrigatorio: true },
      { nome: "cargaHoraria", rotulo: "Carga horária", tipo: "numero", min: 0.5, max: 500, passo: 0.5, unidade: "h", obrigatorio: true },
      { nome: "instrutor", rotulo: "Responsável ou instrutor", tipo: "texto", max: 120 },
      { nome: "situacao", rotulo: "Situação", tipo: "selecao", opcoes: ["Programada", "Realizada", "Cancelada"], obrigatorio: true },
      { nome: "conteudo", rotulo: "Conteúdo", tipo: "area" },
      { nome: "participantes", rotulo: "Inscritos", tipo: "participantes", ajuda: "Quem foi convidado ou convocado. A presença é marcada depois, em Educação permanente." },
    ],
  },
  {
    slug: "ocorrencias", rota: "/equipe/ocorrencias", entidade: "equipe: ocorrências", nome: "Ocorrências", novo: "Nova ocorrência", vazio: "Nenhuma ocorrência registrada.",
    recurso: "gestaoPessoas", principal: "titulo", colunas: ["titulo", "data", "tipo", "situacao"],
    filtro: "situacao", ordem: { campo: "data", direcao: "desc" },
    campos: [
      { nome: "titulo", rotulo: "Resumo", tipo: "texto", obrigatorio: true, max: 160, ajuda: SEM_PACIENTE },
      { nome: "data", rotulo: "Data", tipo: "data", obrigatorio: true },
      { nome: "tipo", rotulo: "Tipo", tipo: "selecao", obrigatorio: true,
        opcoes: ["Administrativa", "Assistencial", "Equipamento ou material", "Transporte", "Segurança da equipe", "Outra"] },
      { nome: "situacao", rotulo: "Situação", tipo: "selecao", opcoes: ["Aberta", "Em acompanhamento", "Resolvida"], obrigatorio: true },
      { nome: "profissionalId", rotulo: "Profissional relacionado", tipo: "profissional" },
      { nome: "descricao", rotulo: "O que aconteceu", tipo: "area", obrigatorio: true, ajuda: SEM_PACIENTE },
      { nome: "providencias", rotulo: "Providências", tipo: "area" },
    ],
  },
  {
    slug: "planos", rota: "/equipe/planos", entidade: "equipe: desenvolvimento", nome: "Desenvolvimento", novo: "Novo plano", vazio: "Nenhum plano de desenvolvimento registrado.",
    recurso: "gestaoPessoas", principal: "titulo", colunas: ["titulo", "profissionalId", "prazo", "situacao"],
    filtro: "situacao", ordem: { campo: "prazo", direcao: "asc" },
    campos: [
      { nome: "titulo", rotulo: "Objetivo", tipo: "texto", obrigatorio: true, max: 160 },
      { nome: "profissionalId", rotulo: "Profissional", tipo: "profissional", obrigatorio: true },
      { nome: "acoes", rotulo: "Ações combinadas", tipo: "area", obrigatorio: true },
      { nome: "prazo", rotulo: "Prazo", tipo: "data", obrigatorio: true },
      { nome: "situacao", rotulo: "Situação", tipo: "selecao", opcoes: ["Em andamento", "Concluído", "Cancelado"], obrigatorio: true },
    ],
  },
];

export const JUDICIAIS: Cadastro = {
  slug: "judiciais", rota: "/judiciais", entidade: "demanda judicial",
  nome: "Demandas judiciais", novo: "Nova demanda", vazio: "Nenhuma demanda registrada.",
  recurso: "judiciais", principal: "codigo", colunas: [], ordem: { campo: "prazo", direcao: "asc" },
  campos: [
    { nome: "recebidaEm", rotulo: "Recebida em", tipo: "data", obrigatorio: true },
    { nome: "orgao", rotulo: "Quem solicitou", tipo: "selecao", obrigatorio: true,
      opcoes: ["Justiça Estadual", "Justiça Federal", "Ministério Público", "Defensoria Pública", "Secretaria de Saúde", "Outro órgão"] },
    { nome: "servicos", rotulo: "Serviços e profissionais solicitados", tipo: "area", obrigatorio: true,
      ajuda: "Exemplo: fisioterapia duas vezes por semana. Não escreva o número do processo nem dados do paciente." },
    { nome: "prazo", rotulo: "Prazo de resposta", tipo: "data" },
    { nome: "situacao", rotulo: "Situação", tipo: "selecao", opcoes: SITUACOES, obrigatorio: true },
    { nome: "concluidaEm", rotulo: "Concluída em", tipo: "data", ajuda: "Preencha quando a situação for Cumprida ou Encerrada." },
    { nome: "profissionalId", rotulo: "Responsável pelo acompanhamento", tipo: "profissional" },
    { nome: "observacoes", rotulo: "Observações", tipo: "area", ajuda: SEM_PACIENTE },
  ],
  regras: (d) => {
    const e: Record<string, string> = {};
    const [recebida, prazo, concluida] = [d.recebidaEm, d.prazo, d.concluidaEm] as [string, string | null, string | null];
    const final = SITUACOES_FINAIS.includes(d.situacao as string);
    if (recebida > hoje()) e.recebidaEm = "A data de recebimento não pode ser futura.";
    if (prazo && prazo < recebida) e.prazo = "O prazo não pode ser anterior ao recebimento.";
    if (final && !concluida) e.concluidaEm = "Informe quando a demanda foi concluída.";
    if (!final && concluida) e.concluidaEm = "Deixe em branco ou mude a situação para Cumprida ou Encerrada.";
    if (concluida && concluida < recebida) e.concluidaEm = "A conclusão não pode ser anterior ao recebimento.";
    if (concluida && concluida > hoje()) e.concluidaEm = "A data de conclusão não pode ser futura.";
    return e;
  },
};

export const INDICADORES: Cadastro[] = [
  {
    slug: "unidades", rota: "/indicadores/configurar", entidade: "indicadores: unidades", nome: "Unidades", novo: "Nova unidade", vazio: "Nenhuma unidade cadastrada.",
    recurso: "indicadores", principal: "nome", colunas: [], ordem: { campo: "nome", direcao: "asc" },
    campos: [
      { nome: "nome", rotulo: "Nome da unidade, região ou equipe", tipo: "texto", obrigatorio: true, max: 80 },
      { nome: "inicio", rotulo: "Cobrar totais a partir de", tipo: "data", obrigatorio: true,
        ajuda: "O sistema avisa quando faltar um mês desta data em diante. Meses anteriores podem ser lançados, mas não são cobrados." },
      { nome: "ativo", rotulo: "Unidade ativa", tipo: "marcado" },
    ],
  },
  {
    slug: "indicadores", rota: "/indicadores/configurar", entidade: "indicadores: lista", nome: "Indicadores", novo: "Novo indicador", vazio: "Nenhum indicador cadastrado.",
    recurso: "indicadores", principal: "nome", colunas: [], ordem: { campo: "ordem", direcao: "asc" },
    campos: [
      { nome: "nome", rotulo: "Nome do indicador", tipo: "texto", obrigatorio: true, max: 80, ajuda: "Use quantidades. Percentuais não podem ser somados entre unidades." },
      { nome: "area", rotulo: "Área", tipo: "selecao", opcoes: AREAS, obrigatorio: true, ajuda: "Os de cuidados paliativos aparecem também naquele módulo." },
      { nome: "descricao", rotulo: "Como contar", tipo: "area", max: 500, ajuda: "Aparece na hora de lançar, para todas as unidades contarem do mesmo jeito." },
      { nome: "tipo", rotulo: "Tipo de total", tipo: "selecao", opcoes: TIPOS_DE_TOTAL, obrigatorio: true,
        ajuda: "“Soma do mês” é para o que acontece ao longo do mês, como visitas. “Posição no fim do mês” é para o que se conta em um dia, como pacientes em acompanhamento." },
      { nome: "sentido", rotulo: "Como avaliar", tipo: "selecao", opcoes: SENTIDOS, obrigatorio: true },
      { nome: "meta", rotulo: "Meta mensal, somando todas as unidades", tipo: "numero", min: 0, max: 9_999_999 },
      { nome: "ordem", rotulo: "Posição na lista", tipo: "numero", min: 1, max: 999, obrigatorio: true },
      { nome: "destaque", rotulo: "Mostrar no Painel (aparecem os seis primeiros da lista)", tipo: "marcado" },
      { nome: "ativo", rotulo: "Indicador ativo", tipo: "marcado" },
    ],
    regras: (d): Record<string, string> => d.meta !== null && d.sentido === SENTIDOS[0]
      ? { sentido: "Para usar meta, escolha se o melhor é um número maior ou menor." } : {},
  },
];

export const acharCadastro = (slug: string) => [...EQUIPE, JUDICIAIS, ...INDICADORES].find((c) => c.slug === slug);

const vazioVira = <T extends z.ZodType>(esquema: T, obrigatorio?: boolean) =>
  obrigatorio ? esquema : z.preprocess((v) => (v === "" || v === undefined ? null : v), esquema.nullable());

function esquemaDoCampo(c: Campo): z.ZodType {
  const falta = `Preencha este campo.`;
  switch (c.tipo) {
    case "texto":
    case "area": {
      const max = c.max ?? 5000;
      return vazioVira(z.string(falta).transform(limparTexto).pipe(
        z.string().trim().min(1, falta).max(max, `Use até ${max} caracteres.`).refine((t) => !temIdentificador(t), AVISO_IDENTIFICADOR),
      ), c.obrigatorio);
    }
    case "email":
      return vazioVira(z.string(falta).trim().toLowerCase().pipe(z.email("Informe um e-mail válido.")), c.obrigatorio);
    case "numero": {
      const msg = `Informe um número de ${c.min.toLocaleString("pt-BR")} a ${c.max}.`;
      return vazioVira(
        z.preprocess((v) => (v === "" || v == null ? undefined : Number(String(v).replace(",", "."))),
          z.number(msg).min(c.min, msg).max(c.max, msg).multipleOf(c.passo ?? 1, `Use múltiplos de ${(c.passo ?? 1).toLocaleString("pt-BR")}.`)),
        c.obrigatorio,
      );
    }
    case "data":
      return vazioVira(z.string(falta).refine(dataValida, "Informe uma data válida."), c.obrigatorio);
    case "hora":
      return vazioVira(z.string(falta).regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Informe um horário válido."), c.obrigatorio);
    case "selecao":
      return vazioVira(z.enum(c.opcoes, "Escolha uma opção."), c.obrigatorio);
    case "profissional":
      return vazioVira(z.uuid("Escolha um profissional."), c.obrigatorio);
    case "participantes":
      return z.array(z.uuid()).max(500);
    case "marcado":
      return z.boolean();
  }
}

export function lerFormulario(c: Cadastro, dados: FormData) {
  return Object.fromEntries(c.campos.map((f) => [
    f.nome,
    f.tipo === "participantes" ? [...new Set(dados.getAll(f.nome))] : f.tipo === "marcado" ? dados.get(f.nome) === "on" : dados.get(f.nome) ?? "",
  ]));
}

export function validar(c: Cadastro, bruto: unknown) {
  return z.object(Object.fromEntries(c.campos.map((f) => [f.nome, esquemaDoCampo(f)])))
    .superRefine((d, ctx) => {
      for (const [campo, message] of Object.entries(c.regras?.(d) ?? {})) ctx.addIssue({ code: "custom", path: [campo], message });
    })
    .safeParse(bruto);
}
