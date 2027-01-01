// Cópia de segurança: todas as tabelas em um arquivo só, igual no banco embutido e no PostgreSQL.
import { createCipheriv, createDecipheriv, randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import { count, desc, eq, getTableColumns, getTableName, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { Banco } from "@/db";
import * as t from "@/db/schema";
import migracoes from "../../drizzle/meta/_journal.json";
import { ErroDeRegra, registrar } from "./usuarios";

/** Na ordem em que precisam ser gravadas: quem é citado vem antes. As sessões ficam de fora de propósito. */
export const TABELAS_DA_COPIA: PgTable[] = [
  t.usuarios, t.auditoria, t.contadores, t.configuracoes, t.profissionais, t.escalas, t.reunioes, t.capacitacoes, t.capacitacaoAvaliacoes, t.ocorrencias,
  t.planos, t.reuniaoParticipantes, t.capacitacaoParticipantes, t.demandas, t.andamentos, t.documentos, t.unidades, t.indicadores, t.envios, t.totais,
  t.fluxos, t.projetos, t.planosAcao,
];

type Linha = Record<string, unknown>;
type Copia = { versao: number; geradaEm: string; tabelas: Record<string, Linha[]> };
type Cabecalho = { formato: string; cifra: "aes-256-gcm" | "nenhuma"; sal?: string; iv?: string };

const FORMATO = "gestao-ad-copia-1";
/** Quantas mudanças de estrutura o banco já teve. Cópia de um sistema mais novo não cabe em um mais antigo. */
export const VERSAO_DO_BANCO = migracoes.entries.length;
const MAX_ABERTO = 512 * 1024 * 1024;
const TAM_SELO = 16;
const compactar = promisify(gzip), descompactar = promisify(gunzip);
const chaveDa = (senha: string, sal: Buffer) => new Promise<Buffer>((ok, falha) =>
  scrypt(senha.normalize("NFKC"), sal, 32, { N: 2 ** 15, r: 8, p: 2, maxmem: 2 ** 26 }, (e, k) => (e ? falha(e) : ok(k))));

export const ACAO_COPIA = "gerou cópia de segurança";
export const ENTIDADE_COPIA = "sistema";

/** Lê tudo em uma única transação, para a cópia não misturar antes e depois de uma alteração. */
export async function gerarCopia(db: Banco, senha: string | null): Promise<Buffer> {
  const tabelas = await db.transaction(async (tx) => {
    const r: Record<string, Linha[]> = {};
    for (const tabela of TABELAS_DA_COPIA) r[getTableName(tabela)] = await tx.select().from(tabela);
    return r;
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
  const copia: Copia = { versao: VERSAO_DO_BANCO, geradaEm: new Date().toISOString(), tabelas };
  const corpo = await compactar(JSON.stringify(copia));
  if (senha === null) return Buffer.concat([cabecalho({ formato: FORMATO, cifra: "nenhuma" }), corpo]);
  const sal = randomBytes(16), iv = randomBytes(12);
  const topo = cabecalho({ formato: FORMATO, cifra: "aes-256-gcm", sal: sal.toString("base64"), iv: iv.toString("base64") });
  const c = createCipheriv("aes-256-gcm", await chaveDa(senha, sal), iv);
  c.setAAD(topo);
  const cifrado = Buffer.concat([c.update(corpo), c.final()]);
  return Buffer.concat([topo, c.getAuthTag(), cifrado]);
}
const cabecalho = (c: Cabecalho) => Buffer.from(`${JSON.stringify(c)}\n`);

const INVALIDO = "Este arquivo não é uma cópia de segurança do GESTÃO AD ou está danificado.";

export async function abrirCopia(arquivo: Buffer, senha: string): Promise<Copia> {
  const fim = arquivo.subarray(0, 1000).indexOf(10);
  let topo: Cabecalho;
  try { topo = JSON.parse(arquivo.subarray(0, fim).toString()); } catch { throw new ErroDeRegra(INVALIDO); }
  if (fim < 0 || topo?.formato !== FORMATO) throw new ErroDeRegra(INVALIDO);
  let corpo = arquivo.subarray(fim + 1);
  if (topo.cifra !== "nenhuma") {
    if (!senha) throw new ErroDeRegra("Esta cópia é protegida. Informe a senha escolhida ao gerar o arquivo.");
    try {
      const d = createDecipheriv("aes-256-gcm", await chaveDa(senha, Buffer.from(topo.sal!, "base64")), Buffer.from(topo.iv!, "base64"), { authTagLength: TAM_SELO });
      d.setAAD(arquivo.subarray(0, fim + 1));
      d.setAuthTag(corpo.subarray(0, TAM_SELO));
      corpo = Buffer.concat([d.update(corpo.subarray(TAM_SELO)), d.final()]);
    } catch { throw new ErroDeRegra("A senha da cópia está incorreta ou o arquivo está danificado."); }
  }
  let copia: Copia;
  try { copia = JSON.parse((await descompactar(corpo, { maxOutputLength: MAX_ABERTO })).toString()); } catch { throw new ErroDeRegra(INVALIDO); }
  if (!Number.isInteger(copia?.versao) || typeof copia.tabelas !== "object" || !copia.tabelas?.usuarios?.length) throw new ErroDeRegra(INVALIDO);
  if (copia.versao > VERSAO_DO_BANCO) throw new ErroDeRegra("Esta cópia foi feita por uma versão mais nova do sistema. Atualize o sistema e tente de novo.");
  return copia;
}

/** Só funciona com o sistema vazio: restaurar nunca apaga nem mistura o que já existe. Ou entra tudo, ou nada. */
export async function restaurarCopia(db: Banco, copia: Copia) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(7201)`);
    for (const tabela of TABELAS_DA_COPIA.filter((x) => x !== t.auditoria)) {
      const [{ n }] = await tx.select({ n: count() }).from(tabela);
      if (n) throw new ErroDeRegra("O sistema já tem dados. A cópia só pode ser restaurada em um sistema vazio.");
    }
    let registros = 0;
    for (const tabela of TABELAS_DA_COPIA) {
      const datas = Object.entries(getTableColumns(tabela)).filter(([, c]) => c.dataType === "date").map(([nome]) => nome);
      const linhas = (copia.tabelas[getTableName(tabela)] ?? []).map((l) => {
        const nova = { ...l };
        for (const d of datas) if (nova[d]) nova[d] = new Date(String(nova[d]));
        return nova;
      });
      for (let i = 0; i < linhas.length; i += 500) await tx.insert(tabela).values(linhas.slice(i, i + 500));
      registros += linhas.length;
    }
    await registrar(tx, null, "restaurou cópia de segurança", ENTIDADE_COPIA, undefined, { copiaDe: copia.geradaEm, registros });
    return registros;
  });
}

/** Última cópia baixada por alguém e última feita sozinha pelo sistema. */
export async function ultimasCopias(db: Banco) {
  const ultima = async (automatica: boolean) => {
    const [l] = await db.select({ em: t.auditoria.em, quem: t.auditoria.usuarioNome }).from(t.auditoria)
      .where(sql`${eq(t.auditoria.acao, ACAO_COPIA)} and ${automatica ? sql`${t.auditoria.usuarioId} is null` : sql`${t.auditoria.usuarioId} is not null`}`)
      .orderBy(desc(t.auditoria.em)).limit(1);
    return l ?? null;
  };
  const [baixada, automatica] = await Promise.all([ultima(false), ultima(true)]);
  return { baixada, automatica };
}

const DIAS_SEM_COPIA = 30;
/** Verdadeiro quando ninguém baixa uma cópia há um mês. Sistema recém-instalado ainda não cobra. */
export async function copiaAtrasada(db: Banco, agora = new Date()) {
  const limite = new Date(agora.getTime() - DIAS_SEM_COPIA * 86_400_000);
  const { baixada } = await ultimasCopias(db);
  if (baixada) return baixada.em < limite;
  const [u] = await db.select({ em: sql<string | null>`min(${t.usuarios.criadoEm})` }).from(t.usuarios);
  return !!u.em && new Date(u.em) < limite;
}
