"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { acaoExcluirCadastro, acaoSalvarCadastro } from "@/app/acoes-cadastros";
import { Excluir } from "@/componentes/excluir";
import { enviarSemLimpar } from "@/componentes/enviar";
import type { Campo } from "@/lib/cadastros";
import type { Estado } from "@/lib/validacao";

export type Pessoa = { id: string; nome: string; categoria: string; ativo: boolean };

/** Lista com busca para marcar pessoas. `destaque` identifica um grupo e oferece um botão para marcar todo ele. */
export function Participantes({ nome, pessoas, marcados, destaque }: {
  nome: string; pessoas: Pessoa[]; marcados: string[]; destaque?: { ids: string[]; selo: string; botao: string };
}) {
  const [escolhidos, setEscolhidos] = useState(new Set(marcados));
  const [busca, setBusca] = useState("");
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  if (!pessoas.length) return <p className="mt-1 text-suave">Cadastre profissionais para escolher os participantes.</p>;
  return (
    <div className="mt-1 rounded-lg border border-slate-400 bg-white">
      {/* Os escolhidos vão em campos ocultos, para a busca não desmarcar quem está fora da lista visível. */}
      {[...escolhidos].map((id) => <input key={id} type="hidden" name={nome} value={id} />)}
      <div className="flex flex-wrap items-center gap-3 border-b border-linha p-2">
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Procurar participante" placeholder="Procurar"
          className="h-10 min-w-0 flex-1 rounded border border-linha px-3" />
        <span className="text-sm text-suave" aria-live="polite">{escolhidos.size} de {pessoas.length}</span>
        {destaque && destaque.ids.length > 0 && <button type="button" className="min-h-9 cursor-pointer text-sm text-verde-escuro underline" onClick={() => setEscolhidos(new Set([...escolhidos, ...destaque.ids]))}>{destaque.botao}</button>}
      </div>
      <ul className="max-h-64 overflow-y-auto p-2">
        {pessoas.filter((p) => `${p.nome} ${p.categoria}`.toLocaleLowerCase("pt-BR").includes(termo)).map((p) => (
          <li key={p.id}>
            <label className="flex min-h-10 items-center gap-3 rounded px-2 hover:bg-verde-claro">
              <input type="checkbox" className="size-5 shrink-0 accent-verde" checked={escolhidos.has(p.id)}
                onChange={(e) => {
                  const n = new Set(escolhidos);
                  if (e.target.checked) n.add(p.id); else n.delete(p.id);
                  setEscolhidos(n);
                }} />
              <span>{p.nome} <span className="text-sm text-suave">{p.categoria}{p.ativo ? "" : ", inativo"}{destaque?.ids.includes(p.id) && `, ${destaque.selo}`}</span></span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Entrada({ campo: c, valor, erro, pessoas }: { campo: Campo; valor: string; erro?: string; pessoas: Pessoa[] }) {
  const info = erro ?? c.ajuda;
  const comum = {
    id: c.nome, name: c.nome, className: "campo", "aria-invalid": !!erro, required: c.obrigatorio,
    "aria-describedby": info ? `${c.nome}-info` : undefined,
  };
  const rotulo = <>{c.rotulo}{!c.obrigatorio && c.tipo !== "participantes" && <span className="font-normal text-suave"> (opcional)</span>}</>;
  const mensagem = info && <p id={`${c.nome}-info`} className={`mt-1 text-sm ${erro ? "text-red-700" : "text-suave"}`}>{info}</p>;

  if (c.tipo === "marcado") {
    return (
      <label className="flex min-h-11 items-center gap-3">
        <input key={valor} type="checkbox" name={c.nome} defaultChecked={valor !== "off"} className="size-5 accent-verde" />{c.rotulo}
      </label>
    );
  }
  if (c.tipo === "participantes") {
    return (
      <fieldset>
        <legend className="font-medium">{rotulo}</legend>
        <Participantes nome={c.nome} pessoas={pessoas} marcados={valor ? valor.split(",") : []} />
        {mensagem}
      </fieldset>
    );
  }
  let entrada;
  if (c.tipo === "area") entrada = <textarea key={valor} {...comum} rows={5} defaultValue={valor} className="campo h-auto py-2" />;
  else if (c.tipo === "selecao" || c.tipo === "profissional") {
    const opcoes = c.tipo === "selecao"
      ? c.opcoes.map((o) => ({ v: o, t: o }))
      : pessoas.map((p) => ({ v: p.id, t: `${p.nome} (${p.categoria}${p.ativo ? "" : ", inativo"})` }));
    entrada = (
      <select key={valor} {...comum} defaultValue={valor}>
        <option value="" disabled={c.obrigatorio}>{c.obrigatorio ? "Escolha…" : "Nenhum"}</option>
        {opcoes.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
      </select>
    );
  } else {
    const tipo = { texto: "text", email: "email", numero: "number", data: "date", hora: "time" }[c.tipo];
    const limites = c.tipo === "numero" ? { min: c.min, max: c.max, step: c.passo ?? 1 } : c.tipo === "data" ? { min: "2000-01-01", max: "2099-12-31" } : {};
    entrada = <input {...comum} {...limites} type={tipo} defaultValue={valor} autoComplete="off" />;
  }
  return (
    <div>
      <label htmlFor={c.nome} className="font-medium">{rotulo}{c.tipo === "numero" && c.unidade === "h" ? " em horas" : ""}</label>
      {entrada}
      {mensagem}
    </div>
  );
}

export function FormCadastro({ slug, rota, id, campos, valores, pessoas }: {
  slug: string; rota: string; id: string | null; campos: Campo[]; valores: Record<string, string>; pessoas: Pessoa[];
}) {
  const [estado, acao, enviando] = useActionState(acaoSalvarCadastro.bind(null, slug, id), {} as Estado);
  const atual = { ...valores, ...estado.valores };
  return (
    <form onSubmit={enviarSemLimpar(acao)} className="space-y-5" noValidate>
      <div aria-live="polite">{estado.erro && <p className="rounded-lg bg-red-50 p-3 text-red-800">{estado.erro}</p>}</div>
      {campos.map((c) => <Entrada key={c.nome} campo={c} valor={atual[c.nome] ?? ""} erro={estado.campos?.[c.nome]?.[0]} pessoas={pessoas} />)}
      {slug === "escalas" && !id && (
        <Entrada
          campo={{ nome: "semanas", rotulo: "Repetir por quantas semanas", tipo: "numero", min: 1, max: 12, obrigatorio: true, ajuda: "Use 1 para criar só este turno. Com 4, o turno se repete no mesmo dia por quatro semanas." }}
          valor={atual.semanas ?? "1"} erro={estado.campos?.semanas?.[0]} pessoas={[]} />
      )}
      <div className="flex flex-wrap gap-3">
        <button className="botao" disabled={enviando}>{enviando ? "Salvando…" : "Salvar"}</button>
        <Link href={rota} className="botao-claro">Cancelar</Link>
      </div>
    </form>
  );
}

export function BotaoExcluir({ slug, id }: { slug: string; id: string }) {
  return <Excluir acao={acaoExcluirCadastro.bind(null, slug, id)} rotulo="Excluir registro" pergunta="Excluir este registro? Não é possível desfazer." />;
}
