import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { anotarFalha, bloqueado } from "@/lib/limite";
import { mesmaOrigem } from "@/lib/origem";
import { PERFIS, pode } from "@/lib/permissoes";

const arquivos = (p: string): string[] => readdirSync(p).flatMap((f) => { const c = join(p, f); return statSync(c).isDirectory() ? arquivos(c) : [c]; });
const ler = (f: string) => readFileSync(f, "utf8");

test("toda tela de dentro do sistema confere a permissão", () => {
  const LIVRES = ["sem-acesso", join("equipe", "page.tsx"), join("paliativos", "page.tsx")]; // só avisam ou redirecionam
  const telas = arquivos("src/app/(app)").filter((f) => f.endsWith("page.tsx") || f.endsWith("route.ts"));
  expect(telas.length).toBeGreaterThan(40);
  const abertas = telas.filter((f) => !/exigirPermissao\(|<(ListaDeProjetos|NovoProjeto|FichaDoProjeto) /.test(ler(f)) && !LIVRES.some((l) => f.includes(l)));
  expect(abertas).toEqual([]);
  expect(ler("src/componentes/telas-projeto.tsx").match(/export async function/g)).toHaveLength(ler("src/componentes/telas-projeto.tsx").match(/await exigirPermissao\(/g)!.length);
});

test("toda ação do servidor confere a permissão, exceto as da porta de entrada", () => {
  const PUBLICAS = ["acaoPrimeiroAcesso", "acaoEntrar", "acaoSair", "acaoTrocarSenha"];
  const sem: string[] = [];
  for (const f of arquivos("src/app").filter((f) => /acoes[^/\\]*\.ts$/.test(f))) {
    const partes = ler(f).split(/(?=export async function )/).slice(1);
    for (const p of partes) {
      const nome = /function (\w+)/.exec(p)![1];
      if (!/exigirPermissao\(|salvarEditor\(|executar\(/.test(p) && !PUBLICAS.includes(nome)) sem.push(nome);
    }
  }
  expect(sem).toEqual([]);
});

test("cópia de segurança e IA são só do administrador", () => {
  expect(PERFIS.filter((p) => pode(p, "sistema"))).toEqual(["administrador"]);
});

test("nenhuma tela escreve HTML cru nem usa endereço do banco no navegador", () => {
  const fontes = arquivos("src").filter((f) => /\.tsx?$/.test(f));
  expect(fontes.filter((f) => /dangerouslySetInnerHTML|innerHTML\s*=|\beval\(/.test(ler(f)))).toEqual([]);
  expect(fontes.filter((f) => /NEXT_PUBLIC_/.test(ler(f)))).toEqual([]);
});

test("freio por rede bloqueia após 30 falhas e libera depois de dez minutos", () => {
  const t = 1_000_000;
  for (let i = 0; i < 29; i++) anotarFalha("1.1.1.1", t);
  expect(bloqueado("1.1.1.1", t)).toBe(false);
  anotarFalha("1.1.1.1", t);
  expect([bloqueado("1.1.1.1", t), bloqueado("2.2.2.2", t), bloqueado("1.1.1.1", t + 601_000)]).toEqual([true, false, false]);
  anotarFalha("1.1.1.1", t + 601_000);
  expect(bloqueado("1.1.1.1", t + 601_000)).toBe(false);
});

test("pedido de outro site é recusado", () => {
  const r = (h: Record<string, string>) => mesmaOrigem(new Request("http://x.test/a", { method: "POST", headers: h }));
  expect([r({ host: "ad.test", origin: "https://ad.test" }), r({ host: "ad.test", origin: "https://mau.test" }), r({ host: "ad.test" }), r({ host: "ad.test", origin: "null" })]).toEqual([true, false, false, false]);
});
