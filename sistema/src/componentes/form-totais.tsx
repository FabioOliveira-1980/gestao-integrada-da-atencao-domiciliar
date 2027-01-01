"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { acaoExcluirTotais, acaoSalvarTotais } from "@/app/acoes-indicadores";
import { enviarSemLimpar } from "@/componentes/enviar";
import { Excluir } from "@/componentes/excluir";
import { atipico, AVISO_TOTAL, formatarTotal, lerTotal } from "@/lib/indicadores";
import type { Estado } from "@/lib/validacao";

export type LinhaTotal = { id: string; nome: string; descricao: string | null; valor: string; anterior: number | null; historico: number[] };

export function FormTotais({ unidade, mes, versao, linhas, fonte, observacao, mesAnterior }: {
  unidade: string; mes: string; versao: number; linhas: LinhaTotal[]; fonte: string; observacao: string; mesAnterior: string;
}) {
  const [estado, acao, enviando] = useActionState(acaoSalvarTotais.bind(null, unidade, mes), {} as Estado);
  const [valores, setValores] = useState(linhas.map((l) => l.valor));
  const mudar = (i: number, v: string) => setValores((a) => a.map((x, k) => (k === i ? v : x)));
  const faltam = valores.filter((v) => !v.trim()).length;

  return (
    <form onSubmit={enviarSemLimpar(acao)} noValidate className="space-y-5">
      <input type="hidden" name="versao" value={versao} />
      <div className="cartao">
        <div className="hidden grid-cols-[1fr_8rem_10rem] gap-4 border-b border-linha px-5 py-3 text-sm font-medium text-suave sm:grid" aria-hidden>
          <span>Indicador</span><span className="text-right">{mesAnterior}</span><span>Total do mês</span>
        </div>
        <ul>
          {linhas.map((l, i) => {
            const n = lerTotal(valores[i]);
            const x = typeof n === "number" ? atipico(n, l.historico) : null;
            const erro = n === undefined ? AVISO_TOTAL : estado.campos?.[`t:${l.id}`]?.[0];
            return (
              <li key={l.id} className="grid items-start gap-x-4 gap-y-1 border-b border-linha px-5 py-3 last:border-0 sm:grid-cols-[1fr_8rem_10rem]">
                <div>
                  <label htmlFor={`t${i}`} className="font-medium">{l.nome}</label>
                  {l.descricao && <p className="text-sm text-suave">{l.descricao}</p>}
                </div>
                <p className="text-sm text-suave sm:pt-2.5 sm:text-right sm:text-base sm:tabular-nums"><span className="sm:hidden">{mesAnterior}: </span>{l.anterior === null ? "sem dado" : formatarTotal(l.anterior)}</p>
                <div>
                  <input id={`t${i}`} name={`t:${l.id}`} inputMode="decimal" autoComplete="off" maxLength={20} value={valores[i]} className="campo mt-0 text-right tabular-nums"
                    aria-invalid={!!erro} aria-describedby={erro || x ? `t${i}-info` : undefined}
                    onChange={(e) => mudar(i, e.target.value)}
                    onKeyDown={(e) => {
                      // Enter passa para o próximo total, como em uma planilha, em vez de enviar pela metade.
                      if (e.key !== "Enter") return;
                      e.preventDefault();
                      (document.getElementById(`t${i + 1}`) ?? document.getElementById("fonte"))?.focus();
                    }}
                    onPaste={(e) => {
                      const colados = e.clipboardData.getData("text/plain").replace(/\r/g, "").replace(/\n+$/, "").split("\n").map((t) => t.split("\t")[0].trim());
                      if (colados.length < 2) return;
                      e.preventDefault();
                      setValores((a) => a.map((v, k) => (k >= i && k < i + colados.length ? colados[k - i] : v)));
                    }} />
                  {(erro || x) && (
                    <p id={`t${i}-info`} className={`mt-1 text-sm ${erro ? "text-red-700" : "text-amber-900"}`}>
                      {erro ?? `Bem ${x!.variacao > 0 ? "acima" : "abaixo"} da média recente (${formatarTotal(Math.round(x!.media))}). Confira antes de salvar.`}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="text-suave" aria-live="polite">
        {faltam === 0 ? "Todos os totais preenchidos." : `${faltam === 1 ? "Falta 1 total" : `Faltam ${faltam} totais`}. Escreva 0 quando não houve nenhum caso; em branco significa que o número ainda não foi informado.`}
      </p>
      <div className="cartao space-y-4 p-5">
        <div>
          <label htmlFor="fonte" className="font-medium">De onde saíram os números</label>
          <input id="fonte" name="fonte" maxLength={160} defaultValue={fonte} className="campo" aria-invalid={!!estado.campos?.fonte} aria-describedby="fonte-info" />
          <p id="fonte-info" className={`mt-1 text-sm ${estado.campos?.fonte ? "text-red-700" : "text-suave"}`}>{estado.campos?.fonte?.[0] ?? "Exemplo: planilha de visitas da unidade, relatório do e-SUS."}</p>
        </div>
        <div>
          <label htmlFor="observacao" className="font-medium">Observação <span className="font-normal text-suave">(opcional)</span></label>
          <textarea id="observacao" name="observacao" rows={2} maxLength={1000} defaultValue={observacao} className="campo h-auto py-2" aria-invalid={!!estado.campos?.observacao} aria-describedby="obs-info" />
          <p id="obs-info" className={`mt-1 text-sm ${estado.campos?.observacao ? "text-red-700" : "text-suave"}`}>{estado.campos?.observacao?.[0] ?? "Explique mudanças fora do comum. Não escreva dados de pacientes."}</p>
        </div>
      </div>
      <div aria-live="polite">{estado.erro && <p className="rounded-lg bg-red-50 p-3 text-red-800">{estado.erro}</p>}</div>
      <div className="flex flex-wrap gap-3">
        <button className="botao" disabled={enviando}>{enviando ? "Salvando…" : "Salvar totais"}</button>
        <Link href={`/indicadores/lancar?ate=${mes}`} className="botao-claro">Cancelar</Link>
      </div>
    </form>
  );
}

export function ExcluirTotais({ unidade, mes }: { unidade: string; mes: string }) {
  return <Excluir acao={acaoExcluirTotais.bind(null, unidade, mes)} rotulo="Excluir os totais deste mês" pergunta="Excluir todos os totais desta unidade neste mês?" />;
}
