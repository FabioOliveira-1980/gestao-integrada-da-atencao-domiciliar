import type { Banco } from "@/db";
import { EQUIPE, INDICADORES } from "@/lib/cadastros";
import { formatarData } from "@/lib/datas";
import { pode, type Perfil } from "@/lib/permissoes";
import { AREAS_PROJETO } from "@/lib/projetos";
import { listar } from "./cadastros";
import { listarDocumentos } from "./documentos";
import { listarFluxos } from "./fluxos";
import { listarDemandas } from "./judiciais";
import { listarPlanos } from "./planos";
import { listarProjetos } from "./projetos";

export type Achado = { titulo: string; detalhe: string; href: string };
export type GrupoDeBusca = { nome: string; total: number; itens: Achado[]; todos: string };
const POR_GRUPO = 5;
export const MINIMO = 2;

/** Procura em todos os módulos usando as mesmas listas das telas, e por isso com as mesmas permissões. */
export async function buscarEmTudo(db: Banco, perfil: Perfil, termo: string, hoje: string): Promise<GrupoDeBusca[]> {
  const q = termo.trim();
  if (q.length < MINIMO) return [];
  const grupo = (nome: string, lista: string, total: number, itens: Achado[]): GrupoDeBusca =>
    ({ nome, total, itens: itens.slice(0, POR_GRUPO), todos: `${lista}?${new URLSearchParams({ q })}` });
  const buscas: Promise<GrupoDeBusca>[] = [];

  // Turnos ficam de fora: a tela de escalas é por semana e um turno isolado não ajuda quem procura.
  for (const c of EQUIPE.filter((c) => c.slug !== "escalas" && pode(perfil, c.recurso))) {
    buscas.push(listar(db, c, { q }).then(({ linhas, total }) => grupo(c.nome, c.rota, total, linhas.map((r) => ({
      titulo: String(r[c.principal]), detalhe: [r.data && formatarData(String(r.data)), r.categoria ?? r.situacao].filter(Boolean).join(", "), href: `${c.rota}/${r.id}`,
    })))));
  }
  if (pode(perfil, "judiciais")) {
    buscas.push(listarDemandas(db, hoje, { q }).then(({ linhas, total }) =>
      grupo("Demandas judiciais", "/judiciais", total, linhas.map((d) => ({ titulo: d.codigo, detalhe: `${d.situacao}, ${d.orgao}`, href: `/judiciais/${d.id}` })))));
  }
  if (pode(perfil, "fluxos")) {
    buscas.push(listarFluxos(db, perfil, { q }).then((l) => grupo("Fluxos assistenciais", "/fluxos", l.length, l.map((f) => ({ titulo: f.titulo, detalhe: f.situacao, href: `/fluxos/${f.id}` })))));
  }
  for (const a of Object.values(AREAS_PROJETO).filter((a) => pode(perfil, a.recurso))) {
    buscas.push(listarProjetos(db, a.nome, { q }).then((l) =>
      grupo(a === AREAS_PROJETO.geral ? "Projetos" : "Projetos de cuidados paliativos", a.lista, l.length, l.map((p) => ({ titulo: p.nome, detalhe: p.situacao, href: `${a.base}/${p.id}` })))));
  }
  if (pode(perfil, "projetos")) {
    buscas.push(listarPlanos(db, { q }).then((l) => grupo("Planos de ação", "/projetos/planos", l.length, l.map((p) => ({ titulo: p.nome, detalhe: p.situacao, href: `/projetos/planos/${p.id}` })))));
  }
  if (pode(perfil, "indicadores")) {
    buscas.push(listar(db, INDICADORES.find((c) => c.slug === "indicadores")!, { q }).then(({ linhas, total }) => ({
      ...grupo("Indicadores", "/indicadores", total, linhas.map((i) => ({ titulo: String(i.nome), detalhe: String(i.area), href: `/indicadores/${i.id}` }))), todos: "/indicadores",
    })));
  }
  if (pode(perfil, "documentos")) {
    buscas.push(listarDocumentos(db, { q }).then(({ linhas, total }) =>
      grupo("Documentos e planilhas", "/documentos", total, linhas.map((d) => ({ titulo: d.titulo, detalhe: d.categoria, href: `/documentos/${d.id}` })))));
  }
  return (await Promise.all(buscas)).filter((g) => g.total > 0);
}
