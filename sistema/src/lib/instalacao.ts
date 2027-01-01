import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/** Em produção, sem CODIGO_INSTALACAO definido ninguém cria o primeiro administrador nem restaura cópia. */
export function codigoValido(informado: string) {
  const esperado = process.env.CODIGO_INSTALACAO;
  if (!esperado) return process.env.NODE_ENV !== "production";
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(informado), h(esperado));
}
export const pedeCodigo = () => process.env.NODE_ENV === "production" || !!process.env.CODIGO_INSTALACAO;
