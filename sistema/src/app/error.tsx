"use client";

export default function Erro() {
  return (
    <main className="mx-auto max-w-lg p-8">
      <h1 className="text-xl font-semibold text-azul">Não foi possível abrir esta tela</h1>
      <p className="mt-2 text-suave">Ocorreu uma falha no sistema. Tente novamente; se continuar, avise o administrador.</p>
      <button className="botao mt-5" onClick={() => window.location.reload()}>Tentar novamente</button>
    </main>
  );
}
