"use client";

import { useActionState, useState } from "react";
import type { Estado } from "@/lib/validacao";

/** Exclusão em dois passos. `discreto` mostra um link pequeno, para itens dentro de listas. */
export function Excluir({ acao, rotulo, pergunta, discreto }: {
  acao: () => Promise<Estado>; rotulo: string; pergunta: string; discreto?: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(acao, {} as Estado);
  const [confirmar, setConfirmar] = useState(false);
  return (
    <div className={discreto ? "" : "mt-8 max-w-2xl border-t border-linha pt-5"}>
      <div aria-live="polite">{estado.erro && <p className="mb-3 rounded-lg bg-red-50 p-3 text-red-800">{estado.erro}</p>}</div>
      {confirmar ? (
        <form action={enviar} className="flex flex-wrap items-center gap-3">
          <p>{pergunta}</p>
          <button className="botao bg-red-700 hover:bg-red-800" disabled={enviando}>{enviando ? "Excluindo…" : "Sim, excluir"}</button>
          <button type="button" className="botao-claro" onClick={() => setConfirmar(false)}>Não excluir</button>
        </form>
      ) : (
        <button type="button" className={discreto ? "min-h-9 cursor-pointer text-sm text-red-700 underline" : "botao-claro text-red-700"} onClick={() => setConfirmar(true)}>{rotulo}</button>
      )}
    </div>
  );
}
