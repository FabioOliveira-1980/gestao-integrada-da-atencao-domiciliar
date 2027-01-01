import type { Cadastro, Campo } from "./cadastros";
import { formatarData } from "./datas";

/** Valor pronto para leitura na tela. */
export function exibir(c: Campo | undefined, r: Record<string, unknown>): string {
  if (!c) return "";
  if (c.tipo === "profissional") return String(r.profissional ?? "");
  const v = r[c.nome];
  if (c.tipo === "marcado") return v ? "Ativo" : "Inativo";
  if (v === null || v === undefined) return "";
  if (c.tipo === "data") return formatarData(String(v));
  if (c.tipo === "hora") return String(v).slice(0, 5);
  if (c.tipo === "numero") return `${Number(v).toLocaleString("pt-BR")}${c.unidade ? ` ${c.unidade}` : ""}`;
  return String(v);
}

/** Valor como texto, no formato que os campos do formulário esperam. */
export function paraFormulario(c: Cadastro, r: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(c.campos.map((f) => {
    const v = r[f.nome];
    if (f.tipo === "marcado") return [f.nome, v ? "on" : "off"];
    if (f.tipo === "participantes") return [f.nome, ((v as string[]) ?? []).join()];
    if (f.tipo === "hora") return [f.nome, String(v ?? "").slice(0, 5)];
    return [f.nome, String(v ?? "")];
  }));
}
