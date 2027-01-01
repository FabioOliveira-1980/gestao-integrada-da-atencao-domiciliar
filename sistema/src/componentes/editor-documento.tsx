"use client";

import { useActionState, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Download, Plus, X } from "lucide-react";
import { acaoSalvarDocumento, type EstadoDocumento } from "@/app/acoes-documentos";
import { enviarSemLimpar } from "@/componentes/enviar";
import { CATEGORIAS_DOC, FORMATOS, type Conteudo, type DadosDocumento } from "@/lib/documentos";

const NOME_FORMATO = { pdf: "PDF", docx: "Word", xlsx: "Excel" };
type Texto = Extract<Conteudo, { tipo: "texto" }>;
type Planilha = Extract<Conteudo, { tipo: "planilha" }>;

const trocar = <T,>(lista: T[], i: number, novo: T) => lista.map((x, j) => (j === i ? novo : x));
const BOTAO_ICONE = "grid size-9 cursor-pointer place-items-center rounded text-suave hover:bg-verde-claro hover:text-azul disabled:cursor-default disabled:opacity-30";

function EditorTexto({ c, mudar }: { c: Texto; mudar: (c: Texto) => void }) {
  const set = (secoes: Texto["secoes"]) => mudar({ ...c, secoes });
  const mover = (i: number, para: number) => {
    const n = [...c.secoes];
    [n[i], n[para]] = [n[para], n[i]];
    set(n);
  };
  return (
    <div className="space-y-5">
      {c.secoes.map((s, i) => (
        <section key={i} className="cartao p-5" aria-label={`Seção ${i + 1}`}>
          <div className="flex items-end gap-2">
            <label className="min-w-0 flex-1 text-sm font-medium">Título da seção {i + 1}
              <input className="campo font-semibold" value={s.titulo} maxLength={200} onChange={(e) => set(trocar(c.secoes, i, { ...s, titulo: e.target.value }))} />
            </label>
            <button type="button" className={BOTAO_ICONE} disabled={i === 0} onClick={() => mover(i, i - 1)} aria-label={`Subir seção ${i + 1}`} title="Subir"><ArrowUp className="size-5" aria-hidden /></button>
            <button type="button" className={BOTAO_ICONE} disabled={i === c.secoes.length - 1} onClick={() => mover(i, i + 1)} aria-label={`Descer seção ${i + 1}`} title="Descer"><ArrowDown className="size-5" aria-hidden /></button>
            <button type="button" className={BOTAO_ICONE} disabled={c.secoes.length === 1} aria-label={`Retirar seção ${i + 1}`} title="Retirar"
              onClick={() => { if (!s.texto.trim() || window.confirm("Retirar esta seção com o texto que ela contém?")) set(c.secoes.filter((_, j) => j !== i)); }}><X className="size-5" aria-hidden /></button>
          </div>
          {s.ajuda && <p className="mt-2 text-sm text-suave">{s.ajuda}</p>}
          <textarea aria-label={`Texto da seção ${s.titulo || i + 1}`} className="campo h-auto py-2" maxLength={20_000}
            rows={Math.min(20, Math.max(4, s.texto.split("\n").length + 1, Math.ceil(s.texto.length / 90)))}
            value={s.texto} onChange={(e) => set(trocar(c.secoes, i, { ...s, texto: e.target.value }))} />
        </section>
      ))}
      <button type="button" className="botao-claro" disabled={c.secoes.length >= 50} onClick={() => set([...c.secoes, { titulo: "", texto: "" }])}><Plus className="size-5" aria-hidden />Adicionar seção</button>
    </div>
  );
}

