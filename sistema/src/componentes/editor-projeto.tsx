"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { acaoSalvarProjeto } from "@/app/acoes-projetos";
import { AVISO_PACIENTE, BOTAO_ICONE, Campo, Editor } from "@/componentes/editor";
import { Cronograma } from "@/componentes/cronograma";
import { Progresso } from "@/componentes/progresso";
import { atrasada, SITUACOES_ETAPA, SITUACOES_PROJETO, TEXTOS_DO_PROJETO, type AreaProjeto, type DadosProjeto, type EtapaProjeto } from "@/lib/projetos";

const MAX = { justificativa: 5000, objetivoGeral: 1000, objetivosEspecificos: 3000, publicoAlvo: 1000, metodologia: 5000, recursos: 3000, indicadores: 3000 };

export function EditorProjeto({ area, id, versao, inicial, hoje, baixar }: { area: AreaProjeto; id: string; versao: number; inicial: DadosProjeto; hoje: string; baixar: string }) {
  const [d, setD] = useState(inicial);
  const set = (x: Partial<DadosProjeto>) => setD({ ...d, ...x });
  const etapa = (i: number, x: Partial<EtapaProjeto>) => set({ etapas: d.etapas.map((e, j) => (j === i ? { ...e, ...x } : e)) });
  const mover = (i: number, para: number) => { const n = [...d.etapas]; [n[i], n[para]] = [n[para], n[i]]; set({ etapas: n }); };
  return (
    <Editor dados={d} inicial={inicial} versao={versao} acao={acaoSalvarProjeto.bind(null, area, id)}
      arquivos={[{ nome: "PDF", href: `${baixar}/pdf` }, { nome: "Word", href: `${baixar}/docx` }]}>
      <section className="cartao mb-5 space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
          <Campo rotulo="Nome do projeto" valor={d.nome} mudar={(nome) => set({ nome })} max={160} />
          <label className="block text-sm font-medium">Situação
            <select className="campo font-normal" value={d.situacao} onChange={(e) => set({ situacao: e.target.value })}>{SITUACOES_PROJETO.map((s) => <option key={s}>{s}</option>)}</select>
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_180px_180px]">
          <Campo rotulo="Responsáveis" valor={d.responsavel} mudar={(responsavel) => set({ responsavel })} max={200} />
          <Campo rotulo="Início" tipo="date" valor={d.inicio ?? ""} mudar={(v) => set({ inicio: v || null })} />
          <Campo rotulo="Término" tipo="date" valor={d.fim ?? ""} mudar={(v) => set({ fim: v || null })} />
        </div>
        <p className="text-sm text-suave">{AVISO_PACIENTE}</p>
      </section>
      <section className="cartao mb-5 space-y-4 p-5">
        <h2 className="font-semibold text-azul">Planejamento</h2>
        {TEXTOS_DO_PROJETO.map((c) => <Campo key={c.nome} rotulo={c.rotulo} ajuda={c.ajuda} linhas={c.linhas} valor={d[c.nome]} mudar={(v) => set({ [c.nome]: v })} max={MAX[c.nome]} />)}
      </section>
      <section className="cartao p-5">
        <h2 className="mb-3 font-semibold text-azul">Etapas e cronograma</h2>
        <Progresso etapas={d.etapas} />
        <div className="mt-4"><Cronograma itens={d.etapas} hoje={hoje} andando={d.situacao === "Em andamento"} /></div>
        <ol className="mt-4 space-y-4">
          {d.etapas.map((e, i) => (
            <li key={i} className={`rounded-lg border p-3 ${d.situacao === "Em andamento" && atrasada(e, hoje) ? "border-red-700" : "border-linha"}`} aria-label={`Etapa ${i + 1}`}>
              <div className="flex items-end gap-1">
                <div className="min-w-0 flex-1"><Campo rotulo={`Etapa ${i + 1}`} valor={e.nome} mudar={(nome) => etapa(i, { nome })} max={200} /></div>
                <button type="button" className={BOTAO_ICONE} disabled={i === 0} onClick={() => mover(i, i - 1)} aria-label={`Subir etapa ${i + 1}`} title="Subir"><ArrowUp className="size-5" aria-hidden /></button>
                <button type="button" className={BOTAO_ICONE} disabled={i === d.etapas.length - 1} onClick={() => mover(i, i + 1)} aria-label={`Descer etapa ${i + 1}`} title="Descer"><ArrowDown className="size-5" aria-hidden /></button>
                <button type="button" className={BOTAO_ICONE} aria-label={`Retirar etapa ${i + 1}`} title="Retirar"
                  onClick={() => { if (!e.nome.trim() || window.confirm(`Retirar a etapa “${e.nome}”?`)) set({ etapas: d.etapas.filter((_, j) => j !== i) }); }}><X className="size-5" aria-hidden /></button>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_170px_170px_170px]">
                <Campo rotulo="Responsável" valor={e.responsavel} mudar={(responsavel) => etapa(i, { responsavel })} max={120} />
                <Campo rotulo="Início" tipo="date" valor={e.inicio ?? ""} mudar={(v) => etapa(i, { inicio: v || null })} />
                <Campo rotulo="Prazo" tipo="date" valor={e.fim ?? ""} mudar={(v) => etapa(i, { fim: v || null })} />
                <label className="block text-sm font-medium">Situação
                  <select className="campo font-normal" value={e.situacao} onChange={(ev) => etapa(i, { situacao: ev.target.value })}>{SITUACOES_ETAPA.map((s) => <option key={s}>{s}</option>)}</select>
                </label>
              </div>
              {d.situacao === "Em andamento" && atrasada(e, hoje) && <p className="mt-2 text-sm font-medium text-red-700">O prazo já passou.</p>}
            </li>
          ))}
        </ol>
        <button type="button" className="botao-claro mt-4" disabled={d.etapas.length >= 60}
          onClick={() => set({ etapas: [...d.etapas, { nome: "", responsavel: "", inicio: null, fim: null, situacao: SITUACOES_ETAPA[0] }] })}><Plus className="size-5" aria-hidden />Etapa</button>
      </section>
    </Editor>
  );
}
