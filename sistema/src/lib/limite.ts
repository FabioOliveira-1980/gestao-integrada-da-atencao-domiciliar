import "server-only";
import { headers } from "next/headers";

// Freio por endereço de rede, além do bloqueio por conta: segura quem testa muitos e-mails diferentes.
const MAX = 30, JANELA_MS = 10 * 60 * 1000;
const falhas = new Map<string, { n: number; ate: number }>();

/** O último endereço é o anotado pelo servidor da frente; os anteriores podem ser inventados por quem acessa. */
export const origemDoPedido = async () => (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";

export function bloqueado(origem: string, agora = Date.now()) {
  const f = falhas.get(origem);
  return !!f && f.ate > agora && f.n >= MAX;
}

export function anotarFalha(origem: string, agora = Date.now()) {
  const f = falhas.get(origem);
  if (f && f.ate > agora) f.n++;
  else {
    if (falhas.size > 10_000) for (const [k, v] of falhas) if (v.ate <= agora) falhas.delete(k);
    falhas.set(origem, { n: 1, ate: agora + JANELA_MS });
  }
}
export const AVISO_LIMITE = "Muitas tentativas a partir desta rede. Aguarde dez minutos e tente de novo.";
