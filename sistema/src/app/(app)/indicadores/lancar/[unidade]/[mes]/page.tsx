import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ExcluirTotais, FormTotais } from "@/componentes/form-totais";
import { obterBanco } from "@/db";
import { formatarInstante, hoje } from "@/lib/datas";
import { maiuscula, mesCurto, mesesAte, mesValido, nomeDoMes, somarMeses, ultimoMesFechado } from "@/lib/indicadores";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { lerTotais, listarIndicadores, listarUnidades, obterEnvio } from "@/servicos/indicadores";

export const metadata: Metadata = { title: "Lançar totais" };

export default async function PaginaLancarMes({ params }: { params: Promise<{ unidade: string; mes: string }> }) {
  const s = await exigirPermissao("indicadores", "editar");
  const { unidade: id, mes } = await params;
  if (!z.uuid().safeParse(id).success || !mesValido(mes) || mes > ultimoMesFechado(hoje())) notFound();
  const db = await obterBanco();
  const anteriores = mesesAte(somarMeses(mes, -1), 3);
  const [unidades, indicadores, envio, historico] = await Promise.all([listarUnidades(db), listarIndicadores(db), obterEnvio(db, id, mes), lerTotais(db, anteriores[0], anteriores[2])]);
  const unidade = unidades.find((u) => u.id === id);
  if (!unidade) notFound();
  const dela = historico.filter((t) => t.unidadeId === id);
  // Indicador desativado só aparece se este mês já tinha um total dele.
  const linhas = indicadores.filter((i) => i.ativo || envio?.valores[i.id] !== undefined).map((i) => {
    const valor = envio?.valores[i.id];
    const passado = dela.filter((t) => t.indicadorId === i.id);
    return {
      id: i.id, nome: i.nome, descricao: i.descricao, valor: valor === undefined ? "" : String(valor).replace(".", ","),
      anterior: passado.find((t) => t.mes === anteriores[2])?.valor ?? null, historico: passado.map((t) => t.valor),
    };
  });

  return (
    <div className="max-w-3xl">
      <Link href={`/indicadores/lancar?ate=${mes}`} className="text-verde-escuro underline">Voltar para os meses</Link>
      <h1 className="mt-3 text-xl font-semibold text-azul">{unidade.nome}, {nomeDoMes(mes)}</h1>
      <p className="mb-5 mt-1 text-suave">{envio ? `Última alteração em ${formatarInstante(envio.atualizadoEm)}, por ${envio.autorNome}.` : "Você pode colar uma coluna copiada do Excel no primeiro campo."}</p>
      {linhas.length === 0 ? <p className="cartao p-8 text-center text-suave">Nenhum indicador ativo.</p> : (
        <FormTotais key={envio?.versao ?? 0} unidade={id} mes={mes} versao={envio?.versao ?? 0} linhas={linhas}
          fonte={envio?.fonte ?? dela.find((t) => t.mes === anteriores[2])?.fonte ?? ""} observacao={envio?.observacao ?? ""} mesAnterior={maiuscula(mesCurto(anteriores[2]))} />
      )}
      {envio && pode(s.perfil, "indicadores", "excluir") && <ExcluirTotais unidade={id} mes={mes} />}
    </div>
  );
}
