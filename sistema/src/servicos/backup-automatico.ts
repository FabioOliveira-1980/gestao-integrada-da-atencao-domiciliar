import "server-only";
import { mkdir, readdir, rename, unlink, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { obterBanco } from "@/db";
import { auditoria } from "@/db/schema";
import { hoje } from "@/lib/datas";
import { ACAO_COPIA, ENTIDADE_COPIA, gerarCopia } from "./backup";
import { existeUsuario } from "./usuarios";

const GUARDAR = 30;
const NOME = /^gestao-ad-\d{4}-\d{2}-\d{2}\.copia$/;

/** Onde e como gravar. Nulo quando a cópia automática não está configurada. */
export function configuracaoAutomatica(): { pasta: string; senha: string | null } | null {
  const senha = process.env.BACKUP_SENHA || null;
  if (process.env.BACKUP_DIR) return senha || process.env.NODE_ENV !== "production" ? { pasta: process.env.BACKUP_DIR, senha } : null;
  if (process.env.DATABASE_URL) return null;
  const banco = process.env.PGLITE_DIR ?? ".dados/principal";
  return { pasta: join(dirname(banco), "copias", `automaticas-${basename(banco)}`), senha };
}

/** Uma cópia por dia, com as 30 mais recentes guardadas. Devolve o nome do arquivo criado ou nulo. */
export async function copiarSePreciso(): Promise<string | null> {
  const c = configuracaoAutomatica();
  if (!c) return null;
  const db = await obterBanco();
  if (!(await existeUsuario(db))) return null;
  await mkdir(/* turbopackIgnore: true */ c.pasta, { recursive: true });
  const nome = `gestao-ad-${hoje()}.copia`;
  const feitas = (await readdir(/* turbopackIgnore: true */ c.pasta)).filter((f) => NOME.test(f)).sort();
  if (feitas.includes(nome)) return null;
  const destino = join(/* turbopackIgnore: true */ c.pasta, nome);
  // Grava com outro nome e só depois troca: uma queda no meio não deixa cópia pela metade.
  await writeFile(`${destino}.parcial`, await gerarCopia(db, c.senha), { mode: 0o600 });
  await rename(`${destino}.parcial`, destino);
  await db.insert(auditoria).values({ usuarioNome: "Sistema (automático)", acao: ACAO_COPIA, entidade: ENTIDADE_COPIA, detalhes: { arquivo: nome } });
  for (const f of [...feitas, nome].slice(0, -GUARDAR)) await unlink(join(/* turbopackIgnore: true */ c.pasta, f));
  return nome;
}

const g = globalThis as unknown as { __copias?: NodeJS.Timeout };

export function agendarCopias() {
  if (g.__copias) return;
  const tentar = () => copiarSePreciso().catch((e) => console.error("Falha na cópia de segurança automática:", e instanceof Error ? e.message : e));
  g.__copias = setInterval(tentar, 60 * 60 * 1000);
  setTimeout(tentar, 60 * 1000).unref();
  g.__copias.unref();
}
