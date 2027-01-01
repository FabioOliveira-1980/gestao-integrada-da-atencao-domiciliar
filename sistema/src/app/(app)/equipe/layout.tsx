import { Abas } from "@/componentes/abas";
import { EQUIPE } from "@/lib/cadastros";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";

export default async function LayoutEquipe({ children }: { children: React.ReactNode }) {
  const s = await exigirPermissao("equipe");
  return (
    <>
      <p className="text-2xl font-semibold text-azul">Equipe Multidisciplinar</p>
      <Abas rotulo="Áreas da equipe" abas={EQUIPE.filter((c) => pode(s.perfil, c.recurso)).map((c) => ({ href: `/equipe/${c.slug}`, nome: c.nome }))} />
      {children}
    </>
  );
}
