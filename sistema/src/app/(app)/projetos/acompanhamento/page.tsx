import type { Metadata } from "next";
import Link from "next/link";
import { MoverTarefa } from "@/componentes/mover-tarefa";
import { FiltroNome, lerBusca } from "@/componentes/filtro-nome";
import { obterBanco } from "@/db";
import { formatarData, hoje } from "@/lib/datas";
import { SITUACOES_ETAPA } from "@/lib/projetos";
import { exigirPermissao } from "@/lib/sessao";
import { listarTarefas } from "@/servicos/tarefas";

export const metadata: Metadata = { title: "Acompanhamento" };

const simples = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const LIMITE = 40;

export default async function PaginaAcompanhamento({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await exigirPermissao("projetos"), b = await lerBusca(searchParams);
  const todas = await listarTarefas(await obterBanco(), s.perfil, hoje());
  const registros = [...new Map(todas.map((t) => [t.id, t.registro]))].map(([valor, nome]) => ({ valor, nome })).sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
  const q = simples(b.q ?? "");
  const lista = todas.filter((t) => (!b.registro || t.id === b.registro) && simples(`${t.nome} ${t.responsavel}`).includes(q));
  return (
    <>
      <h1 className="text-lg font-semibold text-azul">Acompanhamento</h1>
      <p className="mb-4 text-suave">Etapas dos projetos e ações dos planos que estão Em andamento, inclusive os de cuidados paliativos.</p>
      {todas.length === 0 ? <p className="cartao p-8 text-center text-suave">Nenhuma atividade para acompanhar. Mude a situação de um projeto ou plano para Em andamento e ele aparece aqui.</p> : (
        <>
          <FiltroNome rotulo="Procurar atividade ou responsável" q={b.q} campo={{ nome: "registro", rotulo: "Projeto ou plano", todos: "Todos" }} opcoes={registros} valor={b.registro} limpar="/projetos/acompanhamento" />
          <div className="grid items-start gap-4 lg:grid-cols-3">
            {SITUACOES_ETAPA.map((situacao) => {
              const coluna = lista.filter((t) => t.situacao === situacao);
              // Nas concluídas, as de prazo mais recente vêm primeiro.
              const visiveis = (situacao === "Concluída" ? [...coluna].reverse() : coluna).slice(0, LIMITE);
              return (
                <section key={situacao} className="rounded-xl bg-slate-200/60 p-3" aria-label={situacao}>
                  <h2 className="mb-3 flex items-center justify-between px-1 font-semibold text-azul">{situacao}<span className="text-sm font-medium text-suave">{coluna.length}</span></h2>
                  {coluna.length === 0 ? <p className="px-1 pb-2 text-sm text-suave">Nenhuma atividade</p> : (
                    <ul className="space-y-3">
                      {visiveis.map((t) => (
                        <li key={`${t.id}-${t.indice}`} className={`rounded-lg border bg-white p-3 ${t.atrasada ? "border-red-700" : "border-linha"}`}>
                          <p className="font-medium [overflow-wrap:anywhere]">{t.nome}</p>
                          <p className="text-sm text-suave">{t.responsavel || "Sem responsável"}{t.fim && `, prazo ${formatarData(t.fim)}`}</p>
                          {t.atrasada && <p className="text-sm font-medium text-red-700">Atrasada</p>}
                          <Link href={t.href} className="text-sm text-verde-escuro underline">{t.origem === "projeto" ? "Projeto" : "Plano"} {t.registro}</Link>
                          {t.editavel && <MoverTarefa origem={t.origem} id={t.id} indice={t.indice} versao={t.versao} situacao={t.situacao} nome={t.nome} />}
                        </li>
                      ))}
                    </ul>
                  )}
                  {coluna.length > LIMITE && <p className="mt-3 px-1 text-sm text-suave">Mostrando {LIMITE} de {coluna.length}. Use o filtro para ver as demais.</p>}
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
