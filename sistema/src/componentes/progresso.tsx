import { concluidas } from "@/lib/projetos";

const NOMES = { etapa: ["etapa concluída", "etapas concluídas", "Nenhuma etapa cadastrada"], acao: ["ação concluída", "ações concluídas", "Nenhuma ação cadastrada"] };

export function Progresso({ etapas, tipo = "etapa" }: { etapas: { situacao: string }[]; tipo?: keyof typeof NOMES }) {
  const n = concluidas(etapas), [um, varios, vazio] = NOMES[tipo];
  if (!etapas.length) return <span className="text-sm text-suave">{vazio}</span>;
  return (
    <span className="block">
      <span className="block h-2 overflow-hidden rounded-full bg-linha" aria-hidden><span className="block h-full bg-verde" style={{ width: `${(n / etapas.length) * 100}%` }} /></span>
      <span className="mt-1 block text-sm text-suave">{n} de {etapas.length} {etapas.length === 1 ? um : varios}</span>
    </span>
  );
}
