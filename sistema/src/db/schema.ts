import {
  boolean, date, index, integer, jsonb, numeric, pgEnum, pgTable, primaryKey, text, time, timestamp, unique, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { Conteudo } from "../lib/documentos";
import type { Etapa } from "../lib/fluxos";
import type { AcaoPlano } from "../lib/planos";
import type { EtapaProjeto } from "../lib/projetos";
import { PERFIS } from "../lib/permissoes";

export const perfilEnum = pgEnum("perfil", PERFIS);

const instante = (nome: string) => timestamp(nome, { withTimezone: true });

export const usuarios = pgTable("usuarios", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  email: text("email").notNull().unique(),
  senhaHash: text("senha_hash").notNull(),
  perfil: perfilEnum("perfil").notNull(),
  ativo: boolean("ativo").notNull().default(true),
  trocarSenha: boolean("trocar_senha").notNull().default(false),
  falhasLogin: integer("falhas_login").notNull().default(0),
  bloqueadoAte: instante("bloqueado_ate"),
  criadoEm: instante("criado_em").notNull().defaultNow(),
  atualizadoEm: instante("atualizado_em").notNull().defaultNow(),
});

export const sessoes = pgTable("sessoes", {
  tokenHash: text("token_hash").primaryKey(),
  usuarioId: uuid("usuario_id").notNull().references(() => usuarios.id, { onDelete: "cascade" }),
  expiraEm: instante("expira_em").notNull(),
  ultimoUso: instante("ultimo_uso").notNull().defaultNow(),
});

// Sem chave estrangeira: o registro deve sobreviver a qualquer mudança no usuário.
export const auditoria = pgTable(
  "auditoria",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    em: instante("em").notNull().defaultNow(),
    usuarioId: uuid("usuario_id"),
    usuarioNome: text("usuario_nome").notNull(),
    acao: text("acao").notNull(),
    entidade: text("entidade").notNull(),
    entidadeId: text("entidade_id"),
    detalhes: jsonb("detalhes").$type<Record<string, unknown>>(),
  },
  (t) => [index("auditoria_em_idx").on(t.em)],
);

const controle = {
  criadoEm: instante("criado_em").notNull().defaultNow(),
  atualizadoEm: instante("atualizado_em").notNull().defaultNow(),
};

export const profissionais = pgTable("profissionais", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  categoria: text("categoria").notNull(),
  registro: text("registro"),
  email: text("email"),
  telefone: text("telefone"),
  cargaHoraria: integer("carga_horaria").notNull(),
  area: text("area"),
  ativo: boolean("ativo").notNull().default(true),
  ...controle,
});

// Apagar um profissional com histórico é recusado pelo banco; o caminho é desativar.
const doProfissional = () => uuid("profissional_id").references(() => profissionais.id, { onDelete: "restrict" });

export const escalas = pgTable("escalas", {
  id: uuid("id").primaryKey().defaultRandom(),
  profissionalId: doProfissional().notNull(),
  data: date("data").notNull(),
  inicio: time("inicio").notNull(),
  fim: time("fim").notNull(),
  atividade: text("atividade").notNull(),
  local: text("local"),
  ...controle,
}, (t) => [index("escalas_data_idx").on(t.data), index("escalas_profissional_idx").on(t.profissionalId, t.data)]);

export const reunioes = pgTable("reunioes", {
  id: uuid("id").primaryKey().defaultRandom(),
  titulo: text("titulo").notNull(),
  data: date("data").notNull(),
  hora: time("hora"),
  local: text("local"),
  pauta: text("pauta"),
  registro: text("registro"),
  encaminhamentos: text("encaminhamentos"),
  ...controle,
});

export const capacitacoes = pgTable("capacitacoes", {
  id: uuid("id").primaryKey().defaultRandom(),
  titulo: text("titulo").notNull(),
  data: date("data").notNull(),
  cargaHoraria: numeric("carga_horaria", { precision: 5, scale: 1, mode: "number" }).notNull(),
  instrutor: text("instrutor"),
  situacao: text("situacao").notNull(),
  conteudo: text("conteudo"),
  /** Quantas pessoas de fora do cadastro compareceram. Só a quantidade, sem nomes. */
  externos: integer("externos").notNull().default(0),
  ...controle,
});

