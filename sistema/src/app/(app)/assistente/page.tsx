import type { Metadata } from "next";
import { Assistente } from "@/componentes/assistente";
import { obterBanco } from "@/db";
import { LIMITE_DIARIO, TAREFAS_IA } from "@/lib/ia";
import { exigirPermissao } from "@/lib/sessao";
import { iaDisponivel } from "@/servicos/ia";

export const metadata: Metadata = { title: "Assistente de escrita" };
export const maxDuration = 300;

export default async function PaginaAssistente() {
  await exigirPermissao("documentos", "editar");
  const ligado = await iaDisponivel(await obterBanco());
  return (
    <>
      <h1 className="text-2xl font-semibold text-azul">Assistente de escrita</h1>
      {ligado ? (
        <>
          <p className="mb-5 mt-1 text-suave">Ajuda a escrever textos administrativos usando só o que você colar aqui. Não consulta os registros do sistema e não substitui a avaliação de um profissional. Até {LIMITE_DIARIO} usos por dia.</p>
          <Assistente tarefas={TAREFAS_IA.map(({ slug, nome, descricao, rotulo, exemplo }) => ({ slug, nome, descricao, rotulo, exemplo }))} />
        </>
      ) : <p className="cartao mt-5 p-8 text-center text-suave">O assistente está desligado. Só o administrador pode ligar, em Configurações, Cópias e IA.</p>}
    </>
  );
}
