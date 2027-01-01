import { Info } from "lucide-react";
import { Abas } from "@/componentes/abas";
import { exigirPermissao } from "@/lib/sessao";

export default async function LayoutPaliativos({ children }: { children: React.ReactNode }) {
  await exigirPermissao("paliativos");
  return (
    <>
      <p className="text-2xl font-semibold text-azul">Cuidados Paliativos</p>
      <Abas rotulo="Áreas de cuidados paliativos" abas={[
        { href: "/paliativos", nome: "Projetos" }, { href: "/paliativos/organizacao", nome: "Organização do cuidado" }, { href: "/paliativos/monitoramento", nome: "Monitoramento" },
      ]} />
      {children}
      <p className="mt-8 flex gap-2 text-sm text-suave"><Info className="mt-0.5 size-4 shrink-0" aria-hidden />Este módulo organiza o trabalho da equipe. Não substitui a avaliação clínica, a decisão compartilhada nem o julgamento profissional.</p>
    </>
  );
}
