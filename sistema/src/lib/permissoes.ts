export const PERFIS = ["administrador", "supervisor", "gestor", "profissional", "leitor"] as const;
export type Perfil = (typeof PERFIS)[number];

export const NOME_PERFIL: Record<Perfil, string> = {
  administrador: "Administrador",
  supervisor: "Supervisor",
  gestor: "Gestor",
  profissional: "Profissional da equipe",
  leitor: "Leitor/auditor",
};

export type Recurso =
  | "painel" | "equipe" | "gestaoPessoas" | "judiciais" | "fluxos" | "paliativos"
  | "indicadores" | "projetos" | "documentos" | "usuarios" | "auditoria" | "sistema";
export type Acao = "ver" | "editar" | "excluir";

const VER: Acao[] = ["ver"];
const EDITAR: Acao[] = ["ver", "editar"];
const TUDO: Acao[] = ["ver", "editar", "excluir"];

type Regras = Partial<Record<Recurso, Acao[]>>;

// O que não está listado é negado. "gestaoPessoas" reúne ocorrências e planos de desenvolvimento,
// que citam colegas e por isso não aparecem para o perfil Profissional. "sistema" reúne cópia de segurança e IA.
const MATRIZ: Record<Perfil, Regras> = {
  administrador: {
    painel: TUDO, equipe: TUDO, gestaoPessoas: TUDO, judiciais: TUDO, fluxos: TUDO, paliativos: TUDO,
    indicadores: TUDO, projetos: TUDO, documentos: TUDO, usuarios: EDITAR, auditoria: VER, sistema: EDITAR,
  },
  supervisor: {
    painel: VER, equipe: TUDO, gestaoPessoas: TUDO, judiciais: TUDO, fluxos: TUDO, paliativos: TUDO,
    indicadores: TUDO, projetos: TUDO, documentos: TUDO, auditoria: VER,
  },
  gestor: {
    painel: VER, equipe: VER, gestaoPessoas: VER, judiciais: VER, fluxos: VER, paliativos: VER,
    indicadores: EDITAR, projetos: EDITAR, documentos: EDITAR, auditoria: VER,
  },
  profissional: {
    painel: VER, equipe: VER, fluxos: VER, paliativos: VER,
    indicadores: VER, projetos: EDITAR, documentos: EDITAR,
  },
  leitor: {
    painel: VER, equipe: VER, gestaoPessoas: VER, judiciais: VER, fluxos: VER, paliativos: VER,
    indicadores: VER, projetos: VER, documentos: VER, auditoria: VER,
  },
};

export function pode(perfil: Perfil, recurso: Recurso, acao: Acao = "ver"): boolean {
  return MATRIZ[perfil][recurso]?.includes(acao) ?? false;
}
