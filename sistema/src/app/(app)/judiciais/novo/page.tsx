import type { Metadata } from "next";
import { FormCadastro } from "@/componentes/form-cadastro";
import { obterBanco } from "@/db";
import { JUDICIAIS as c } from "@/lib/cadastros";
import { hoje } from "@/lib/datas";
import { exigirPermissao } from "@/lib/sessao";
import { opcoesDeProfissionais } from "@/servicos/cadastros";

export const metadata: Metadata = { title: "Nova demanda" };

export default async function PaginaNovaDemanda() {
  await exigirPermissao("judiciais", "editar");
  const pessoas = await opcoesDeProfissionais(await obterBanco());
  return (
    <>
      <h1 className="text-2xl font-semibold text-azul">Nova demanda</h1>
      <p className="mb-4 mt-1 text-suave">O código interno é criado ao salvar.</p>
      <div className="cartao max-w-2xl p-5">
        <FormCadastro slug={c.slug} rota={c.rota} id={null} campos={c.campos} valores={{ recebidaEm: hoje(), situacao: "Nova demanda" }} pessoas={pessoas} />
      </div>
    </>
  );
}
