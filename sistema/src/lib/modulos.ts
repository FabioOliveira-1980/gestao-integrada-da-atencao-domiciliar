import type { Recurso } from "./permissoes";

export type Modulo = { slug: string; nome: string; recurso: Recurso; descricao: string };

export const MODULOS: Modulo[] = [
  {
    slug: "equipe", nome: "Equipe Multidisciplinar", recurso: "equipe",
    descricao: "Profissionais, escalas, reuniões e capacitações.",
  },
  {
    slug: "judiciais", nome: "Demandas Judiciais", recurso: "judiciais",
    descricao: "Quantidades, prazos e situação, sem dados de pacientes.",
  },
  {
    slug: "fluxos", nome: "Fluxos Assistenciais", recurso: "fluxos",
    descricao: "Fluxogramas da atenção domiciliar.",
  },
  {
    slug: "paliativos", nome: "Cuidados Paliativos", recurso: "paliativos",
    descricao: "Projetos, protocolos e materiais de apoio.",
  },
  {
    slug: "indicadores", nome: "Indicadores", recurso: "indicadores",
    descricao: "Totais mensais digitados pela equipe, com fonte e data.",
  },
  {
    slug: "projetos", nome: "Projetos e Educação Permanente", recurso: "projetos",
    descricao: "Projetos, planos 5W2H, calendário e capacitações.",
  },
  {
    slug: "documentos", nome: "Documentos e Planilhas", recurso: "documentos",
    descricao: "Biblioteca de modelos e relatórios.",
  },
];
