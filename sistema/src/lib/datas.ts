// Datas do calendário circulam como texto "AAAA-MM-DD", para não mudar de dia por causa de fuso horário.
const DIA = 86_400_000;

export function hoje(agora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

const emUtc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export function somarDias(iso: string, dias: number) {
  return new Date(emUtc(iso) + dias * DIA).toISOString().slice(0, 10);
}

export const diasEntre = (de: string, ate: string) => Math.round((emUtc(ate) - emUtc(de)) / DIA);

/** Segunda-feira da semana em que a data cai. */
export function segundaDaSemana(iso: string) {
  const dia = new Date(emUtc(iso)).getUTCDay();
  return somarDias(iso, -((dia + 6) % 7));
}

export function dataValida(v: string | undefined): v is string {
  if (!v || !/^20\d\d-\d\d-\d\d$/.test(v)) return false;
  const t = emUtc(v);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === v;
}

export const formatarData = (iso: string) => iso.split("-").reverse().join("/");

export function formatarDia(iso: string) {
  const s = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(emUtc(iso));
  return s[0].toUpperCase() + s.slice(1);
}

const minutos = (hora: string) => +hora.slice(0, 2) * 60 + +hora.slice(3, 5);

/** Início e fim em minutos absolutos. Fim menor ou igual ao início significa término no dia seguinte. */
export function intervalo(t: { data: string; inicio: string; fim: string }) {
  const base = emUtc(t.data) / 60_000;
  const inicio = base + minutos(t.inicio);
  const fim = base + minutos(t.fim);
  return { inicio, fim: fim > inicio ? fim : fim + 1440 };
}

export const horas = (t: { data: string; inicio: string; fim: string }) => {
  const i = intervalo(t);
  return (i.fim - i.inicio) / 60;
};

export function sobrepoe(a: Parameters<typeof intervalo>[0], b: Parameters<typeof intervalo>[0]) {
  const x = intervalo(a), y = intervalo(b);
  return x.inicio < y.fim && y.inicio < x.fim;
}

export const formatarHoras = (h: number) => `${h.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`;

const INSTANTE = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
export const formatarInstante = (d: Date) => INSTANTE.format(d);
