"use client";

import { useActionState } from "react";
import type { Estado } from "@/lib/validacao";

/** Botão que cria um registro e leva até ele. A ação já vem com os dados definidos pelo servidor. */
export function Criar({ acao, rotulo, descricao, destaque }: { acao: () => Promise<Estado>; rotulo: string; descricao?: string; destaque?: boolean }) {
  const [estado, enviar, enviando] = useActionState(acao, {} as Estado);
  return (
    <form action={enviar}>
      <button className={destaque ? "botao" : "botao-claro"} disabled={enviando} aria-label={descricao}>{enviando ? "Criando…" : rotulo}</button>
      {estado.erro && <p role="alert" className="mt-2 text-sm text-red-700">{estado.erro}</p>}
    </form>
  );
}
