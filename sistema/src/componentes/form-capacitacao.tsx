"use client";

import { useActionState } from "react";
import { acaoSalvarAvaliacao, acaoSalvarPresenca } from "@/app/acoes-projetos";
import { enviarSemLimpar } from "@/componentes/enviar";
import { Participantes, type Pessoa } from "@/componentes/form-cadastro";
import { NOTAS, type DadosAvaliacao } from "@/lib/educacao";
import type { Estado } from "@/lib/validacao";

function Aviso({ estado }: { estado: Estado }) {
  return (
    <div aria-live="polite">
      {estado.erro && <p className="rounded-lg bg-red-50 p-3 text-red-800">{estado.erro}</p>}
      {estado.ok && <p className="rounded-lg bg-verde-claro p-3 text-azul">{estado.ok}</p>}
    </div>
  );
}

function Quantidade({ nome, rotulo, valor, erro }: { nome: string; rotulo: string; valor: number | string; erro?: string }) {
  return (
    <div>
      <label htmlFor={nome} className="text-sm font-medium">{rotulo}</label>
      <input id={nome} name={nome} inputMode="numeric" maxLength={4} autoComplete="off" defaultValue={valor} className="campo" aria-invalid={!!erro} aria-describedby={erro ? `${nome}-info` : undefined} />
      {erro && <p id={`${nome}-info`} className="mt-1 text-sm text-red-700">{erro}</p>}
    </div>
  );
}

export function FormPresenca({ id, pessoas, inscritos, presentes, externos }: { id: string; pessoas: Pessoa[]; inscritos: string[]; presentes: string[]; externos: number }) {
  const [estado, acao, enviando] = useActionState(acaoSalvarPresenca.bind(null, id), {} as Estado);
  return (
    <form onSubmit={enviarSemLimpar(acao)} noValidate className="space-y-4">
      <fieldset>
        <legend className="font-medium">Quem compareceu</legend>
        <Participantes nome="presentes" pessoas={pessoas} marcados={presentes} destaque={{ ids: inscritos, selo: "inscrito", botao: "Marcar todos os inscritos" }} />
        <p className="mt-1 text-sm text-suave">Os inscritos aparecem primeiro. Marque também quem veio sem inscrição.</p>
      </fieldset>
      <Quantidade nome="externos" rotulo="Pessoas de fora do cadastro (só a quantidade)" valor={externos || ""} erro={estado.campos?.externos?.[0]} />
      <Aviso estado={estado} />
      <button className="botao" disabled={enviando}>{enviando ? "Salvando…" : "Salvar presença"}</button>
    </form>
  );
}

const TEXTOS = [["funcionou", "O que funcionou bem"], ["melhorar", "O que pode melhorar"], ["aplicacao", "Aplicação no trabalho"]] as const;

export function FormAvaliacao({ id, atual }: { id: string; atual: DadosAvaliacao | null }) {
  const [estado, acao, enviando] = useActionState(acaoSalvarAvaliacao.bind(null, id), {} as Estado);
  return (
    <form onSubmit={enviarSemLimpar(acao)} noValidate className="space-y-4">
      <fieldset>
        <legend className="font-medium">Quantas pessoas marcaram cada opção</legend>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">{NOTAS.map((n) => <Quantidade key={n.nome} nome={n.nome} rotulo={n.rotulo} valor={atual?.[n.nome] ?? ""} erro={estado.campos?.[n.nome]?.[0]} />)}</div>
      </fieldset>
      {TEXTOS.map(([nome, rotulo]) => {
        const erro = estado.campos?.[nome]?.[0];
        return (
          <div key={nome}>
            <label htmlFor={nome} className="text-sm font-medium">{rotulo} <span className="font-normal text-suave">(opcional)</span></label>
            <textarea id={nome} name={nome} rows={2} maxLength={3000} defaultValue={atual?.[nome] ?? ""} className="campo h-auto py-2" aria-invalid={!!erro} aria-describedby={erro ? `${nome}-info` : undefined} />
            {erro && <p id={`${nome}-info`} className="mt-1 text-sm text-red-700">{erro}</p>}
          </div>
        );
      })}
      <p className="text-sm text-suave">Resuma os comentários sem dizer quem escreveu e sem dados de pacientes.</p>
      <Aviso estado={estado} />
      <button className="botao" disabled={enviando}>{enviando ? "Salvando…" : "Salvar avaliação"}</button>
    </form>
  );
}
