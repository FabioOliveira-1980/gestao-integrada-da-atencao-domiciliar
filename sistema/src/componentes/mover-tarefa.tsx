"use client";

import { useState, useTransition } from "react";
import { acaoMoverTarefa } from "@/app/acoes-projetos";

const PASSOS: Record<string, [string, string][]> = {
  "A fazer": [["Iniciar", "Em andamento"], ["Concluir", "Concluída"]],
  "Em andamento": [["Voltar", "A fazer"], ["Concluir", "Concluída"]],
  "Concluída": [["Reabrir", "Em andamento"]],
};

export function MoverTarefa({ origem, id, indice, versao, situacao, nome }: { origem: "projeto" | "plano"; id: string; indice: number; versao: number; situacao: string; nome: string }) {
  const [erro, setErro] = useState("");
  const [movendo, iniciar] = useTransition();
  return (
    <div className="mt-2">
      <div className="flex flex-wrap gap-2">
        {PASSOS[situacao]?.map(([rotulo, para]) => (
          <button key={para} type="button" disabled={movendo} aria-label={`${rotulo}: ${nome}`}
            className="min-h-10 cursor-pointer rounded-lg border border-linha px-3 text-sm font-medium text-azul hover:bg-verde-claro disabled:opacity-60"
            onClick={() => iniciar(async () => setErro((await acaoMoverTarefa({ origem, id, indice, versao, situacao: para })).erro ?? ""))}>{rotulo}</button>
        ))}
      </div>
      {erro && <p role="alert" className="mt-2 text-sm text-red-700">{erro}</p>}
    </div>
  );
}
