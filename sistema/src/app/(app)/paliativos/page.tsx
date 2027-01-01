import type { Metadata } from "next";
import { ListaDeProjetos } from "@/componentes/telas-projeto";

export const metadata: Metadata = { title: "Cuidados Paliativos" };

export default function PaginaProjetos({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <ListaDeProjetos area="paliativos" searchParams={searchParams} />;
}
