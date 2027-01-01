import { Abas } from "@/componentes/abas";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";

export default async function LayoutIndicadores({ children }: { children: React.ReactNode }) {
  const s = await exigirPermissao("indicadores");
  const abas = [{ href: "/indicadores", nome: "Gráficos" }, { href: "/indicadores/lancar", nome: "Lançar totais" }, { href: "/indicadores/configurar", nome: "Configurar" }];
  return (
    <>
      <p className="text-2xl font-semibold text-azul">Indicadores</p>
      {pode(s.perfil, "indicadores", "editar") ? <Abas rotulo="Áreas dos indicadores" abas={abas} /> : <div className="mb-5" />}
      {children}
    </>
  );
}
