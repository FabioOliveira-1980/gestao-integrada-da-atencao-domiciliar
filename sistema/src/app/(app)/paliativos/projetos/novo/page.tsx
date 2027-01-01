import type { Metadata } from "next";
import { NovoProjeto } from "@/componentes/telas-projeto";

export const metadata: Metadata = { title: "Novo projeto" };

export default function PaginaNovoProjeto() {
  return <NovoProjeto area="paliativos" />;
}
