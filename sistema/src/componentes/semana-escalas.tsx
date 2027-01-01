import Link from "next/link";
import type { Banco } from "@/db";
import { dataValida, formatarData, formatarDia, formatarHoras, hoje, horas, segundaDaSemana, somarDias } from "@/lib/datas";
import { escalaDaSemana, opcoesDeProfissionais } from "@/servicos/cadastros";

const UUID = /^[0-9a-f-]{36}$/i;

export async function SemanaEscalas({ db, semana, profissional, vazio }: {
  db: Banco; semana?: string; profissional?: string; vazio: string;
}) {
  const dia = hoje();
  const segunda = segundaDaSemana(dataValida(semana) ? semana : dia);
  const pessoa = profissional && UUID.test(profissional) ? profissional : undefined;
  const [turnos, pessoas] = await Promise.all([
    escalaDaSemana(db, segunda, pessoa), opcoesDeProfissionais(db, pessoa ? [pessoa] : []),
  ]);
  const link = (s: string) => `?${new URLSearchParams({ semana: s, ...(pessoa ? { profissional: pessoa } : {}) })}`;

  const totais = new Map<string, { nome: string; carga: number; horas: number }>();
  for (const t of turnos) {
    const x = totais.get(t.profissionalId) ?? { nome: t.nome, carga: t.cargaHoraria, horas: 0 };
    x.horas += horas(t);
    totais.set(t.profissionalId, x);
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={link(somarDias(segunda, -7))} className="botao-claro">Anterior</Link>
          <p className="px-2 font-medium">{formatarData(segunda)} a {formatarData(somarDias(segunda, 6))}</p>
          <Link href={link(somarDias(segunda, 7))} className="botao-claro">Próxima</Link>
          {segunda !== segundaDaSemana(dia) && <Link href={link(dia)} className="px-2 text-verde-escuro underline">Semana atual</Link>}
        </div>
        <form className="flex items-end gap-2">
          <input type="hidden" name="semana" value={segunda} />
          <label className="text-sm font-medium">Profissional
            <select name="profissional" defaultValue={pessoa ?? ""} className="campo font-normal">
              <option value="">Todos</option>
              {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </label>
          <button className="botao-claro">Filtrar</button>
        </form>
      </div>
      {turnos.length === 0 && <p className="cartao mb-4 p-8 text-center text-suave">{vazio}</p>}
      {turnos.length > 0 && (
        <div className="grid items-start gap-6 xl:grid-cols-[1fr_320px]">
          <div className="cartao divide-y divide-linha">
            {Array.from({ length: 7 }, (_, i) => somarDias(segunda, i)).map((d) => {
              const doDia = turnos.filter((t) => t.data === d);
              return (
                <section key={d} className="p-4 sm:grid sm:grid-cols-[170px_1fr] sm:gap-4">
                  <h2 className="font-medium text-azul">{formatarDia(d)}{d === dia && <span className="block text-sm text-verde-escuro">Hoje</span>}</h2>
                  {doDia.length === 0 ? <p className="text-suave">Sem turnos</p> : (
                    <ul className="space-y-3">
                      {doDia.map((t) => (
                        <li key={t.id}>
                          <Link href={`/equipe/escalas/${t.id}`} className="font-medium text-verde-escuro underline">
                            <span className="tabular-nums">{t.inicio.slice(0, 5)} às {t.fim.slice(0, 5)}{t.fim <= t.inicio && " do dia seguinte"}</span>, {t.nome}
                          </Link>
                          <p className="text-suave">{t.categoria}: {t.atividade}{t.local ? ` (${t.local})` : ""}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
          <section className="cartao p-4">
            <h2 className="font-semibold text-azul">Horas na semana</h2>
            <p className="text-sm text-suave">Escaladas e contratadas</p>
            <ul className="mt-3 space-y-3">
              {[...totais].sort((a, b) => a[1].nome.localeCompare(b[1].nome, "pt-BR")).map(([id, t]) => (
                <li key={id}>
                  <div className="flex justify-between gap-3">
                    <span>{t.nome}</span>
                    <span className="whitespace-nowrap tabular-nums">{formatarHoras(t.horas)} de {formatarHoras(t.carga)}</span>
                  </div>
                  {t.horas > t.carga && <p className="text-sm text-red-700">Passa {formatarHoras(t.horas - t.carga)} da carga contratada</p>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
