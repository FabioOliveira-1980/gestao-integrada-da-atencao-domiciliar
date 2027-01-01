import { comoNumero } from "./documentos";

export const TIPOS_DE_TOTAL = ["Soma do mês", "Posição no fim do mês"];
export const AREAS = ["Geral", "Cuidados paliativos"];
export const SENTIDOS = ["Só acompanhar", "Quanto maior, melhor", "Quanto menor, melhor"];
/** Até este dia do mês seguinte, a falta dos totais é lembrete; depois, é atraso. */
export const DIA_LIMITE = 10;
export const VARIACAO_ATIPICA = 0.3;
export const PERIODOS = [6, 12, 24];

export type Unidade = { id: string; nome: string; inicio: string; ativo: boolean };
export type Indicador = {
  id: string; nome: string; area: string; descricao: string | null; tipo: string; sentido: string; meta: number | null; ordem: number; destaque: boolean; ativo: boolean;
};
export type Total = { unidadeId: string; indicadorId: string; mes: string; valor: number };

// Meses circulam como "AAAA-MM".
export const mesValido = (m: string | undefined): m is string => !!m && /^20\d\d-(0[1-9]|1[0-2])$/.test(m);

export function somarMeses(mes: string, n: number) {
  const t = +mes.slice(0, 4) * 12 + +mes.slice(5) - 1 + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}
export const ultimoMesFechado = (hoje: string) => somarMeses(hoje.slice(0, 7), -1);
/** `n` meses seguidos, terminando em `ate`. */
export const mesesAte = (ate: string, n: number) => Array.from({ length: n }, (_, i) => somarMeses(ate, i - n + 1));

const NOMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const nomeDoMes = (mes: string) => `${NOMES[+mes.slice(5) - 1]} de ${mes.slice(0, 4)}`;
export const mesCurto = (mes: string) => NOMES[+mes.slice(5) - 1].slice(0, 3);
export const mesNumerico = (mes: string) => `${mes.slice(5)}/${mes.slice(0, 4)}`;
export const maiuscula = (t: string) => t[0].toUpperCase() + t.slice(1);
export const formatarTotal = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export const AVISO_TOTAL = "Escreva só o número, como 120, 1.234 ou 12,5.";
/** Vazio é "não informado" (null). Texto que não é um total válido devolve undefined. */
export function lerTotal(texto: string): number | null | undefined {
  const t = texto.trim();
  if (!t) return null;
  const n = comoNumero(t);
  return n === null || n < 0 || n > 99_999_999 || /,\d{3,}$/.test(t) ? undefined : n;
}

export const cobrada = (u: Unidade, mes: string) => u.ativo && u.inicio.slice(0, 7) <= mes;

export type Ponto = { mes: string; valor: number | null; informaram: string[]; faltam: number };

/** Soma das unidades em cada mês. Mês sem nenhum total fica nulo, e mês incompleto diz quantas unidades faltam. */
export function montarSerie(indicadorId: string, d: { unidades: Unidade[]; totais: Total[]; meses: string[]; unidadeId?: string }): Ponto[] {
  const dele = d.totais.filter((t) => t.indicadorId === indicadorId && (!d.unidadeId || t.unidadeId === d.unidadeId));
  return d.meses.map((mes) => {
    const linhas = dele.filter((t) => t.mes === mes);
    const informaram = linhas.map((t) => t.unidadeId).sort();
    return {
      mes, informaram,
      valor: linhas.length ? Math.round(linhas.reduce((s, t) => s + t.valor, 0) * 100) / 100 : null,
      faltam: d.unidades.filter((u) => (!d.unidadeId || u.id === d.unidadeId) && cobrada(u, mes) && !informaram.includes(u.id)).length,
    };
  });
}

