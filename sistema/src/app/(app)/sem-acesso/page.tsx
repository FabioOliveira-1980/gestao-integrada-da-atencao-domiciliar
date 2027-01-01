import Link from "next/link";

export default function SemAcesso() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-azul">Seu perfil não tem acesso a esta área</h1>
      <p className="mt-2 text-suave">Se você precisa dela no trabalho, peça ao administrador para rever o seu perfil.</p>
      <Link href="/" className="botao mt-5">Voltar ao painel</Link>
    </>
  );
}
