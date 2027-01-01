"use client";

import { useRef, useState } from "react";
import { Plus, Trash2, Undo2, X } from "lucide-react";
import { acaoSalvarFluxo } from "@/app/acoes-fluxos";
import { DesenhoFluxo } from "@/componentes/desenho-fluxo";
import { AVISO_PACIENTE, BOTAO_ICONE, Campo, Editor } from "@/componentes/editor";
import { CAMPOS_DA_FICHA, inserir, MAX_ETAPAS, MAX_SAIDAS, nomeDaEtapa, problemas, retirar, SITUACOES_FLUXO, TIPOS_DE_ETAPA, type DadosFluxo, type Etapa } from "@/lib/fluxos";

const MAX_FICHA = { objetivo: 600, responsavel: 120, prazo: 200, setores: 600, criterios: 2000, documentos: 2000, indicadores: 1000 };

function PainelEtapa({ etapa: e, etapas, mudar, estruturar, escolher }: {
  etapa: Etapa; etapas: Etapa[]; mudar: (e: Etapa) => void; estruturar: (etapas: Etapa[], escolhida: string) => void; escolher: (id: string) => void;
}) {
  const saida = (k: number, s: Partial<Etapa["saidas"][number]>) => mudar({ ...e, saidas: e.saidas.map((x, j) => (j === k ? { ...x, ...s } : x)) });
  const acrescentar = (k: number, tipo: "etapa" | "decisao" | "fim") => { const r = inserir(etapas, e.id, k, tipo); estruturar(r.etapas, r.novo); };
  const cheio = etapas.length >= MAX_ETAPAS;
  const destinos = etapas.filter((x) => x.tipo !== "inicio" && x.id !== e.id);
  const decisao = e.tipo === "decisao";
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold text-azul">{TIPOS_DE_ETAPA[e.tipo]}</h3>
        {e.tipo !== "inicio" && (
          <button type="button" className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 text-sm text-red-700 underline"
            onClick={() => estruturar(retirar(etapas, e.id), etapas.find((x) => x.saidas.some((s) => s.para === e.id))?.id ?? etapas[0].id)}><Trash2 className="size-4" aria-hidden />Retirar</button>
        )}
      </div>
      <Campo rotulo={decisao ? "Pergunta da decisão" : "Texto da caixa"} valor={e.texto} mudar={(texto) => mudar({ ...e, texto })} max={140} linhas={2} />
      {(e.tipo === "etapa" || decisao) && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <Campo rotulo="Responsável" valor={e.responsavel} mudar={(responsavel) => mudar({ ...e, responsavel })} max={80} />
            <Campo rotulo="Prazo" valor={e.prazo} mudar={(prazo) => mudar({ ...e, prazo })} max={40} />
          </div>
          <Campo rotulo="Orientações" ajuda="Aparecem no passo a passo, fora do desenho." valor={e.detalhe} mudar={(detalhe) => mudar({ ...e, detalhe })} max={1000} linhas={3} />
        </>
      )}
      {e.saidas.map((s, k) => (
        <fieldset key={k} className="rounded-lg border border-linha p-3">
          <legend className="px-1 text-sm font-medium text-azul">{decisao ? `Resposta ${k + 1}` : "Próximo passo"}</legend>
          {decisao && (
            <div className="mb-3 flex items-end gap-2">
              <div className="min-w-0 flex-1"><Campo rotulo="Se a resposta for" valor={s.rotulo} mudar={(rotulo) => saida(k, { rotulo })} max={30} /></div>
              <button type="button" className={BOTAO_ICONE} disabled={e.saidas.length <= 2} aria-label={`Retirar resposta ${s.rotulo || k + 1}`} title="Retirar resposta"
                onClick={() => estruturar(etapas.map((x) => x.id === e.id ? { ...x, saidas: x.saidas.filter((_, j) => j !== k) } : x), e.id)}><X className="size-5" aria-hidden /></button>
            </div>
          )}
          <label className="block text-sm font-medium">{decisao ? "Ir para" : "Depois, ir para"}
            <select className="campo font-normal" value={s.para} onChange={(ev) => saida(k, { para: ev.target.value })}>
              <option value="">Escolha o próximo passo</option>
              {destinos.map((x) => <option key={x.id} value={x.id}>{TIPOS_DE_ETAPA[x.tipo]}: {nomeDaEtapa(x)}</option>)}
            </select>
          </label>
          <div className="mt-2 flex flex-wrap gap-x-4">
            <span className="flex min-h-9 items-center text-sm text-suave">Colocar aqui:</span>
            {(["etapa", "decisao", ...(s.para ? [] : ["fim" as const])] as const).map((t) => (
              <button key={t} type="button" disabled={cheio} className="inline-flex min-h-9 cursor-pointer items-center gap-1 text-sm font-medium text-verde-escuro underline disabled:opacity-40" onClick={() => acrescentar(k, t)}>
                <Plus className="size-4" aria-hidden />{{ etapa: "nova etapa", decisao: "nova decisão", fim: "fim" }[t]}
              </button>
            ))}
            {s.para && <button type="button" className="min-h-9 cursor-pointer text-sm text-verde-escuro underline" onClick={() => escolher(s.para)}>Abrir o próximo</button>}
          </div>
        </fieldset>
      ))}
      {decisao && e.saidas.length < MAX_SAIDAS && (
        <button type="button" className="botao-claro" onClick={() => mudar({ ...e, saidas: [...e.saidas, { rotulo: "", para: "" }] })}><Plus className="size-5" aria-hidden />Resposta</button>
      )}
      {cheio && <p className="text-sm text-suave">O fluxo chegou ao limite de {MAX_ETAPAS} etapas. Divida em dois fluxos.</p>}
    </div>
  );
}

