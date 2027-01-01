import Link from "next/link";
import { ChevronRight, CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { CartaoIndicador } from "@/componentes/cartao-indicador";
import { obterBanco } from "@/db";
import { hoje } from "@/lib/datas";
import { mesesAte, montarSerie, ultimoMesFechado, type Alerta } from "@/lib/indicadores";
import { MODULOS } from "@/lib/modulos";
import { pode } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { resumoDaEquipe } from "@/servicos/cadastros";
import { lerBase, listarAlertas } from "@/servicos/indicadores";
import { resumoDemandas } from "@/servicos/judiciais";

const VISIVEIS = 5;

function ListaAlertas({ alertas }: { alertas: Alerta[] }) {
  return (
    <ul className="divide-y divide-linha">
      {alertas.map((a) => {
        const urgente = a.nivel === "urgente";
        const Icone = urgente ? CircleAlert : TriangleAlert;
        return (
          <li key={a.titulo}>
            <Link href={a.href} className="flex min-h-14 items-center gap-3 px-5 py-3 hover:bg-verde-claro">
              <Icone className={`size-5 shrink-0 ${urgente ? "text-red-700" : "text-amber-700"}`} aria-label={urgente ? "Urgente" : "Atenção"} />
              <span className="min-w-0 flex-1"><span className="block font-medium">{a.titulo}</span>{a.detalhe && <span className="block text-sm text-suave">{a.detalhe}</span>}</span>
              <ChevronRight className="size-5 shrink-0 text-suave" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default async function Painel() {
  const s = await exigirPermissao("painel");
  const db = await obterBanco();
  const dia = hoje();
  const meses = mesesAte(ultimoMesFechado(dia), 12);
  const veTotais = pode(s.perfil, "indicadores");
  const [r, j, base, alertas] = await Promise.all([
    resumoDaEquipe(db, dia), pode(s.perfil, "judiciais") ? resumoDemandas(db, dia) : null, veTotais ? lerBase(db, meses) : null, listarAlertas(db, s.perfil, dia),
  ]);
  const destaques = base?.totais.length ? base.indicadores.filter((i) => i.ativo && i.destaque).slice(0, 6) : [];
  const numeros: { valor: number; nome: string; href: string }[] = [
    ...(j ? [{ valor: j.abertas, nome: "Demandas judiciais abertas", href: "/judiciais?prazo=abertas" }] : []),
    { valor: r.ativos, nome: "Profissionais ativos", href: "/equipe/profissionais" },
    { valor: r.turnosHoje, nome: "Turnos hoje", href: "/equipe/escalas" },
    { valor: r.capacitacoesNoAno, nome: "Capacitações realizadas no ano", href: "/equipe/capacitacoes?filtro=Realizada" },
    ...(pode(s.perfil, "gestaoPessoas") ? [{ valor: r.ocorrenciasPendentes, nome: "Ocorrências não resolvidas", href: "/equipe/ocorrencias" }] : []),
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold text-azul">Olá, {s.nome.split(" ")[0]}</h1>
      <section className="cartao mt-5 overflow-hidden">
        <h2 className="border-b border-linha px-5 py-3 font-semibold text-azul">Precisa de atenção</h2>
        {alertas.length === 0
          ? <p className="flex items-center gap-3 px-5 py-4 text-suave"><CircleCheck className="size-5 text-verde" aria-hidden />Nenhum alerta com os dados registrados até agora.</p>
          : <ListaAlertas alertas={alertas.slice(0, VISIVEIS)} />}
        {alertas.length > VISIVEIS && (
          <details className="border-t border-linha">
            <summary className="flex min-h-11 cursor-pointer items-center px-5 font-medium text-verde-escuro underline">Ver mais {alertas.length - VISIVEIS}</summary>
            <ListaAlertas alertas={alertas.slice(VISIVEIS)} />
          </details>
        )}
      </section>
      <ul className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        {numeros.map((n) => (
          <li key={n.nome}>
            <Link href={n.href} className="cartao block h-full p-4 hover:border-verde">
              <p className="text-2xl font-semibold text-azul">{n.valor.toLocaleString("pt-BR")}</p>
              <p className="text-sm text-suave">{n.nome}</p>
            </Link>
          </li>
        ))}
      </ul>
      {base && (
        <section className="mt-8">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold text-azul">Totais mensais</h2>
            <Link href="/indicadores" className="text-verde-escuro underline">Ver todos os indicadores</Link>
          </div>
          {destaques.length ? (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{destaques.map((i) => <CartaoIndicador key={i.id} indicador={i} pontos={montarSerie(i.id, { ...base, meses })} comMeta />)}</ul>
          ) : <p className="cartao p-6 text-suave">{base.totais.length ? "Nenhum indicador escolhido para o Painel." : "Os gráficos aparecem aqui quando a equipe lançar os primeiros totais."}</p>}
        </section>
      )}
      <h2 className="mb-3 mt-8 text-lg font-semibold text-azul">Módulos</h2>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {MODULOS.filter((m) => pode(s.perfil, m.recurso)).map((m) => (
          <li key={m.slug}>
            <Link href={`/${m.slug}`} className="cartao block h-full p-5 hover:border-verde">
              <p className="font-semibold text-azul">{m.nome}</p>
              <p className="mt-1 text-suave">{m.descricao}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
