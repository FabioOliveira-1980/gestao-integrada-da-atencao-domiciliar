import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Baixar } from "@/componentes/baixar";
import { BotaoExcluir, FormCadastro } from "@/componentes/form-cadastro";
import { obterBanco } from "@/db";
import { EQUIPE } from "@/lib/cadastros";
import { formatarHoras, hoje } from "@/lib/datas";
import { exibir, paraFormulario } from "@/lib/exibicao";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { obter, opcoesDeProfissionais, resumoDoProfissional } from "@/servicos/cadastros";

const acharCadastro = (aba: string) => EQUIPE.find((c) => c.slug === aba);

type Props = { params: Promise<{ aba: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: acharCadastro((await params).aba)?.nome };
}

export default async function PaginaRegistro({ params }: Props) {
  const { aba, id } = await params;
  const c = acharCadastro(aba);
  if (!c || !z.uuid().safeParse(id).success) notFound();
  const s = await exigirPermissao(c.recurso);
  const db = await obterBanco();
  const r = await obter(db, c, id);
  if (!r) notFound();

  const ligados = [...((r.participantes as string[]) ?? []), ...(r.profissionalId ? [r.profissionalId as string] : [])];
  const pessoas = c.slug === "profissionais" ? [] : await opcoesDeProfissionais(db, ligados);
  const resumo = c.slug === "profissionais" ? await resumoDoProfissional(db, id, hoje()) : null;
  const editar = pode(s.perfil, c.recurso, "editar");
  const nomeDe = (x: string) => pessoas.find((p) => p.id === x)?.nome ?? "";

  return (
    <>
      <Link href={`/equipe/${c.slug}`} className="text-verde-escuro underline">Voltar para {c.nome.toLowerCase()}</Link>
      <h1 className="mb-4 mt-3 text-xl font-semibold text-azul">{String(r[c.principal])}</h1>
      {resumo && (
        <p className="mb-4 text-suave">
          Neste ano: {resumo.reunioes} {resumo.reunioes === 1 ? "reunião" : "reuniões"}, {resumo.capacitacoes}{" "}
          {resumo.capacitacoes === 1 ? "capacitação" : "capacitações"} ({formatarHoras(resumo.horas)}).{" "}
          <Link href={`/equipe/escalas?profissional=${id}`} className="text-verde-escuro underline">Ver escala</Link>
        </p>
      )}
      {c.slug === "capacitacoes" && pode(s.perfil, "projetos") && <p className="mb-4"><Link href={`/projetos/educacao/${id}`} className="text-verde-escuro underline">Ver presença, avaliação e relatório</Link></p>}
      {c.slug === "reunioes" && <div className="mb-4 flex flex-wrap items-center gap-3"><Baixar base={`/baixar/ata/${id}`} formatos={["pdf", "docx"]} rotulo="Ata" />{editar && <span className="text-sm text-suave">Salve as alterações antes de baixar.</span>}</div>}
      <div className="cartao max-w-2xl p-5">
        {editar ? (
          <FormCadastro slug={c.slug} rota={c.rota} id={id} campos={c.campos} valores={paraFormulario(c, r)} pessoas={pessoas} />
        ) : (
          <dl className="space-y-4">
            {c.campos.map((f) => {
              const texto = f.tipo === "participantes" ? ((r.participantes as string[]) ?? []).map(nomeDe).join(", ")
                : f.tipo === "profissional" ? nomeDe(r.profissionalId as string) : exibir(f, r);
              return (
                <div key={f.nome}>
                  <dt className="text-sm text-suave">{f.tipo === "marcado" ? "Situação" : f.rotulo}</dt>
                  <dd className="whitespace-pre-wrap [overflow-wrap:anywhere]">{texto || "Não informado"}</dd>
                </div>
              );
            })}
          </dl>
        )}
      </div>
      {pode(s.perfil, c.recurso, "excluir") && <BotaoExcluir slug={c.slug} id={id} />}
    </>
  );
}