export function EditorFluxo({ id, versao, inicial }: { id: string; versao: number; inicial: DadosFluxo }) {
  const [d, setD] = useState(inicial);
  const [escolhida, setEscolhida] = useState("ini");
  const [anterior, setAnterior] = useState<Etapa[] | null>(null);
  const painel = useRef<HTMLDivElement>(null);
  const etapa = d.etapas.find((e) => e.id === escolhida) ?? d.etapas[0];
  const falhas = problemas(d.etapas);

  const escolher = (x: string) => {
    setEscolhida(x);
    // No celular o painel fica abaixo do desenho.
    if (window.innerWidth < 1024) painel.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const estruturar = (etapas: Etapa[], nova: string) => { setAnterior(d.etapas); setD({ ...d, etapas }); setEscolhida(nova); };
  const mudar = (e: Etapa) => { setAnterior(null); setD({ ...d, etapas: d.etapas.map((x) => (x.id === e.id ? e : x)) }); };
  const situar = (situacao: string) => setD({ ...d, situacao, ...(situacao === "Rascunho" ? { aprovadoPor: "", revisarEm: null } : {}) });

  return (
    <Editor dados={d} inicial={inicial} versao={versao} acao={acaoSalvarFluxo.bind(null, id)}
      arquivos={[{ nome: "PDF", href: `/baixar/fluxo/${id}/pdf` }, { nome: "Word", href: `/baixar/fluxo/${id}/docx` }]}>
      {d.situacao === "Vigente" && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-amber-900">Este fluxo está Vigente. Para mudar o conteúdo, passe a situação para Rascunho, no fim da página, e aprove de novo depois.</p>}
      <section className="cartao mb-5 p-5">
        <Campo rotulo="Nome do fluxo" valor={d.titulo} mudar={(titulo) => setD({ ...d, titulo })} max={120} />
        <p className="mt-2 text-sm text-suave">{AVISO_PACIENTE}</p>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <section className="cartao overflow-hidden">
          <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-linha px-5 py-2">
            <div><h2 className="font-semibold text-azul">Desenho</h2><p className="text-sm text-suave">Clique em uma caixa para editar.</p></div>
            {anterior && <button type="button" className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 text-sm font-medium text-verde-escuro underline" onClick={() => { setD({ ...d, etapas: anterior }); setAnterior(null); }}><Undo2 className="size-4" aria-hidden />Desfazer</button>}
          </div>
          <div className="max-h-[75vh] overflow-auto"><DesenhoFluxo etapas={d.etapas} titulo={d.titulo} escolhida={etapa.id} comProblema={new Set(falhas.map((f) => f.id))} aoEscolher={escolher} /></div>
          <div className="border-t border-linha px-5 py-3 text-sm" aria-live="polite">
            {falhas.length === 0 ? <p className="text-verde-escuro">O desenho está completo: todos os caminhos chegam a um fim.</p> : (
              <><p className="font-medium text-amber-900">Falta ajustar:</p>
                <ul className="list-disc pl-5">{falhas.slice(0, 6).map((f, i) => <li key={i}><button type="button" className="cursor-pointer py-1 text-left underline first-letter:uppercase" onClick={() => escolher(f.id)}>{f.texto}</button></li>)}</ul></>
            )}
          </div>
        </section>
        <section ref={painel} className="cartao scroll-mt-20 p-5 lg:sticky lg:top-4 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto" aria-label="Etapa escolhida">
          <PainelEtapa key={etapa.id} etapa={etapa} etapas={d.etapas} mudar={mudar} estruturar={estruturar} escolher={escolher} />
        </section>
      </div>

      <section className="cartao mt-5 space-y-4 p-5">
        <h2 className="font-semibold text-azul">Ficha do fluxo</h2>
        {CAMPOS_DA_FICHA.map((c) => <Campo key={c.nome} rotulo={c.rotulo} valor={d[c.nome]} mudar={(v) => setD({ ...d, [c.nome]: v })} max={MAX_FICHA[c.nome]} linhas={c.linhas} />)}
      </section>
      <section className="cartao mt-5 p-5">
        <h2 className="mb-3 font-semibold text-azul">Aprovação</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block text-sm font-medium">Situação
            <select className="campo font-normal" value={d.situacao} onChange={(e) => situar(e.target.value)}>{SITUACOES_FLUXO.map((s) => <option key={s}>{s}</option>)}</select>
          </label>
          <Campo rotulo="Aprovado por" valor={d.aprovadoPor} mudar={(aprovadoPor) => setD({ ...d, aprovadoPor })} max={120} desativado={d.situacao === "Rascunho"} />
          <Campo rotulo="Próxima revisão" tipo="date" valor={d.revisarEm ?? ""} mudar={(v) => setD({ ...d, revisarEm: v || null })} desativado={d.situacao === "Rascunho"} />
        </div>
        <p className="mt-3 text-sm text-suave">A equipe só vê os fluxos Vigentes. Escreva o nome e a função de quem aprovou.</p>
      </section>
    </Editor>
  );
}
