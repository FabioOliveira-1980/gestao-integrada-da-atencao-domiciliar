import type { Metadata } from "next";
import Link from "next/link";
import { CriarDocumento } from "@/componentes/criar-documento";
import { obterBanco } from "@/db";
import { formatarInstante } from "@/lib/datas";
import { FORMATOS } from "@/lib/documentos";
import { MODELOS } from "@/lib/modelos";
import { FRENTES } from "@/lib/paliativos";
import { pode } from "@/lib/permissoes";
import { AREA_PALIATIVOS } from "@/lib/projetos";
import { exigirPermissao } from "@/lib/sessao";
import { listarDocumentos } from "@/servicos/documentos";
import { listarFluxos } from "@/servicos/fluxos";

export const metadata: Metadata = { title: "Organização do cuidado" };
const NOME = { pdf: "PDF", docx: "Word", xlsx: "Excel" };
const link = "text-verde-escuro underline";

export default async function PaginaOrganizacao() {
  const s = await exigirPermissao("paliativos");
  const db = await obterBanco();
  const [{ linhas, total }, fluxos] = await Promise.all([listarDocumentos(db, { categoria: AREA_PALIATIVOS }), listarFluxos(db, s.perfil, { q: "paliativos" })]);
  const criar = pode(s.perfil, "documentos", "editar");
  return (
    <>
      <h1 className="text-lg font-semibold text-azul">Organização do cuidado</h1>
      <p className="mb-5 mt-1 max-w-3xl text-suave">Oito frentes para a equipe conferir e os materiais de cada uma. Os que levam dados do paciente são só para baixar em branco e guardar no prontuário.</p>
      <ul className="grid gap-4 lg:grid-cols-2">
        {FRENTES.map((f) => (
          <li key={f.titulo} className="cartao flex flex-col p-5">
            <h2 className="font-semibold text-azul">{f.titulo}</h2>
            <p className="mt-1 text-suave">{f.descricao}</p>
            <ul className="my-3 flex-1 list-disc space-y-1 pl-5">{f.perguntas.map((p) => <li key={p}>{p}</li>)}</ul>
            {f.materiais.map((slug) => {
              const m = MODELOS.find((x) => x.slug === slug)!;
              return (
                <div key={slug} className="flex items-center justify-between gap-4 border-t border-linha pt-3 [&+&]:mt-3">
                  <div><p className="font-medium">{m.titulo}</p>
                    <p className="flex flex-wrap gap-x-3 text-sm">{FORMATOS[m.conteudo.tipo].map((x) => <a key={x} download className={`${link} py-1`} href={`/baixar/modelo/${slug}/${x}`} aria-label={`Baixar ${m.titulo} em branco, ${NOME[x]}`}>{NOME[x]} em branco</a>)}</p>
                  </div>
                  {criar && !m.somenteBaixar && <CriarDocumento origem="pronto" referencia={slug} rotulo="Usar" descricao={`Usar ${m.titulo}`} />}
                </div>
              );
            })}
          </li>
        ))}
      </ul>
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-lg font-semibold text-azul">Materiais da equipe</h2>
          {linhas.length === 0 ? <p className="cartao p-5 text-suave">Nenhum material criado ainda. Use um dos modelos acima.</p> : (
            <ul className="cartao divide-y divide-linha">{linhas.slice(0, 8).map((d) => (
              <li key={d.id} className="p-4"><Link href={`/documentos/${d.id}`} className={`font-medium ${link}`}>{d.titulo}</Link><p className="text-sm text-suave">{formatarInstante(d.atualizadoEm)}, por {d.alteradoPor}</p></li>
            ))}</ul>
          )}
          {total > 8 && <p className="mt-3"><Link className={link} href={`/documentos?categoria=${encodeURIComponent(AREA_PALIATIVOS)}`}>Ver os {total} materiais</Link></p>}
        </section>
        <section>
          <h2 className="mb-3 text-lg font-semibold text-azul">Fluxos relacionados</h2>
          {fluxos.length === 0 ? <p className="cartao p-5 text-suave">Nenhum fluxo sobre o tema disponível. <Link className={link} href="/fluxos">Abrir a biblioteca</Link></p> : (
            <ul className="cartao divide-y divide-linha">{fluxos.map((f) => <li key={f.id} className="p-4"><Link href={`/fluxos/${f.id}`} className={`font-medium ${link}`}>{f.titulo}</Link><p className="text-sm text-suave">{f.situacao}</p></li>)}</ul>
          )}
        </section>
      </div>
    </>
  );
}
