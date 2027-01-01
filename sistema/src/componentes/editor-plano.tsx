"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { acaoSalvarPlano } from "@/app/acoes-projetos";
import { Cronograma } from "@/componentes/cronograma";
import { AVISO_PACIENTE, BOTAO_ICONE, Campo, Editor } from "@/componentes/editor";
import { Progresso } from "@/componentes/progresso";
import { ACAO_EM_BRANCO, AVISO_REAIS, lerReais, textoCusto, type AcaoPlano, type DadosPlano } from "@/lib/planos";
import { atrasada, SITUACOES_ETAPA, SITUACOES_PROJETO } from "@/lib/projetos";

export function EditorPlano({ id, versao, inicial, projetos, hoje }: { id: string; versao: number; inicial: DadosPlano; projetos: { id: string; nome: string }[]; hoje: string }) {
  const [d, setD] = useState(inicial);
  const set = (x: Partial<DadosPlano>) => setD({ ...d, ...x });
  const acao = (i: number, x: Partial<AcaoPlano>) => set({ acoes: d.acoes.map((a, j) => (j === i ? { ...a, ...x } : a)) });
  const mover = (i: number, para: number) => { const n = [...d.acoes]; [n[i], n[para]] = [n[para], n[i]]; set({ acoes: n }); };
  const andando = d.situacao === "Em andamento";
  return (
    <Editor dados={d} inicial={inicial} versao={versao} acao={acaoSalvarPlano.bind(null, id)}
      arquivos={[{ nome: "PDF", href: `/baixar/plano/${id}/pdf` }, { nome: "Excel", href: `/baixar/plano/${id}/xlsx` }]}>
      <section className="cartao mb-5 space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
          <Campo rotulo="Nome do plano" valor={d.nome} mudar={(nome) => set({ nome })} max={160} />
          <label className="block text-sm font-medium">Situação
            <select className="campo font-normal" value={d.situacao} onChange={(e) => set({ situacao: e.target.value })}>{SITUACOES_PROJETO.map((s) => <option key={s}>{s}</option>)}</select>
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Responsável pelo plano" valor={d.responsavel} mudar={(responsavel) => set({ responsavel })} max={200} />
          <label className="block text-sm font-medium">Projeto <span className="font-normal text-suave">(opcional)</span>
            <select className="campo font-normal" value={d.projetoId ?? ""} onChange={(e) => set({ projetoId: e.target.value || null })}>
              <option value="">Nenhum</option>{projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </label>
        </div>
        <Campo rotulo="Objetivo" ajuda="O que este plano pretende resolver." linhas={2} valor={d.objetivo} mudar={(objetivo) => set({ objetivo })} max={1000} />
        <Campo rotulo="Meta" ajuda="Como saber que deu certo." linhas={2} valor={d.meta} mudar={(meta) => set({ meta })} max={1000} />
        <p className="text-sm text-suave">{AVISO_PACIENTE}</p>
      </section>
      <section className="cartao p-5">
        <h2 className="mb-3 font-semibold text-azul">Ações</h2>
        <Progresso etapas={d.acoes} tipo="acao" />
        {d.acoes.length > 0 && <p className="text-sm text-suave">{textoCusto(d.acoes)}</p>}
        <div className="mt-4"><Cronograma itens={d.acoes.map((a) => ({ ...a, nome: a.oQue }))} hoje={hoje} andando={andando} /></div>
        <ol className="mt-4 space-y-4">
          {d.acoes.map((a, i) => {
            const atraso = andando && atrasada(a, hoje);
            return (
              <li key={i} className={`rounded-lg border p-4 ${atraso ? "border-red-700" : "border-linha"}`} aria-label={`Ação ${i + 1}`}>
                <div className="flex items-end gap-1">
                  <div className="min-w-0 flex-1"><Campo rotulo={`Ação ${i + 1}: o que será feito?`} valor={a.oQue} mudar={(oQue) => acao(i, { oQue })} max={300} /></div>
                  <button type="button" className={BOTAO_ICONE} disabled={i === 0} onClick={() => mover(i, i - 1)} aria-label={`Subir ação ${i + 1}`} title="Subir"><ArrowUp className="size-5" aria-hidden /></button>
                  <button type="button" className={BOTAO_ICONE} disabled={i === d.acoes.length - 1} onClick={() => mover(i, i + 1)} aria-label={`Descer ação ${i + 1}`} title="Descer"><ArrowDown className="size-5" aria-hidden /></button>
                  <button type="button" className={BOTAO_ICONE} aria-label={`Retirar ação ${i + 1}`} title="Retirar"
                    onClick={() => { if (!a.oQue.trim() || window.confirm(`Retirar a ação “${a.oQue}”?`)) set({ acoes: d.acoes.filter((_, j) => j !== i) }); }}><X className="size-5" aria-hidden /></button>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Campo rotulo="Por que será feito?" linhas={2} valor={a.porQue} mudar={(porQue) => acao(i, { porQue })} max={1000} />
                  <Campo rotulo="Como será realizado?" linhas={2} valor={a.como} mudar={(como) => acao(i, { como })} max={2000} />
                  <Campo rotulo="Onde?" valor={a.onde} mudar={(onde) => acao(i, { onde })} max={200} />
                  <Campo rotulo="Quem será responsável?" valor={a.quem} mudar={(quem) => acao(i, { quem })} max={120} />
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <Campo rotulo="Quando começa?" tipo="date" valor={a.inicio ?? ""} mudar={(v) => acao(i, { inicio: v || null })} />
                  <Campo rotulo="Até quando?" tipo="date" valor={a.fim ?? ""} mudar={(v) => acao(i, { fim: v || null })} />
                  <div>
                    <Campo rotulo="Quanto custará? (R$)" valor={a.quanto} mudar={(quanto) => acao(i, { quanto })} max={30} />
                    {lerReais(a.quanto) === undefined && <p className="mt-1 text-sm text-red-700">{AVISO_REAIS}</p>}
                  </div>
                  <label className="block text-sm font-medium">Situação
                    <select className="campo font-normal" value={a.situacao} onChange={(e) => acao(i, { situacao: e.target.value })}>{SITUACOES_ETAPA.map((s) => <option key={s}>{s}</option>)}</select>
                  </label>
                </div>
                {atraso && <p className="mt-2 text-sm font-medium text-red-700">O prazo já passou.</p>}
              </li>
            );
          })}
        </ol>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className="botao-claro" disabled={d.acoes.length >= 60} onClick={() => set({ acoes: [...d.acoes, ACAO_EM_BRANCO] })}><Plus className="size-5" aria-hidden />Ação</button>
          <p className="text-sm text-suave">No custo, escreva 0 quando não houver gasto. Em branco significa que ainda não foi informado.</p>
        </div>
      </section>
    </Editor>
  );
}
