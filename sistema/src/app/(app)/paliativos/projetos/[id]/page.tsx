import type { Metadata } from "next";
import { FichaDoProjeto } from "@/componentes/telas-projeto";

export const metadata: Metadata = { title: "Projeto" };

export default function PaginaProjeto({ params }: { params: Promise<{ id: string }> }) {
  return <FichaDoProjeto area="paliativos" params={params} />;
}
