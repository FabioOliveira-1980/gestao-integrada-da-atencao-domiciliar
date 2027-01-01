import Link from "next/link";

export default function NaoEncontrada() {
  return (
    <main className="mx-auto max-w-lg p-8">
      <h1 className="text-xl font-semibold text-azul">Página não encontrada</h1>
      <p className="mt-2 text-suave">O endereço pode ter mudado ou sido digitado com erro.</p>
      <Link href="/" className="botao mt-5">Voltar ao painel</Link>
    </main>
  );
}
