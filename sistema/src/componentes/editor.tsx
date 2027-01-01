"use client";

import { useActionState, useEffect, useState } from "react";
import { Download } from "lucide-react";
import type { EstadoEditor } from "@/app/salvar-editor";
import { enviarSemLimpar } from "@/componentes/enviar";

export const BOTAO_ICONE = "grid size-9 cursor-pointer place-items-center rounded text-suave hover:bg-verde-claro hover:text-azul disabled:cursor-default disabled:opacity-30";
export const AVISO_PACIENTE = "Não escreva nome, endereço, número de processo nem outro dado que identifique pacientes.";

/** Campo de texto de um editor, com uma ou mais linhas. */
export function Campo({ rotulo, valor, mudar, max, linhas = 1, ajuda, desativado, tipo }: {
  rotulo: string; valor: string; mudar: (v: string) => void; max?: number; linhas?: number; ajuda?: string; desativado?: boolean; tipo?: "date";
}) {
  return (
    <label className="block text-sm font-medium">{rotulo}
      {ajuda && <span className="block font-normal text-suave">{ajuda}</span>}
      {linhas > 1
        ? <textarea className="campo h-auto py-2 font-normal" rows={linhas} value={valor} maxLength={max} disabled={desativado} onChange={(e) => mudar(e.target.value)} />
        : <input type={tipo ?? "text"} className="campo font-normal" value={valor} maxLength={max} disabled={desativado} onChange={(e) => mudar(e.target.value)} />}
    </label>
  );
}

/** Formulário que guarda tudo em um só valor, avisa sobre alterações pendentes e recusa salvar por cima de outra pessoa. */
export function Editor<T>({ dados, inicial, versao, acao, arquivos, children }: {
  dados: T; inicial: T; versao: number; acao: (e: EstadoEditor, d: FormData) => Promise<EstadoEditor>; arquivos: { nome: string; href: string }[]; children: React.ReactNode;
}) {
  const [aoAbrir] = useState(() => ({ dados: JSON.stringify(inicial), versao }));
  const [estado, enviar, enviando] = useActionState(acao, {} as EstadoEditor);
  const atual = JSON.stringify(dados);
  const pendente = atual !== (estado.salvo ?? aoAbrir.dados);

  useEffect(() => {
    if (!pendente) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [pendente]);

  return (
    <form onSubmit={enviarSemLimpar(enviar)}>
      <input type="hidden" name="dados" value={atual} />
      <input type="hidden" name="versao" value={estado.versao ?? aoAbrir.versao} />
      {children}
      <div className="sticky bottom-0 z-10 mt-6 border-t border-linha bg-fundo py-4">
        <div aria-live="polite">{estado.erro && <p className="mb-3 rounded-lg bg-red-50 p-3 text-red-800">{estado.erro}</p>}</div>
        <div className="flex flex-wrap items-center gap-3">
          <button className="botao" disabled={enviando || !pendente}>{enviando ? "Salvando…" : "Salvar"}</button>
          {arquivos.map((a) => pendente
            ? <button key={a.nome} type="button" disabled className="botao-claro opacity-50"><Download className="size-5" aria-hidden />{a.nome}</button>
            : <a key={a.nome} download className="botao-claro" href={a.href}><Download className="size-5" aria-hidden />{a.nome}</a>)}
          <p role="status" className="text-sm text-suave">{pendente ? "Alterações não salvas. Salve para poder baixar." : estado.ok ?? ""}</p>
        </div>
      </div>
    </form>
  );
}
