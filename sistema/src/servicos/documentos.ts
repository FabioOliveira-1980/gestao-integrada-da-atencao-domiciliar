import { and, asc, count, desc, eq, or, sql, type SQL } from "drizzle-orm";
import type { Banco } from "@/db";
import { documentos } from "@/db/schema";
import type { DadosDocumento } from "@/lib/documentos";
import { EM_BRANCO, MODELOS } from "@/lib/modelos";
import { contem, POR_PAGINA } from "./cadastros";
import { ErroDeRegra, registrar, type Autor } from "./usuarios";

// Só o que a pessoa escreveu, sem os nomes internos da estrutura.
const textoDoConteudo = sql`(select string_agg(v #>> '{}', ' ') from (
  select jsonb_path_query(${documentos.conteudo}, '$.secoes[*].titulo') v
  union all select jsonb_path_query(${documentos.conteudo}, '$.secoes[*].texto')
  union all select jsonb_path_query(${documentos.conteudo}, '$.colunas[*]')
  union all select jsonb_path_query(${documentos.conteudo}, '$.linhas[*][*]')
) textos)`;

export async function listarDocumentos(db: Banco, f: { q?: string; categoria?: string; modelo?: boolean } = {}, pagina = 1) {
  const c: (SQL | undefined)[] = [];
  if (f.q) c.push(or(contem(documentos.titulo, f.q), contem(textoDoConteudo, f.q)));
  if (f.categoria) c.push(eq(documentos.categoria, f.categoria));
  if (f.modelo !== undefined) c.push(eq(documentos.modelo, f.modelo));
  const onde = and(...c);
  const [linhas, [{ total }]] = await Promise.all([
    db.select({
      id: documentos.id, titulo: documentos.titulo, categoria: documentos.categoria, modelo: documentos.modelo,
      tipo: sql<"texto" | "planilha">`${documentos.conteudo}->>'tipo'`, alteradoPor: documentos.alteradoPor, atualizadoEm: documentos.atualizadoEm,
    }).from(documentos).where(onde).orderBy(desc(documentos.atualizadoEm), asc(documentos.id)).limit(POR_PAGINA).offset((pagina - 1) * POR_PAGINA),
    db.select({ total: count() }).from(documentos).where(onde),
  ]);
  return { linhas, total };
}

export async function obterDocumento(db: Banco, id: string) {
  const [d] = await db.select().from(documentos).where(eq(documentos.id, id));
  return d ?? null;
}

export async function criarDocumento(db: Banco, autor: Autor, d: DadosDocumento, origem: string) {
  return db.transaction(async (tx) => {
    const [n] = await tx.insert(documentos).values({ ...d, autorNome: autor.nome, alteradoPor: autor.nome }).returning({ id: documentos.id });
    await registrar(tx, autor, "criou", "documento", n.id, { registro: d.titulo, origem });
    return n.id;
  });
}

export async function criarDeModelo(db: Banco, autor: Autor, slug: string) {
  const m = slug === "texto" || slug === "planilha" ? EM_BRANCO[slug] : MODELOS.find((x) => x.slug === slug);
  if (!m) throw new ErroDeRegra("Modelo não encontrado.");
  if ("somenteBaixar" in m && m.somenteBaixar) {
    throw new ErroDeRegra("Este modelo leva dados do paciente. Baixe em branco e preencha fora do sistema.");
  }
  return criarDocumento(db, autor, { titulo: m.titulo, categoria: m.categoria, modelo: false, conteudo: m.conteudo }, `modelo ${m.titulo}`);
}

/** Usar um modelo da equipe mantém o título; duplicar um documento comum marca a cópia. */
export async function duplicar(db: Banco, autor: Autor, id: string) {
  const d = await obterDocumento(db, id);
  if (!d) throw new ErroDeRegra("Este documento não existe mais.");
  const titulo = d.modelo ? d.titulo : `Cópia de ${d.titulo}`.slice(0, 160);
  return criarDocumento(db, autor, { titulo, categoria: d.categoria, modelo: false, conteudo: d.conteudo }, d.titulo);
}

/** A versão impede que uma pessoa apague, sem perceber, o que outra acabou de salvar. */
export async function salvarDocumento(db: Banco, autor: Autor, id: string, versao: number, d: DadosDocumento) {
  return db.transaction(async (tx) => {
    const [n] = await tx.update(documentos)
      .set({ ...d, versao: versao + 1, alteradoPor: autor.nome, atualizadoEm: new Date() })
      .where(and(eq(documentos.id, id), eq(documentos.versao, versao))).returning({ versao: documentos.versao });
    if (!n) {
      const [atual] = await tx.select({ por: documentos.alteradoPor }).from(documentos).where(eq(documentos.id, id));
      throw new ErroDeRegra(atual
        ? `${atual.por} salvou este documento depois que você o abriu. Copie o que escreveu, recarregue a página e refaça a alteração.`
        : "Este documento foi excluído.");
    }
    await registrar(tx, autor, "alterou", "documento", id, { registro: d.titulo, versao: n.versao, modelo: d.modelo });
    return n.versao;
  });
}

export async function excluirDocumento(db: Banco, autor: Autor, id: string) {
  await db.transaction(async (tx) => {
    const [d] = await tx.delete(documentos).where(eq(documentos.id, id)).returning({ titulo: documentos.titulo });
    if (!d) throw new ErroDeRegra("Este documento não existe mais.");
    await registrar(tx, autor, "excluiu", "documento", id, { registro: d.titulo });
  });
}
