import { nomeDaEtapa, type Etapa, type TipoEtapa } from "./fluxos";

/**
 * Posiciona o fluxograma sozinho, de cima para baixo, para ninguém precisar arrastar caixas nem ligar setas.
 * O mesmo desenho serve à tela, ao PDF e à imagem.
 */
const LARGURA = 200, ESPACO = 40, MARGEM = 24;
const LINHA = 17, LINHA_RODAPE = 14;

const larguraDe = (t: string, corpo: number) =>
  [...t].reduce((s, c) => s + (/[iljtfrI.,:;'|!()\s]/.test(c) ? 0.33 : /[mwMW]/.test(c) ? 0.9 : /[A-ZÀ-Ý]/.test(c) ? 0.7 : 0.58), 0) * corpo;

export function quebrarLinhas(t: string, largura: number, corpo: number): string[] {
  const linhas: string[] = [];
  let atual = "";
  for (let p of t.trim().split(/\s+/)) {
    while (larguraDe(p, corpo) > largura) {
      let n = p.length;
      while (n > 1 && larguraDe(p.slice(0, n), corpo) > largura) n--;
      if (atual) linhas.push(atual);
      atual = "";
      linhas.push(p.slice(0, n));
      p = p.slice(n);
    }
    const junto = atual ? `${atual} ${p}` : p;
    if (larguraDe(junto, corpo) > largura) { linhas.push(atual); atual = p; } else atual = junto;
  }
  if (atual) linhas.push(atual);
  return linhas;
}

export type No = { id: string; tipo: TipoEtapa; x: number; y: number; w: number; h: number; linhas: string[]; rodape: string[] };
export type Ligacao = { de: string; saida: number; pontos: [number, number][]; rotulo: string; rx: number; ry: number; direita: boolean; volta: boolean };
export type Desenho = { w: number; h: number; nos: No[]; ligacoes: Ligacao[]; /** Alturas entre fileiras, onde a página pode ser cortada. */ cortes: number[] };

type Item = { chave: string; no?: No; w: number; x: number };
type Trecho = { de: Item; para: Item };

/** Posições mais próximas do desejado sem trocar a ordem nem sobrepor (regressão isotônica). */
function acomodar(fila: Item[], desejado: number[]) {
  const recuo: number[] = [];
  fila.forEach((it, i) => recuo.push(i ? recuo[i - 1] + (fila[i - 1].w + it.w) / 2 + ESPACO : 0));
  const blocos: { soma: number; peso: number; n: number }[] = [];
  fila.forEach((it, i) => {
    const peso = it.no ? 1 : 3;
    blocos.push({ soma: (desejado[i] - recuo[i]) * peso, peso, n: 1 });
    while (blocos.length > 1) {
      const b = blocos[blocos.length - 1], a = blocos[blocos.length - 2];
      if (a.soma / a.peso <= b.soma / b.peso) break;
      blocos.splice(-2, 2, { soma: a.soma + b.soma, peso: a.peso + b.peso, n: a.n + b.n });
    }
  });
  let i = 0;
  for (const b of blocos) for (let k = 0; k < b.n; k++, i++) fila[i].x = b.soma / b.peso + recuo[i];
}

/** Com três ou mais respostas a caixa alarga, para cada resposta caber ao lado da sua seta. */
function larguraDoNo(e: Etapa) {
  if (e.saidas.length < 3) return LARGURA;
  const maior = Math.max(...e.saidas.map((s) => larguraDe(s.rotulo.trim(), 12)));
  return Math.min(440, Math.max(LARGURA, ((maior + 16) * (e.saidas.length - 1)) / 0.6));
}

export function desenhar(etapas: Etapa[]): Desenho {
  const por = new Map(etapas.map((e) => [e.id, e]));
  const nos = new Map<string, No>(etapas.map((e) => {
    const w = larguraDoNo(e);
    const linhas = quebrarLinhas(nomeDaEtapa(e), w - (e.tipo === "decisao" ? 48 : 28), 13);
    const rodape = quebrarLinhas([e.responsavel.trim(), e.prazo.trim()].filter(Boolean).join(" | "), w - (e.tipo === "decisao" ? 52 : 28), 11);
    return [e.id, { id: e.id, tipo: e.tipo, x: 0, y: 0, w, h: 24 + linhas.length * LINHA + (rodape.length ? 4 + rodape.length * LINHA_RODAPE : 0), linhas, rodape }];
  }));

  // 1. Percorre o fluxo para achar os retornos (setas que voltam a um passo anterior) e a ordem.
  const estado = new Map<string, 1 | 2>();
  const retorno = new Set<string>();
  const ordem: string[] = [];
  const visitar = (id: string) => {
    estado.set(id, 1);
    por.get(id)!.saidas.forEach((s, k) => {
      if (!por.has(s.para)) return;
      if (estado.get(s.para) === 1) retorno.add(`${id}/${k}`);
      else if (!estado.has(s.para)) visitar(s.para);
    });
    estado.set(id, 2);
    ordem.unshift(id);
  };
  [...etapas].sort((a, b) => Number(b.tipo === "inicio") - Number(a.tipo === "inicio")).forEach((e) => { if (!estado.has(e.id)) visitar(e.id); });

  // 2. Fileira de cada etapa: a mais longa distância desde o início.
  const fileira = new Map(ordem.map((id) => [id, 0]));
  for (const id of ordem) por.get(id)!.saidas.forEach((s, k) => {
    if (por.has(s.para) && !retorno.has(`${id}/${k}`)) fileira.set(s.para, Math.max(fileira.get(s.para)!, fileira.get(id)! + 1));
  });
  const filas: Item[][] = Array.from({ length: Math.max(...fileira.values()) + 1 }, () => []);
  const itens = new Map<string, Item>();
  for (const id of ordem) {
    const it: Item = { chave: id, no: nos.get(id)!, w: nos.get(id)!.w, x: 0 };
    itens.set(id, it);
    filas[fileira.get(id)!].push(it);
  }

  // 3. Setas que pulam fileiras reservam um corredor em cada fileira que atravessam.
  const caminhos: { de: string; k: number; rotulo: string; itens: Item[]; volta?: string }[] = [];
  for (const e of etapas) e.saidas.forEach((s, k) => {
    if (!por.has(s.para)) return;
    const base = { de: e.id, k, rotulo: s.rotulo.trim() };
    if (retorno.has(`${e.id}/${k}`)) { caminhos.push({ ...base, itens: [itens.get(e.id)!], volta: s.para }); return; }
    const c: Item[] = [itens.get(e.id)!];
    for (let f = fileira.get(e.id)! + 1; f < fileira.get(s.para)!; f++) {
      const d: Item = { chave: `${e.id}/${k}/${f}`, w: 12, x: 0 };
      filas[f].push(d);
      c.push(d);
    }
    caminhos.push({ ...base, itens: [...c, itens.get(s.para)!] });
  });
  const trechos: Trecho[] = caminhos.flatMap((c) => c.itens.slice(1).map((para, i) => ({ de: c.itens[i], para })));
  const acima = new Map<Item, Item[]>(), abaixo = new Map<Item, Item[]>();
  for (const t of trechos) {
    acima.set(t.para, [...(acima.get(t.para) ?? []), t.de]);
    abaixo.set(t.de, [...(abaixo.get(t.de) ?? []), t.para]);
  }

  // 4. Ordem dentro da fileira: aproxima cada item dos vizinhos e guarda a versão com menos cruzamentos.
  const posicao = () => new Map(filas.flatMap((f) => f.map((it, i) => [it, i] as const)));
  const cruzamentos = () => {
    const p = posicao();
    const fila = new Map(filas.flatMap((f, i) => f.map((it) => [it, i] as const)));
    let n = 0;
    for (let i = 0; i < trechos.length; i++) for (let j = i + 1; j < trechos.length; j++) {
      const a = trechos[i], b = trechos[j];
      if (fila.get(a.de) === fila.get(b.de) && (p.get(a.de)! - p.get(b.de)!) * (p.get(a.para)! - p.get(b.para)!) < 0) n++;
    }
    return n;
  };
  let melhor = filas.map((f) => [...f]), menos = cruzamentos();
  for (let v = 0; v < 12 && menos > 0; v++) {
    const vizinhos = v % 2 ? abaixo : acima;
    for (const f of v % 2 ? [...filas].reverse() : filas) {
      const p = posicao();
      const media = new Map(f.map((it, i) => { const n = vizinhos.get(it) ?? []; return [it, n.length ? n.reduce((s, x) => s + p.get(x)!, 0) / n.length : i]; }));
      f.sort((a, b) => media.get(a)! - media.get(b)!);
    }
    const n = cruzamentos();
    if (n < menos) { menos = n; melhor = filas.map((f) => [...f]); }
  }
  melhor.forEach((f, i) => { filas[i] = f; });

  // 5. Posição horizontal.
  for (const f of filas) acomodar(f, f.map(() => 0));
  for (let v = 0; v < 24; v++) {
    const vizinhos = v % 2 ? abaixo : acima;
    for (const f of v % 2 ? [...filas].reverse() : filas) {
      acomodar(f, f.map((it) => { const n = vizinhos.get(it) ?? []; return n.length ? n.reduce((s, x) => s + x.x, 0) / n.length : it.x; }));
    }
  }

  // 6. De onde cada seta sai: da esquerda para a direita, na ordem dos destinos.
  const alcance = (c: (typeof caminhos)[number]) => fileira.get(c.de)! - fileira.get(c.volta!)!;
  const saida = new Map<(typeof caminhos)[number], { dx: number; i: number; n: number }>();
  for (const e of etapas) {
    const dele = caminhos.filter((c) => c.de === e.id).sort((a, b) =>
      Number(!!a.volta) - Number(!!b.volta) || (a.volta ? alcance(b) - alcance(a) : a.itens[1].x - b.itens[1].x) || a.k - b.k);
    dele.forEach((c, i) => {
      const dx = dele.length === 1 ? 0 : nos.get(e.id)!.w * 0.6 * (i / (dele.length - 1) - 0.5);
      // No centro passa a seta que desce; o retorno sai ao lado, para as duas não se confundirem.
      saida.set(c, { dx: c.volta && i > 0 && Math.abs(dx) < 20 ? 24 : dx, i, n: dele.length });
    });
  }

  // 7. Trechos horizontais: um por destino em cada vão, em níveis diferentes quando se sobrepõem.
  const direitaMax = Math.max(...filas.flat().map((i) => i.x + i.w / 2));
  const voltas = caminhos.filter((c) => c.volta).sort((a, b) => alcance(a) - alcance(b) || saida.get(b)!.dx - saida.get(a)!.dx);
  const xVolta = new Map(voltas.map((c, i) => [c, direitaMax + 28 + i * 16]));
  const vaos: Map<string, [number, number]>[] = Array.from({ length: filas.length + 1 }, () => new Map()); // vão f fica acima da fileira f
  const ocupar = (f: number, chave: string, a: number, b: number) => {
    const v = vaos[f].get(chave);
    vaos[f].set(chave, [Math.min(a, b, v?.[0] ?? a), Math.max(a, b, v?.[1] ?? a)]);
  };
  for (const c of caminhos) {
    const f0 = fileira.get(c.de)!;
    const px = c.itens[0].x + saida.get(c)!.dx;
    if (c.volta) {
      ocupar(f0 + 1, `volta ${c.de}/${c.k}`, px, xVolta.get(c)!);
      ocupar(fileira.get(c.volta)!, c.volta, itens.get(c.volta)!.x, xVolta.get(c)!);
    } else c.itens.slice(1).forEach((it, i) => ocupar(f0 + 1 + i, it.chave, i ? c.itens[i].x : px, it.x));
  }
  const nivel: Map<string, number>[] = vaos.map((v) => {
    const r = new Map<string, number>();
    const fim: [number, number][][] = [];
    for (const [chave, [a, b]] of [...v].sort(([p, x], [q, y]) => // os retornos ficam por cima, para não se misturarem com as setas que descem
      Number(q.startsWith("volta ")) - Number(p.startsWith("volta ")) || (p.startsWith("volta ") ? y[0] - x[0] : x[0] - y[0]))) {
      if (b - a < 1) { r.set(chave, 0); continue; }
      let n = fim.findIndex((l) => l.every(([c, d]) => b + 10 < c || d + 10 < a));
      if (n < 0) { n = fim.length; fim.push([]); }
      fim[n].push([a, b]);
      r.set(chave, n);
    }
    return r;
  });

  // 8. Posição vertical: o vão cresce conforme as respostas escritas e os níveis usados.
  const escalonar = (id: string) => nos.get(id)!.w >= 440; // respostas longas demais para uma linha só
  const topo: number[] = [], altura = filas.map((f) => Math.max(0, ...f.map((i) => i.no?.h ?? 0)));
  const inicioDoVao: number[] = [], zona: number[] = [];
  let y = MARGEM;
  for (let f = 0; f <= filas.length; f++) {
    const respostas = f ? Math.max(0, ...filas[f - 1].map((i) => i.no ? caminhos.filter((c) => c.de === i.chave && c.rotulo).length && (escalonar(i.chave) ? por.get(i.chave)!.saidas.length : 1) : 0)) : 0;
    zona[f] = respostas ? 24 + Math.max(0, respostas - 2) * 16 : 12;
    inicioDoVao[f] = y;
    const niveis = vaos[f].size ? Math.max(...nivel[f].values()) + 1 : 0;
    if (f === 0 || f === filas.length) y += niveis ? zona[f] + niveis * 12 + 14 : 0;
    else y += zona[f] + niveis * 12 + 18;
    if (f < filas.length) { topo[f] = y; y += altura[f]; }
  }
  const yNivel = (f: number, chave: string) => inicioDoVao[f] + zona[f] + nivel[f].get(chave)! * 12;

  for (const [id, n] of nos) { n.x = itens.get(id)!.x - n.w / 2; n.y = topo[fileira.get(id)!]; }
  const ligacoes: Ligacao[] = caminhos.map((c) => {
    const origem = nos.get(c.de)!, f0 = fileira.get(c.de)!, s = saida.get(c)!;
    const px = c.itens[0].x + s.dx;
    const p: [number, number][] = [[px, origem.y + origem.h]];
    if (c.volta) {
      const f = fileira.get(c.volta)!, xv = xVolta.get(c)!, xa = itens.get(c.volta)!.x;
      const a = yNivel(f0 + 1, `volta ${c.de}/${c.k}`), b = yNivel(f, c.volta);
      p.push([px, a], [xv, a], [xv, b], [xa, b], [xa, topo[f]]);
    } else c.itens.slice(1).forEach((it, i) => {
      const yy = yNivel(f0 + 1 + i, it.chave), xa = p[p.length - 1][0];
      p.push([xa, yy], [it.x, yy], [it.x, topo[f0 + 1 + i]]);
      if (!it.no) p.push([it.x, topo[f0 + 1 + i] + altura[f0 + 1 + i]]);
    });
    const direita = s.n === 1 || s.i > 0;
    return { de: c.de, saida: c.k, rotulo: c.rotulo, direita, volta: !!c.volta, rx: px + (direita ? 6 : -6), ry: inicioDoVao[f0 + 1] + 15 + (escalonar(c.de) ? Math.max(0, s.i - 1) * 16 : 0), pontos: limpar(p) };
  });

  // 9. Encosta tudo na margem.
  const xs = [...[...nos.values()].flatMap((n) => [n.x, n.x + n.w]), ...ligacoes.flatMap((l) => [...l.pontos.map((p) => p[0]), l.rx + (l.direita ? 1 : -1) * larguraDe(l.rotulo, 12)])];
  const dx = MARGEM - Math.min(...xs);
  for (const n of nos.values()) n.x += dx;
  for (const l of ligacoes) { l.rx += dx; l.pontos = l.pontos.map(([a, b]) => [a + dx, b]); }
  return { w: Math.max(...xs) + dx + MARGEM, h: y + MARGEM, nos: [...nos.values()], ligacoes, cortes: topo.slice(1).map((t, i) => (inicioDoVao[i + 1] + t) / 2) };
}

/** Tira pontos repetidos e os que ficam no meio de uma reta. */
function limpar(p: [number, number][]) {
  const r: [number, number][] = [];
  for (const q of p) {
    const a = r[r.length - 1], b = r[r.length - 2];
    if (a && Math.abs(a[0] - q[0]) < 0.5 && Math.abs(a[1] - q[1]) < 0.5) continue;
    if (a && b && ((Math.abs(a[0] - q[0]) < 0.5 && Math.abs(b[0] - q[0]) < 0.5) || (Math.abs(a[1] - q[1]) < 0.5 && Math.abs(b[1] - q[1]) < 0.5))) r.pop();
    r.push(q);
  }
  return r;
}

export function forma(n: No): string {
  const { x, y, w, h } = n;
  if (n.tipo === "decisao") return `M${x + 16},${y} H${x + w - 16} L${x + w},${y + h / 2} L${x + w - 16},${y + h} H${x + 16} L${x},${y + h / 2} Z`;
  const r = n.tipo === "etapa" ? 8 : Math.min(22, h / 2);
  return `M${x + r},${y} H${x + w - r} A${r},${r} 0 0 1 ${x + w},${y + r} V${y + h - r} A${r},${r} 0 0 1 ${x + w - r},${y + h} H${x + r} A${r},${r} 0 0 1 ${x},${y + h - r} V${y + r} A${r},${r} 0 0 1 ${x + r},${y} Z`;
}
export const CORES: Record<TipoEtapa, { fundo: string; borda: string; texto: string; rodape: string }> = {
  inicio: { fundo: "#193B50", borda: "#193B50", texto: "#FFFFFF", rodape: "#DCEBE8" },
  fim: { fundo: "#193B50", borda: "#193B50", texto: "#FFFFFF", rodape: "#DCEBE8" },
  etapa: { fundo: "#FFFFFF", borda: "#287D83", texto: "#1C2B34", rodape: "#566670" },
  decisao: { fundo: "#DCEBE8", borda: "#287D83", texto: "#1C2B34", rodape: "#3D4F5A" },
};
export const LINHA_COR = "#566670";
export const caminho = (l: Ligacao) => `M${l.pontos.map((p) => p.join(",")).join(" L")}`;
/** Trecho da seta de retorno que ganha um contorno branco, para o cruzamento não parecer uma junção. */
export const contorno = (l: Ligacao) => l.volta ? `M${l.pontos.slice(1, -2).map((p) => p.join(",")).join(" L")}` : null;
/** As que voltam são desenhadas por último, por cima das outras. */
export const emOrdem = (d: Desenho) => [...d.ligacoes].sort((a, b) => Number(a.volta) - Number(b.volta));
export const seta = (l: Ligacao) => { const [x, y] = l.pontos[l.pontos.length - 1]; return `M${x},${y} L${x - 5},${y - 8} L${x + 5},${y - 8} Z`; };
/** Linha de base de cada texto dentro da caixa. */
export const textos = (n: No) => [
  ...n.linhas.map((t, i) => ({ t, y: n.y + 12 + 13 + i * LINHA, rodape: false })),
  ...n.rodape.map((t, i) => ({ t, y: n.y + 12 + n.linhas.length * LINHA + 4 + 10 + i * LINHA_RODAPE, rodape: true })),
];

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Versão em texto, para PDF e imagem. `janela` recorta uma faixa da altura. */
export function paraSvg(d: Desenho, fonte: string, janela: [number, number] = [0, d.h]): string {
  const [y0, y1] = janela;
  const dentro = (a: number, b: number) => b >= y0 && a <= y1;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${y0} ${d.w} ${y1 - y0}" width="${d.w}" height="${y1 - y0}" font-family="${fonte}">${
    emOrdem(d).map((l) => `${contorno(l) ? `<path d="${contorno(l)}" fill="none" stroke="#FFFFFF" stroke-width="7"/>` : ""}<path d="${caminho(l)}" fill="none" stroke="${LINHA_COR}" stroke-width="1.5"/><path d="${seta(l)}" fill="${LINHA_COR}"/>${
      l.rotulo && dentro(l.ry - 12, l.ry) ? `<text x="${l.rx}" y="${l.ry}" font-size="12" fill="#193B50" text-anchor="${l.direita ? "start" : "end"}">${esc(l.rotulo)}</text>` : ""}`).join("")
  }${d.nos.filter((n) => dentro(n.y, n.y + n.h)).map((n) => `<path d="${forma(n)}" fill="${CORES[n.tipo].fundo}" stroke="${CORES[n.tipo].borda}" stroke-width="1.5"/>${
    textos(n).map((t) => `<text x="${n.x + n.w / 2}" y="${t.y}" font-size="${t.rodape ? 11 : 13}" fill="${t.rodape ? CORES[n.tipo].rodape : CORES[n.tipo].texto}" text-anchor="middle">${esc(t.t)}</text>`).join("")}`).join("")}</svg>`;
}
