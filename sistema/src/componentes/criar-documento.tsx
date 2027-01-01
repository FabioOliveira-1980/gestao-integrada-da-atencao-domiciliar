import { acaoCriarDocumento } from "@/app/acoes-documentos";
import { Criar } from "@/componentes/criar";
import type { Estado } from "@/lib/validacao";

export function CriarDocumento({ origem, referencia, ...resto }: {
  origem: "pronto" | "documento"; referencia: string; rotulo: string; descricao?: string; destaque?: boolean;
}) {
  return <Criar acao={acaoCriarDocumento.bind(null, origem, referencia) as () => Promise<Estado>} {...resto} />;
}
