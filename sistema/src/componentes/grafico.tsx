"use client";

import { useState } from "react";
import { formatarTotal, maiuscula, mesCurto, nomeDoMes, type Ponto } from "@/lib/indicadores";

/** Escala que começa em zero, com três a cinco marcas em números redondos. */
function escala(maximo: number) {
  const bruto = Math.max(maximo, 1) / 4;
  const base = 10 ** Math.floor(Math.log10(bruto));
  const passo = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * base).find((p) => p >= bruto)!);
  const passoInteiro = Number.isInteger(passo) ? passo : Math.ceil(passo);
  const n = Math.max(1, Math.ceil(maximo / passoInteiro));
  return Array.from({ length: n + 1 }, (_, i) => i * passoInteiro);
}
const LISTRAS = "repeating-linear-gradient(45deg, var(--color-verde) 0 2px, var(--color-verde-claro) 2px 5px)";

/** Colunas para somas do mês; linha para posições no fim do mês. Mês sem total fica vazio, nunca zero. */
export function Grafico({ nome, pontos, linha, meta, alto }: { nome: string; pontos: Ponto[]; linha: boolean; meta: number | null; alto?: boolean }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const marcas = escala(Math.max(meta ?? 0, ...pontos.map((p) => p.valor ?? 0)));
  const topo = marcas[marcas.length - 1];
  const y = (v: number) => (v / topo) * 100;
  const x = (i: number) => ((i + 0.5) / pontos.length) * 100;
  // Nem todo mês cabe escrito; conta a partir do fim para o último sempre aparecer. O ano só entra quando muda.
  const cadaMes = pontos.length > 12 ? 4 : pontos.length > 6 ? 2 : 1;
  const rotulos = pontos.map((q, i) => ({ mes: q.mes, i })).filter((r) => (pontos.length - 1 - r.i) % cadaMes === 0);
  const comDado = pontos.filter((p) => p.valor !== null);
  // Um trecho de linha para cada sequência de meses informados: o buraco continua visível.
  const trechos: string[] = [];
  pontos.forEach((p, i) => {
    if (p.valor === null) return;
    const ponto = `${x(i)},${100 - y(p.valor)}`;
    if (i > 0 && pontos[i - 1].valor !== null) trechos[trechos.length - 1] += ` ${ponto}`;
    else trechos.push(ponto);
  });
  const p = ativo === null ? null : pontos[ativo];
  const resumo = comDado.length
    ? `${nome}, de ${nomeDoMes(pontos[0].mes)} a ${nomeDoMes(pontos[pontos.length - 1].mes)}. Último total: ${formatarTotal(comDado[comDado.length - 1].valor!)} em ${nomeDoMes(comDado[comDado.length - 1].mes)}. Use as setas para percorrer os meses.`
    : `${nome}, sem dados no período.`;

  return (
    <div>
      <div className="flex gap-2 text-xs text-suave">
        <div className={`relative w-10 shrink-0 ${alto ? "h-64" : "h-32"}`} aria-hidden>
          {marcas.map((m) => <span key={m} className="absolute right-0 translate-y-1/2 tabular-nums" style={{ bottom: `${y(m)}%` }}>{m >= 10_000 ? `${formatarTotal(m / 1000)} mil` : formatarTotal(m)}</span>)}
        </div>
        <div className="min-w-0 flex-1">
          <div role="group" tabIndex={0} aria-label={resumo} className={`relative ${alto ? "h-64" : "h-32"}`}
            onMouseLeave={() => setAtivo(null)} onBlur={() => setAtivo(null)}
            onKeyDown={(e) => {
              const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              if (!d) return;
              e.preventDefault();
              setAtivo((a) => a === null ? pontos.length - 1 : Math.min(pontos.length - 1, Math.max(0, a + d)));
            }}>
            {marcas.map((m) => <div key={m} className="absolute inset-x-0 border-t border-linha" style={{ bottom: `${y(m)}%` }} />)}
            {p && <div className="absolute inset-y-0 w-px bg-slate-400" style={{ left: `${x(ativo!)}%` }} />}
            {!linha && pontos.map((q, i) => q.valor !== null && (
              <div key={q.mes} className="absolute bottom-0 -translate-x-1/2 rounded-t" data-mes={q.mes}
                style={{ left: `${x(i)}%`, width: `min(24px, calc(${100 / pontos.length}% - 2px))`, height: `${y(q.valor)}%`, minHeight: q.valor ? 2 : 0, background: q.faltam ? LISTRAS : "var(--color-verde)" }} />
            ))}
            {meta !== null && <>
              <svg className="absolute inset-x-0 h-0.5 w-full" style={{ bottom: `${y(meta)}%` }} aria-hidden><line x1="0" x2="100%" y1="1" y2="1" stroke="var(--color-suave)" strokeWidth="1.5" strokeDasharray="6 4" /></svg>
            </>}
            {linha && <>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
                {trechos.map((t) => <polyline key={t} points={t} fill="none" stroke="var(--color-verde)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
              </svg>
              {pontos.map((q, i) => q.valor !== null && (
                <div key={q.mes} data-mes={q.mes} className="absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full border-2 ring-2 ring-white"
                  style={{ left: `${x(i)}%`, bottom: `${y(q.valor)}%`, borderColor: "var(--color-verde)", background: q.faltam ? "white" : "var(--color-verde)" }} />
              ))}
            </>}
            {/* A área de cada mês é mais larga que a marca, para ser fácil de acertar. */}
            <div className="absolute inset-0 flex">{pontos.map((q, i) => <div key={q.mes} className="flex-1" onMouseEnter={() => setAtivo(i)} onClick={() => setAtivo(i)} />)}</div>
            <div aria-live="polite">
              {p && (
                <div className="pointer-events-none absolute bottom-full z-10 mb-1 w-max max-w-52 rounded-lg border border-linha bg-white px-3 py-2 text-sm text-azul shadow-md"
                  style={ativo! < pontos.length / 2 ? { left: `${(ativo! / pontos.length) * 100}%` } : { right: `${((pontos.length - 1 - ativo!) / pontos.length) * 100}%` }}>
                  <p className="text-suave">{maiuscula(nomeDoMes(p.mes))}</p>
                  <p className="font-semibold">{p.valor === null ? "Sem total lançado" : formatarTotal(p.valor)}</p>
                  {p.valor !== null && p.faltam > 0 && <p>{p.faltam === 1 ? "Falta 1 unidade" : `Faltam ${p.faltam} unidades`}</p>}
                  {meta !== null && <p className="text-suave">Meta: {formatarTotal(meta)}</p>}
                </div>
              )}
            </div>
          </div>
          <div className="relative mt-1.5 h-8" aria-hidden>
            {rotulos.map((r, k) => (
              <span key={r.mes} className="absolute -translate-x-1/2 text-center leading-4" style={{ left: `${x(r.i)}%` }}>
                {mesCurto(r.mes)}{rotulos[k - 1]?.mes.slice(0, 4) !== r.mes.slice(0, 4) && <><br />{r.mes.slice(0, 4)}</>}
              </span>
            ))}
          </div>
        </div>
      </div>
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-suave empty:hidden">
        {pontos.some((q) => q.valor !== null && q.faltam) && (
          <li className="flex items-center gap-1.5">
            {linha ? <span className="size-2.5 rounded-full border-2 border-verde bg-white" /> : <span className="size-3 rounded-sm" style={{ background: LISTRAS }} />}
            Mês incompleto: faltam unidades
          </li>
        )}
        {meta !== null && <li className="flex items-center gap-1.5"><span className="w-5 border-t-2 border-dashed border-suave" />Meta: {formatarTotal(meta)}</li>}
      </ul>
    </div>
  );
}