/** Respostas da avaliação em papel, somadas pela equipe. Não guarda quem respondeu. */
export const capacitacaoAvaliacoes = pgTable("capacitacao_avaliacoes", {
  capacitacaoId: uuid("capacitacao_id").primaryKey().references(() => capacitacoes.id, { onDelete: "cascade" }),
  otimo: integer("otimo").notNull(),
  bom: integer("bom").notNull(),
  regular: integer("regular").notNull(),
  ruim: integer("ruim").notNull(),
  funcionou: text("funcionou"),
  melhorar: text("melhorar"),
  aplicacao: text("aplicacao"),
  autorNome: text("autor_nome").notNull(),
  ...controle,
});

export const ocorrencias = pgTable("ocorrencias", {
  id: uuid("id").primaryKey().defaultRandom(),
  titulo: text("titulo").notNull(),
  data: date("data").notNull(),
  tipo: text("tipo").notNull(),
  situacao: text("situacao").notNull(),
  profissionalId: doProfissional(),
  descricao: text("descricao").notNull(),
  providencias: text("providencias"),
  ...controle,
});

export const planos = pgTable("planos_desenvolvimento", {
  id: uuid("id").primaryKey().defaultRandom(),
  titulo: text("titulo").notNull(),
  profissionalId: doProfissional().notNull(),
  acoes: text("acoes").notNull(),
  prazo: date("prazo").notNull(),
  situacao: text("situacao").notNull(),
  ...controle,
});

export const reuniaoParticipantes = pgTable("reuniao_participantes", {
  registroId: uuid("reuniao_id").notNull().references(() => reunioes.id, { onDelete: "cascade" }),
  profissionalId: doProfissional().notNull(),
}, (t) => [primaryKey({ columns: [t.registroId, t.profissionalId] })]);

export const capacitacaoParticipantes = pgTable("capacitacao_participantes", {
  registroId: uuid("capacitacao_id").notNull().references(() => capacitacoes.id, { onDelete: "cascade" }),
  profissionalId: doProfissional().notNull(),
  /** Nulo enquanto a presença não foi registrada. */
  presente: boolean("presente"),
}, (t) => [primaryKey({ columns: [t.registroId, t.profissionalId] })]);

// Por decisão do projeto, não há campo para paciente nem para número de processo.
export const demandas = pgTable("demandas_judiciais", {
  id: uuid("id").primaryKey().defaultRandom(),
  codigo: text("codigo").notNull().unique(),
  recebidaEm: date("recebida_em").notNull(),
  orgao: text("orgao").notNull(),
  servicos: text("servicos").notNull(),
  prazo: date("prazo"),
  situacao: text("situacao").notNull(),
  profissionalId: doProfissional(),
  concluidaEm: date("concluida_em"),
  observacoes: text("observacoes"),
  ...controle,
}, (t) => [index("demandas_prazo_idx").on(t.prazo)]);

export const andamentos = pgTable("demanda_andamentos", {
  id: uuid("id").primaryKey().defaultRandom(),
  demandaId: uuid("demanda_id").notNull().references(() => demandas.id, { onDelete: "cascade" }),
  em: instante("em").notNull().defaultNow(),
  autorNome: text("autor_nome").notNull(),
  automatico: boolean("automatico").notNull().default(false),
  texto: text("texto").notNull(),
}, (t) => [index("andamentos_demanda_idx").on(t.demandaId, t.em)]);

/** Numeração que nunca volta atrás, mesmo que um registro seja excluído. */
export const contadores = pgTable("contadores", {
  chave: text("chave").primaryKey(),
  valor: integer("valor").notNull(),
});

export const documentos = pgTable("documentos", {
  id: uuid("id").primaryKey().defaultRandom(),
  titulo: text("titulo").notNull(),
  categoria: text("categoria").notNull(),
  modelo: boolean("modelo").notNull().default(false),
  conteudo: jsonb("conteudo").$type<Conteudo>().notNull(),
  versao: integer("versao").notNull().default(1),
  autorNome: text("autor_nome").notNull(),
  alteradoPor: text("alterado_por").notNull(),
  ...controle,
});

export const unidades = pgTable("unidades", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  inicio: date("inicio").notNull(),
  ativo: boolean("ativo").notNull().default(true),
  ...controle,
}, (t) => [uniqueIndex("unidades_nome_idx").on(sql`lower(${t.nome})`)]);

export const indicadores = pgTable("indicadores", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  area: text("area").notNull().default("Geral"),
  descricao: text("descricao"),
  tipo: text("tipo").notNull(),
  sentido: text("sentido").notNull(),
  meta: integer("meta"),
  ordem: integer("ordem").notNull(),
  destaque: boolean("destaque").notNull().default(true),
  ativo: boolean("ativo").notNull().default(true),
  ...controle,
}, (t) => [uniqueIndex("indicadores_nome_idx").on(sql`lower(${t.nome})`)]);

