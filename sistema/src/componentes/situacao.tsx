const CORES: Record<string, string> = {
  Vigente: "bg-verde-claro text-verde-escuro", Rascunho: "bg-amber-50 text-amber-900",
  "Em andamento": "bg-verde-claro text-verde-escuro", "Concluído": "bg-azul text-white", Realizada: "bg-verde-claro text-verde-escuro", Programada: "bg-amber-50 text-amber-900", "Em elaboração": "bg-amber-50 text-amber-900",
};
export const Situacao = ({ nome }: { nome: string }) =>
  <span className={`inline-block whitespace-nowrap rounded-full px-3 py-0.5 text-sm font-medium ${CORES[nome] ?? "bg-slate-100 text-slate-700"}`}>{nome}</span>;