/** Só compara meses completos e com as mesmas unidades; fora disso a diferença não diz nada. */
export function variacao(atual: Ponto | undefined, anterior: Ponto | undefined): number | null {
  if (!atual || !anterior || atual.valor === null || !anterior.valor || atual.faltam || anterior.faltam) return null;
  if (atual.informaram.join() !== anterior.informaram.join()) return null;
  return (atual.valor - anterior.valor) / anterior.valor;
}

export function textoVariacao(v: number, mesAnterior: string) {
  const p = Math.round(Math.abs(v) * 100);
  return p === 0 ? `Estável em relação a ${NOMES[+mesAnterior.slice(5) - 1]}` : `${p}% ${v > 0 ? "a mais" : "a menos"} que em ${NOMES[+mesAnterior.slice(5) - 1]}`;
}

/** Nulo quando não há meta ou o mês ainda está incompleto. */
export function cumpriuMeta(i: Pick<Indicador, "meta" | "sentido">, p: Ponto | undefined): boolean | null {
  if (i.meta === null || i.sentido === SENTIDOS[0] || !p || p.valor === null || p.faltam) return null;
  return i.sentido === SENTIDOS[1] ? p.valor >= i.meta : p.valor <= i.meta;
}

/** Compara com a média dos meses anteriores. Médias abaixo de 10 oscilam demais para servir de alerta. */
export function atipico(valor: number, anteriores: number[]): { media: number; variacao: number } | null {
  if (anteriores.length < 2) return null;
  const media = anteriores.reduce((a, b) => a + b, 0) / anteriores.length;
  if (media < 10) return null;
  const v = (valor - media) / media;
  return Math.abs(v) >= VARIACAO_ATIPICA ? { media, variacao: v } : null;
}

export type Alerta = { nivel: "urgente" | "atencao"; titulo: string; detalhe?: string; href: string };

const listar = (nomes: string[]) => nomes.length > 5 ? `${nomes.slice(0, 5).join(", ")} e mais ${nomes.length - 5}` : nomes.join(", ");
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function alertasDeTotais(
  d: { unidades: Unidade[]; indicadores: Indicador[]; totais: Total[]; hoje: string }, podeLancar: boolean,
): Alerta[] {
  const a: Alerta[] = [];
  const mes = ultimoMesFechado(d.hoje);
  const ativos = d.indicadores.filter((i) => i.ativo);
  if (!ativos.length) return a;
  const tem = new Set(d.totais.map((t) => `${t.unidadeId} ${t.mes} ${t.indicadorId}`));
  const temEnvio = new Set(d.totais.map((t) => `${t.unidadeId} ${t.mes}`));

  if (podeLancar) {
    const faltando = d.unidades.filter((u) => cobrada(u, mes) && ativos.some((i) => !tem.has(`${u.id} ${mes} ${i.id}`)));
    if (faltando.length) {
      a.push({
        nivel: +d.hoje.slice(8) > DIA_LIMITE ? "urgente" : "atencao",
        titulo: `Totais de ${nomeDoMes(mes)}: ${plural(faltando.length, "unidade pendente", "unidades pendentes")}`,
        detalhe: `${listar(faltando.map((u) => u.nome))}. O prazo é o dia ${DIA_LIMITE}.`, href: "/indicadores/lancar",
      });
    }
    const atrasadas = d.unidades.map((u) => ({
      nome: u.nome, n: mesesAte(somarMeses(mes, -1), 11).filter((m) => cobrada(u, m) && !temEnvio.has(`${u.id} ${m}`)).length,
    })).filter((x) => x.n);
    if (atrasadas.length) {
      a.push({
        nivel: "urgente", titulo: "Meses anteriores sem nenhum total",
        detalhe: `${listar(atrasadas.map((x) => `${x.nome} (${plural(x.n, "mês", "meses")})`))}.`, href: "/indicadores/lancar",
      });
    }
  }

  for (const i of ativos) {
    const [p] = montarSerie(i.id, { ...d, meses: [mes] });
    if (cumpriuMeta(i, p) === false) {
      a.push({
        nivel: "atencao", titulo: `${i.nome}: fora da meta em ${nomeDoMes(mes)}`,
        detalhe: `Total de ${formatarTotal(p.valor!)}, para uma meta de ${i.sentido === SENTIDOS[1] ? "pelo menos" : "no máximo"} ${formatarTotal(i.meta!)}.`, href: `/indicadores/${i.id}`,
      });
    }
    // Por unidade, porque é nela que um erro de digitação aparece.
    for (const u of d.unidades) {
      const dela = d.totais.filter((t) => t.indicadorId === i.id && t.unidadeId === u.id);
      const atual = dela.find((t) => t.mes === mes);
      const anteriores = mesesAte(somarMeses(mes, -1), 3).flatMap((m) => dela.find((t) => t.mes === m)?.valor ?? []);
      const x = atual && atipico(atual.valor, anteriores);
      if (x) {
        a.push({
          nivel: "atencao", titulo: `${i.nome} em ${u.nome}: ${Math.round(Math.abs(x.variacao) * 100)}% ${x.variacao > 0 ? "acima" : "abaixo"} do habitual`,
          detalhe: `Foram ${formatarTotal(atual.valor)} em ${nomeDoMes(mes)}; a média dos meses anteriores é ${formatarTotal(Math.round(x.media))}. Confira se houve mudança real ou erro de digitação.`,
          href: `/indicadores/${i.id}?unidade=${u.id}`,
        });
      }
    }
  }
  return a;
}