/** Totais de uma unidade em um mês ("AAAA-MM"), com a fonte de onde saíram. */
export const envios = pgTable("envios_mensais", {
  id: uuid("id").primaryKey().defaultRandom(),
  unidadeId: uuid("unidade_id").notNull().references(() => unidades.id, { onDelete: "restrict" }),
  mes: text("mes").notNull(),
  fonte: text("fonte").notNull(),
  observacao: text("observacao"),
  versao: integer("versao").notNull().default(1),
  autorNome: text("autor_nome").notNull(),
  ...controle,
}, (t) => [unique("envios_unidade_mes").on(t.unidadeId, t.mes), index("envios_mes_idx").on(t.mes)]);

// Total não informado não tem linha: ausência é diferente de zero.
export const totais = pgTable("totais_mensais", {
  envioId: uuid("envio_id").notNull().references(() => envios.id, { onDelete: "cascade" }),
  indicadorId: uuid("indicador_id").notNull().references(() => indicadores.id, { onDelete: "restrict" }),
  valor: numeric("valor", { precision: 12, scale: 2, mode: "number" }).notNull(),
}, (t) => [primaryKey({ columns: [t.envioId, t.indicadorId] }), index("totais_indicador_idx").on(t.indicadorId)]);

export const fluxos = pgTable("fluxos", {
  id: uuid("id").primaryKey().defaultRandom(),
  titulo: text("titulo").notNull(),
  objetivo: text("objetivo").notNull(),
  responsavel: text("responsavel").notNull(),
  prazo: text("prazo").notNull(),
  setores: text("setores").notNull(),
  criterios: text("criterios").notNull(),
  documentos: text("documentos").notNull(),
  indicadores: text("indicadores").notNull(),
  situacao: text("situacao").notNull(),
  aprovadoPor: text("aprovado_por").notNull(),
  aprovadoEm: date("aprovado_em"),
  revisarEm: date("revisar_em"),
  etapas: jsonb("etapas").$type<Etapa[]>().notNull(),
  versao: integer("versao").notNull().default(1),
  autorNome: text("autor_nome").notNull(),
  alteradoPor: text("alterado_por").notNull(),
  ...controle,
});

/** Projetos de todas as áreas. `area` separa os de cuidados paliativos dos demais. */
export const projetos = pgTable("projetos", {
  id: uuid("id").primaryKey().defaultRandom(),
  area: text("area").notNull(),
  nome: text("nome").notNull(),
  situacao: text("situacao").notNull(),
  responsavel: text("responsavel").notNull(),
  inicio: date("inicio"),
  fim: date("fim"),
  justificativa: text("justificativa").notNull(),
  objetivoGeral: text("objetivo_geral").notNull(),
  objetivosEspecificos: text("objetivos_especificos").notNull(),
  publicoAlvo: text("publico_alvo").notNull(),
  metodologia: text("metodologia").notNull(),
  recursos: text("recursos").notNull(),
  indicadores: text("indicadores").notNull(),
  etapas: jsonb("etapas").$type<EtapaProjeto[]>().notNull(),
  versao: integer("versao").notNull().default(1),
  autorNome: text("autor_nome").notNull(),
  alteradoPor: text("alterado_por").notNull(),
  ...controle,
}, (t) => [index("projetos_area_idx").on(t.area)]);

/** Planos de ação 5W2H. Excluir o projeto não apaga o plano, só desfaz a ligação. */
export const planosAcao = pgTable("planos_acao", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").references(() => projetos.id, { onDelete: "set null" }),
  nome: text("nome").notNull(),
  objetivo: text("objetivo").notNull(),
  meta: text("meta").notNull(),
  responsavel: text("responsavel").notNull(),
  situacao: text("situacao").notNull(),
  acoes: jsonb("acoes").$type<AcaoPlano[]>().notNull(),
  versao: integer("versao").notNull().default(1),
  autorNome: text("autor_nome").notNull(),
  alteradoPor: text("alterado_por").notNull(),
  ...controle,
}, (t) => [index("planos_acao_projeto_idx").on(t.projetoId)]);

/** Escolhas do administrador que valem para todo o sistema. */
export const configuracoes = pgTable("configuracoes", {
  chave: text("chave").primaryKey(),
  valor: jsonb("valor").notNull(),
  alteradoPor: text("alterado_por").notNull(),
  atualizadoEm: instante("atualizado_em").notNull().defaultNow(),
});
