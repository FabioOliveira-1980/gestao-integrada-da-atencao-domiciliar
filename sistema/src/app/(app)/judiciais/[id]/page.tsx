import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { acaoApagarAndamento } from "@/app/acoes-judiciais";
import { Excluir } from "@/componentes/excluir";
import { FormAndamento } from "@/componentes/form-andamento";
import { BotaoExcluir, FormCadastro } from "@/componentes/form-cadastro";
import { SeloPrazo } from "@/componentes/selo-prazo";
import { obterBanco } from "@/db";
import { JUDICIAIS as c } from "@/lib/cadastros";
import { formatarInstante, hoje } from "@/lib/datas";
import { exibir, paraFormulario } from "@/lib/exibicao";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { obter, opcoesDeProfissionais } from "@/servicos/cadastros";
import { listarAndamentos } from "@/servicos/judiciais";

export const metadata: Metadata = { title: "Demanda judicial" };

export default async function PaginaDemanda({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirPermissao("judiciais");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await obterBanco();
  const r = await obter(db, c, id);
  if (!r) notFound();
  const responsavel = r.profissionalId as string | null;
  const [pessoas, historico] = await Promise.all([opcoesDeProfissionais(db, responsavel ? [responsavel] : []), listarAndamentos(db, id)]);
  const editar = pode(s.perfil, "judiciais", "editar");
  const excluir = pode(s.perfil, "judiciais", "excluir");

  return (
    <>
      <Link href="/judiciais" className="text-verde-escuro underline">Voltar para demandas</Link>
      <div className="mb-4 mt-3 flex flex-wrap items-center gap-4">
        <h1 className="text-2xl font-semibold text-azul">{String(r.codigo)}</h1>
        <SeloPrazo demanda={{ prazo: r.prazo as string | null, situacao: r.situacao as string }} hoje={hoje()} />
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_400px]">
        <div className="cartao p-5">
          {editar ? <FormCadastro slug={c.slug} rota={c.rota} id={id} campos={c.campos} valores={paraFormulario(c, r)} pessoas={pessoas} /> : (
            <dl className="space-y-4">
              {c.campos.map((f) => (
                <div key={f.nome}>
                  <dt className="text-sm text-suave">{f.rotulo}</dt>
                  <dd className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                    {(f.tipo === "profissional" ? pessoas.find((p) => p.id === responsavel)?.nome : exibir(f, r)) || "Não informado"}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <section className="cartao p-5">
          <h2 className="mb-4 text-lg font-semibold text-azul">Andamento</h2>
          {editar && <FormAndamento demandaId={id} />}
          <ol className={`space-y-4 ${editar ? "mt-5 border-t border-linha pt-5" : ""}`}>
            {historico.map((a) => (
              <li key={a.id}>
                <p className="text-sm text-suave">{formatarInstante(a.em)}, {a.autorNome}</p>
                <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{a.texto}</p>
                {excluir && !a.automatico && <Excluir discreto acao={acaoApagarAndamento.bind(null, a.id)} rotulo="Apagar anotação" pergunta="Apagar esta anotação?" />}
              </li>
            ))}
          </ol>
        </section>
      </div>
      {excluir && <BotaoExcluir slug={c.slug} id={id} />}
    </>
  );
}
