"use client";

import { useActionState, useState } from "react";
import { Copy, FilePlus2, TriangleAlert } from "lucide-react";
import { acaoEscreverComIa, acaoGuardarRascunho } from "@/app/acoes-sistema";
import { enviarSemLimpar } from "@/componentes/enviar";
import { MAX_TEXTO_IA, type TarefaIa } from "@/lib/ia";
import type { Estado } from "@/lib/validacao";

export function Assistente({ tarefas }: { tarefas: Pick<TarefaIa, "slug" | "nome" | "descricao" | "rotulo" | "exemplo">[] }) {
  const [estado, enviar, enviando] = useActionState(acaoEscreverComIa, {});
  const [slug, setSlug] = useState(tarefas[0].slug);
  const [texto, setTexto] = useState("");
  const [confirmo, setConfirmo] = useState(false);
  const t = tarefas.find((x) => x.slug === slug)!;
  return (
    <>
      <form onSubmit={enviarSemLimpar(enviar)} className="cartao space-y-5 p-5">
        <fieldset>
          <legend className="font-medium">O que você quer fazer?</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {tarefas.map((x) => (
              <label key={x.slug} className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${x.slug === slug ? "border-verde bg-verde-claro" : "border-linha hover:border-verde"}`}>
                <input type="radio" name="tarefa" value={x.slug} checked={x.slug === slug} onChange={() => setSlug(x.slug)} className="mt-1 size-4 shrink-0 accent-verde" />
                <span><span className="block font-medium">{x.nome}</span><span className="block text-sm text-suave">{x.descricao}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block font-medium">{t.rotulo}
          <textarea name="texto" value={texto} onChange={(e) => { setTexto(e.target.value); setConfirmo(false); }} rows={9} maxLength={MAX_TEXTO_IA} className="campo h-auto py-2 font-normal" aria-describedby="ajuda-texto" />
        </label>
        <p id="ajuda-texto" className="!mt-1 flex justify-between gap-4 text-sm text-suave"><span>{t.exemplo}</span><span className="whitespace-nowrap tabular-nums">{texto.length.toLocaleString("pt-BR")} de {MAX_TEXTO_IA.toLocaleString("pt-BR")}</span></p>
        <label className="flex items-start gap-3">
          <input type="checkbox" name="confirmo" checked={confirmo} onChange={(e) => setConfirmo(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-verde" />
          Conferi: o texto não tem nome, endereço, diagnóstico individual nem outro dado de paciente, e posso enviá-lo a um serviço externo.
        </label>
        <div aria-live="polite">{estado.erro && !enviando && <p className="rounded-lg bg-red-50 p-3 text-red-800">{estado.erro}</p>}</div>
        <button className="botao" disabled={enviando}>{enviando ? "Escrevendo, pode levar um minuto…" : "Gerar rascunho"}</button>
      </form>
      {estado.resposta && !enviando && <Resposta tarefa={estado.tarefa!} {...estado.resposta} />}
    </>
  );
}

function Resposta({ tarefa, rascunho, numeros }: { tarefa: string } & NonNullable<Awaited<ReturnType<typeof acaoEscreverComIa>>["resposta"]>) {
  const [guardar, acao, guardando] = useActionState(acaoGuardarRascunho.bind(null, tarefa, rascunho), {} as Estado);
  const [copiado, setCopiado] = useState("");
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText([rascunho.titulo, ...rascunho.secoes.map((s) => `${s.titulo}\n${s.texto}`)].join("\n\n"));
      setCopiado("Texto copiado.");
    } catch { setCopiado("Não foi possível copiar. Selecione o texto e use Ctrl+C."); }
  };
  return (
    <section className="cartao mt-6 p-5" aria-label="Rascunho gerado">
      <p className="flex gap-3 rounded-lg bg-amber-50 p-3 text-amber-950"><TriangleAlert className="size-5 shrink-0" aria-hidden />Rascunho feito por IA. Pode conter erros: leia tudo e corrija antes de usar.</p>
      {numeros.length > 0 && <p className="mt-3 rounded-lg bg-red-50 p-3 text-red-800">Confira estes números, que não estavam no seu texto: <strong>{numeros.join("; ")}</strong></p>}
      {rascunho.faltando.length > 0 && (
        <div className="mt-4"><h2 className="font-semibold text-azul">Falta informar ou conferir</h2><ul className="mt-1 list-disc space-y-1 pl-5">{rascunho.faltando.map((f, i) => <li key={i}>{f}</li>)}</ul></div>
      )}
      <h2 className="mt-5 text-xl font-semibold text-azul">{rascunho.titulo}</h2>
      {rascunho.secoes.map((s, i) => (
        <div key={i} className="mt-4"><h3 className="font-semibold text-azul">{s.titulo}</h3><p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{s.texto || <span className="text-suave">Sem informação.</span>}</p></div>
      ))}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <form action={acao}><button className="botao" disabled={guardando}><FilePlus2 className="size-5" aria-hidden />{guardando ? "Salvando…" : "Salvar em Documentos"}</button></form>
        <button type="button" className="botao-claro" onClick={copiar}><Copy className="size-5" aria-hidden />Copiar</button>
        <span role="status" className="text-sm text-suave">{copiado}</span>
      </div>
      {guardar.erro && <p role="alert" className="mt-3 text-red-700">{guardar.erro}</p>}
    </section>
  );
}
