"use client";

import { useActionState } from "react";
import { acaoAnotar } from "@/app/acoes-judiciais";
import type { Estado } from "@/lib/validacao";

export function FormAndamento({ demandaId }: { demandaId: string }) {
  const [estado, acao, enviando] = useActionState(acaoAnotar.bind(null, demandaId), {} as Estado);
  return (
    <form action={acao} className="space-y-3">
      <label htmlFor="texto" className="font-medium">Nova anotação</label>
      <textarea key={estado.valores?.texto ?? ""} id="texto" name="texto" rows={3} maxLength={2000} defaultValue={estado.valores?.texto} className="campo h-auto py-2" aria-describedby="texto-info" />
      <p id="texto-info" className="text-sm text-suave">Não escreva número do processo nem dados do paciente.</p>
      <div aria-live="polite">
        {estado.erro && <p className="rounded-lg bg-red-50 p-3 text-red-800">{estado.erro}</p>}
        {estado.ok && <p className="text-verde-escuro">{estado.ok}</p>}
      </div>
      <button className="botao" disabled={enviando}>{enviando ? "Salvando…" : "Salvar anotação"}</button>
    </form>
  );
}