/** Lista inicial oferecida na configuração. Metas ficam em branco: quem define é a gestão. */
type Sugestao = { nome: string; descricao: string; tipo: string; area: string };
const sugerir = (area: string, lista: [nome: string, descricao: string, tipo: 0 | 1][]): Sugestao[] =>
  lista.map(([nome, descricao, t]) => ({ nome, descricao, tipo: TIPOS_DE_TOTAL[t], area }));

export const SUGESTOES_PALIATIVOS = sugerir(AREAS[1], [
  ["Pacientes em cuidados paliativos", "Pacientes em cuidados paliativos no último dia do mês.", 1],
  ["Planos de cuidados paliativos elaborados", "Planos novos concluídos no mês. Revisões não contam.", 0],
  ["Reuniões familiares realizadas", "Reuniões da equipe com familiares de pacientes em cuidados paliativos no mês.", 0],
  ["Capacitações em cuidados paliativos", "Capacitações sobre o tema realizadas no mês, para equipe ou cuidadores.", 0],
  ["Pacientes com sintomas reavaliados", "Pacientes em cuidados paliativos com pelo menos uma reavaliação de sintomas registrada no mês.", 0],
  ["Planejamentos antecipados registrados", "Planejamentos antecipados de cuidados registrados no prontuário no mês.", 0],
  ["Óbitos no local de preferência", "Óbitos do mês em que o local foi o escolhido e registrado antes pelo paciente ou família.", 0],
]);

export const SUGESTOES: Sugestao[] = [...sugerir(AREAS[0], [
  ["Pacientes em acompanhamento", "Total de pacientes ativos no último dia do mês.", 1],
  ["Encaminhamentos recebidos", "Pedidos de avaliação que chegaram no mês.", 0],
  ["Admissões", "Pacientes que entraram na atenção domiciliar no mês.", 0],
  ["Altas", "Saídas por alta no mês. Não inclui óbitos nem internações.", 0],
  ["Óbitos", "Óbitos de pacientes em acompanhamento no mês.", 0],
  ["Internações hospitalares", "Pacientes em acompanhamento que foram internados no mês.", 0],
  ["Visitas realizadas", "Visitas domiciliares feitas no mês, somando todas as categorias.", 0],
  ["Visitas não realizadas", "Visitas programadas que não aconteceram, por qualquer motivo.", 0],
]), SUGESTOES_PALIATIVOS[0]];
