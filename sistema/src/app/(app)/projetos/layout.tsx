import { Abas } from "@/componentes/abas";
import { exigirPermissao } from "@/lib/sessao";

export default async function LayoutProjetos({ children }: { children: React.ReactNode }) {
  await exigirPermissao("projetos");
  return (
    <>
      <p className="text-2xl font-semibold text-azul">Projetos e Educação Permanente</p>
      <Abas rotulo="Áreas de projetos e educação" abas={[
        { href: "/projetos", nome: "Projetos" }, { href: "/projetos/planos", nome: "Planos de ação" }, { href: "/projetos/acompanhamento", nome: "Acompanhamento" },
        { href: "/projetos/calendario", nome: "Calendário" }, { href: "/projetos/educacao", nome: "Educação permanente" },
      ]} />
      {children}
    </>
  );
}