function EditorPlanilha({ c, mudar }: { c: Planilha; mudar: (c: Planilha) => void }) {
  const celula = (l: number, k: number, v: string) => mudar({ ...c, linhas: trocar(c.linhas, l, trocar(c.linhas[l], k, v)) });

  /** Colar um bloco copiado do Excel distribui os valores pelas células. */
  function colar(e: React.ClipboardEvent, l: number, k: number) {
    const t = e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n").replace(/\n$/, "");
    if (!t.includes("\t") && !t.includes("\n")) return;
    e.preventDefault();
    const linhas = c.linhas.map((x) => [...x]);
    t.split("\n").slice(0, 500 - l).forEach((linha, i) => {
      linhas[l + i] ??= c.colunas.map(() => "");
      linha.split("\t").forEach((v, j) => { if (k + j < c.colunas.length) linhas[l + i][k + j] = v.slice(0, 1000); });
    });
    mudar({ ...c, linhas });
  }

  return (
    <div>
      <div className="cartao overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-verde-claro">
              <th className="w-10 border-b border-linha"><span className="sr-only">Linha</span></th>
              {c.colunas.map((t, k) => (
                <th key={k} className="min-w-44 border-b border-l border-linha p-1 text-left">
                  <div className="flex items-center">
                    <input aria-label={`Nome da coluna ${k + 1}`} className="h-9 w-full min-w-0 bg-transparent px-2 font-semibold text-azul" value={t} maxLength={100}
                      onChange={(e) => mudar({ ...c, colunas: trocar(c.colunas, k, e.target.value) })} />
                    <button type="button" className={BOTAO_ICONE} disabled={c.colunas.length === 1} aria-label={`Retirar coluna ${t || k + 1}`} title="Retirar coluna"
                      onClick={() => {
                        if (c.linhas.every((l) => !l[k].trim()) || window.confirm("Retirar esta coluna com os valores que ela contém?")) {
                          mudar({ ...c, colunas: c.colunas.filter((_, j) => j !== k), linhas: c.linhas.map((l) => l.filter((_, j) => j !== k)) });
                        }
                      }}><X className="size-4" aria-hidden /></button>
                  </div>
                </th>
              ))}
              <th className="w-10 border-b border-l border-linha"><span className="sr-only">Retirar</span></th>
            </tr>
          </thead>
          <tbody>
            {c.linhas.map((linha, l) => (
              <tr key={l} className="border-b border-linha last:border-0">
                <td className="px-2 text-center text-sm tabular-nums text-suave">{l + 1}</td>
                {linha.map((v, k) => (
                  <td key={k} className="border-l border-linha p-0">
                    <input aria-label={`${c.colunas[k] || `Coluna ${k + 1}`}, linha ${l + 1}`} className="h-10 w-full px-3" value={v} maxLength={1000}
                      onChange={(e) => celula(l, k, e.target.value)} onPaste={(e) => colar(e, l, k)} />
                  </td>
                ))}
                <td className="border-l border-linha">
                  <button type="button" className={BOTAO_ICONE} aria-label={`Retirar linha ${l + 1}`} title="Retirar linha"
                    onClick={() => { if (linha.every((x) => !x.trim()) || window.confirm(`Retirar a linha ${l + 1} com os valores que ela contém?`)) mudar({ ...c, linhas: c.linhas.filter((_, j) => j !== l) }); }}><X className="size-4" aria-hidden /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" className="botao-claro" disabled={c.linhas.length >= 500} onClick={() => mudar({ ...c, linhas: [...c.linhas, c.colunas.map(() => "")] })}><Plus className="size-5" aria-hidden />Linha</button>
        <button type="button" className="botao-claro" disabled={c.colunas.length >= 15}
          onClick={() => mudar({ ...c, colunas: [...c.colunas, `Coluna ${c.colunas.length + 1}`], linhas: c.linhas.map((l) => [...l, ""]) })}><Plus className="size-5" aria-hidden />Coluna</button>
        <p className="text-sm text-suave">Você pode colar um bloco copiado do Excel.</p>
      </div>
    </div>
  );
}

export function EditorDocumento({ id, versao, inicial }: { id: string; versao: number; inicial: DadosDocumento }) {
  const [d, setD] = useState(inicial);
  const [salvoAoAbrir] = useState(() => ({ dados: JSON.stringify(inicial), versao }));
  const [estado, acao, enviando] = useActionState(acaoSalvarDocumento.bind(null, id), {} as EstadoDocumento);
  const atual = JSON.stringify(d);
  const pendente = atual !== (estado.salvo ?? salvoAoAbrir.dados);

  useEffect(() => {
    if (!pendente) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [pendente]);

  return (
    <form onSubmit={enviarSemLimpar(acao)}>
      <input type="hidden" name="dados" value={atual} />
      <input type="hidden" name="versao" value={estado.versao ?? salvoAoAbrir.versao} />
      <div className="cartao mb-5 space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-[1fr_240px]">
          <label className="font-medium">Título<input className="campo" value={d.titulo} maxLength={160} onChange={(e) => setD({ ...d, titulo: e.target.value })} /></label>
          <label className="font-medium">Categoria
            <select className="campo" value={d.categoria} onChange={(e) => setD({ ...d, categoria: e.target.value })}>{CATEGORIAS_DOC.map((c) => <option key={c}>{c}</option>)}</select>
          </label>
        </div>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-5 accent-verde" checked={d.modelo} onChange={(e) => setD({ ...d, modelo: e.target.checked })} />
          Usar como modelo da equipe (aparece ao criar um documento novo)
        </label>
        <p className="text-sm text-suave">Não escreva nome, endereço, número de processo nem outro dado que identifique pacientes.</p>
      </div>
      {d.conteudo.tipo === "texto"
        ? <EditorTexto c={d.conteudo} mudar={(conteudo) => setD({ ...d, conteudo })} />
        : <EditorPlanilha c={d.conteudo} mudar={(conteudo) => setD({ ...d, conteudo })} />}
      <div className="sticky bottom-0 mt-6 border-t border-linha bg-fundo py-4">
        <div aria-live="polite">{estado.erro && <p className="mb-3 rounded-lg bg-red-50 p-3 text-red-800">{estado.erro}</p>}</div>
        <div className="flex flex-wrap items-center gap-3">
          <button className="botao" disabled={enviando || !pendente}>{enviando ? "Salvando…" : "Salvar"}</button>
          {FORMATOS[d.conteudo.tipo].map((f) => pendente
            ? <button key={f} type="button" disabled className="botao-claro opacity-50"><Download className="size-5" aria-hidden />{NOME_FORMATO[f]}</button>
            : <a key={f} className="botao-claro" href={`/baixar/documento/${id}/${f}`}><Download className="size-5" aria-hidden />{NOME_FORMATO[f]}</a>)}
          <p role="status" className="text-sm text-suave">{pendente ? "Alterações não salvas. Salve para poder baixar." : estado.ok ?? ""}</p>
        </div>
      </div>
    </form>
  );
}
