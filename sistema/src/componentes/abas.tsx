"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Abas({ abas, rotulo }: { abas: { href: string; nome: string }[]; rotulo: string }) {
  const caminho = usePathname();
  // Vale a aba de endereço mais específico, porque uma pode ser início da outra.
  const ativa = abas.filter((a) => caminho === a.href || caminho.startsWith(`${a.href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <nav aria-label={rotulo} className="mb-6 mt-4 border-b border-linha">
      <ul className="flex flex-wrap gap-x-1">
        {abas.map((a) => {
          const atual = a === ativa;
          return (
            <li key={a.href}>
              <Link href={a.href} aria-current={atual ? "page" : undefined}
                className={`flex min-h-11 items-center whitespace-nowrap border-b-2 px-3 ${atual ? "border-verde font-medium text-azul" : "border-transparent text-suave hover:text-azul"}`}>
                {a.nome}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
