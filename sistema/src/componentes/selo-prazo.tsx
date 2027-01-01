import { AlertTriangle, Clock } from "lucide-react";
import { situacaoDoPrazo } from "@/lib/judiciais";

export function SeloPrazo({ demanda, hoje }: { demanda: { prazo: string | null; situacao: string }; hoje: string }) {
  const p = situacaoDoPrazo(demanda, hoje);
  if (p.nivel === "normal") return <span className="whitespace-nowrap tabular-nums">{p.texto}</span>;
  const Icone = p.nivel === "vencida" ? AlertTriangle : Clock;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2 py-1 text-sm font-medium ${p.nivel === "vencida" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}>
      <Icone className="size-4" aria-hidden />{p.texto}
    </span>
  );
}
