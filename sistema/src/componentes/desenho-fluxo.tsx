import { caminho, contorno, CORES, desenhar, emOrdem, forma, LINHA_COR, seta, textos } from "@/lib/desenho-fluxo";
import { TIPOS_DE_ETAPA, type Etapa } from "@/lib/fluxos";

/** Fluxograma. Com `aoEscolher`, cada caixa vira um botão. */
export function DesenhoFluxo({ etapas, titulo, escolhida, comProblema, aoEscolher }: {
  etapas: Etapa[]; titulo: string; escolhida?: string; comProblema?: Set<string>; aoEscolher?: (id: string) => void;
}) {
  const d = desenhar(etapas);
  return (
    <svg viewBox={`0 0 ${d.w} ${d.h}`} width={d.w} height={d.h} className="mx-auto block max-w-none" role={aoEscolher ? "group" : "img"} aria-label={`Fluxograma: ${titulo}`}>
      {emOrdem(d).map((l) => (
        <g key={`${l.de}/${l.saida}`} aria-hidden>
          {contorno(l) && <path d={contorno(l)!} fill="none" stroke="#FFFFFF" strokeWidth={7} />}
          <path d={caminho(l)} fill="none" stroke={LINHA_COR} strokeWidth={1.5} />
          <path d={seta(l)} fill={LINHA_COR} />
          {l.rotulo && <text x={l.rx} y={l.ry} fontSize={12} fill="#193B50" textAnchor={l.direita ? "start" : "end"}>{l.rotulo}</text>}
        </g>
      ))}
      {d.nos.map((n) => {
        const cor = CORES[n.tipo], ativa = n.id === escolhida;
        const caixa = (
          <>
            {ativa && <path d={forma({ ...n, x: n.x - 5, y: n.y - 5, w: n.w + 10, h: n.h + 10 })} fill="none" stroke="#C7A76C" strokeWidth={3} />}
            <path d={forma(n)} fill={cor.fundo} stroke={cor.borda} strokeWidth={1.5} />
            {textos(n).map((t, i) => <text key={i} x={n.x + n.w / 2} y={t.y} fontSize={t.rodape ? 11 : 13} fill={t.rodape ? cor.rodape : cor.texto} textAnchor="middle">{t.t}</text>)}
            {comProblema?.has(n.id) && <><circle cx={n.x + n.w - 4} cy={n.y + 2} r={9} fill="#B45309" /><text x={n.x + n.w - 4} y={n.y + 6} fontSize={13} fontWeight={700} fill="#FFFFFF" textAnchor="middle">!</text></>}
          </>
        );
        return aoEscolher ? (
          <g key={n.id} role="button" tabIndex={0} aria-pressed={ativa} className="cursor-pointer"
            aria-label={`${TIPOS_DE_ETAPA[n.tipo]}: ${n.linhas.join(" ")}${comProblema?.has(n.id) ? ". Precisa de ajuste" : ""}`}
            onClick={() => aoEscolher(n.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); aoEscolher(n.id); } }}>{caixa}</g>
        ) : <g key={n.id}>{caixa}</g>;
      })}
    </svg>
  );
}
