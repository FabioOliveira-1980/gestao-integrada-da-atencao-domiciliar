import { z } from "zod";
import { obterBanco } from "@/db";
import { formatarData, formatarInstante, hoje } from "@/lib/datas";
import { FORMATOS, type Formato } from "@/lib/documentos";
import { situacaoDoPrazo } from "@/lib/judiciais";
import { MODELOS } from "@/lib/modelos";
import type { Recurso } from "@/lib/permissoes";
import { exigirPermissao } from "@/lib/sessao";
import { AREAS_PROJETO } from "@/lib/projetos";
import { obterDocumento } from "@/servicos/documentos";
import { arquivoDeParticipacao, ataDaReuniao, listaDePresenca, obterCapacitacao, relatorioDaCapacitacao } from "@/servicos/educacao";
import { gerarArquivo, TIPO_MIME, type Arquivo } from "@/servicos/exportar";
import { arquivoDoFluxo, obterFluxo } from "@/servicos/fluxos";
import { listarDemandas } from "@/servicos/judiciais";
import { arquivoDoPlano, obterPlano } from "@/servicos/planos";
import { arquivoDoProjeto, obterProjeto } from "@/servicos/projetos";
import { arquivoDeTotais } from "@/servicos/relatorio-totais";
import { registrar } from "@/servicos/usuarios";

const naoEncontrado = () => new Response("Arquivo não encontrado.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });

const RECURSO: Record<string, Recurso> = {
  demandas: "judiciais", indicadores: "indicadores", fluxo: "fluxos", projeto: "projetos", "projeto-paliativos": "paliativos", plano: "projetos",
  ata: "equipe", presenca: "equipe", capacitacao: "equipe", participacao: "gestaoPessoas",
};
const ENTIDADE: Record<string, string> = {
  demandas: "demanda judicial", indicadores: "totais mensais", fluxo: "fluxo assistencial", projeto: "projeto", "projeto-paliativos": "projeto", plano: "plano de ação",
  ata: "equipe: reuniões", presenca: "equipe: capacitações", capacitacao: "equipe: capacitações", participacao: "equipe: capacitações",
};

const nomeDeArquivo = (titulo: string) =>
  titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 80) || "documento";

export async function GET(req: Request, { params }: { params: Promise<{ origem: string; id: string; formato: string }> }) {
  const { origem, id, formato } = await params;
  const s = await exigirPermissao(RECURSO[origem] ?? "documentos");
  const db = await obterBanco();
  const agora = formatarInstante(new Date());
  let a: Arquivo;

  if (origem === "modelo") {
    const m = MODELOS.find((x) => x.slug === id);
    if (!m) return naoEncontrado();
    a = { titulo: m.titulo, subtitulo: m.somenteBaixar ? "Minuta. Só tem validade após revisão e assinatura do responsável técnico." : m.categoria, conteudo: m.conteudo, emBranco: true };
  } else if (origem === "documento" && z.uuid().safeParse(id).success) {
    const d = await obterDocumento(db, id);
    if (!d) return naoEncontrado();
    a = { titulo: d.titulo, subtitulo: `${d.categoria}. Gerado em ${agora}.`, conteudo: d.conteudo };
  } else if (origem === "fluxo" && z.uuid().safeParse(id).success) {
    const fluxo = await obterFluxo(db, id, s.perfil);
    if (!fluxo) return naoEncontrado();
    a = arquivoDoFluxo(fluxo, agora);
  } else if ((origem === "projeto" || origem === "projeto-paliativos") && z.uuid().safeParse(id).success) {
    const p = await obterProjeto(db, AREAS_PROJETO[origem === "projeto" ? "geral" : "paliativos"].nome, id);
    if (!p) return naoEncontrado();
    a = arquivoDoProjeto(p, agora);
  } else if (origem === "plano" && z.uuid().safeParse(id).success) {
    const p = await obterPlano(db, id);
    if (!p) return naoEncontrado();
    a = arquivoDoPlano(p, agora);
  } else if (origem === "ata" && z.uuid().safeParse(id).success) {
    const ata = await ataDaReuniao(db, id, agora);
    if (!ata) return naoEncontrado();
    a = ata;
  } else if ((origem === "presenca" || origem === "capacitacao") && z.uuid().safeParse(id).success) {
    const c = await obterCapacitacao(db, id);
    if (!c) return naoEncontrado();
    a = origem === "presenca" ? listaDePresenca(c) : relatorioDaCapacitacao(c, agora);
  } else if (origem === "participacao" && /^20\d\d$/.test(id)) {
    a = await arquivoDeParticipacao(db, id, agora);
  } else if (origem === "demandas" && id === "lista") {
    const p = new URL(req.url).searchParams;
    const filtro = (k: string) => p.get(k)?.trim().slice(0, 100) || undefined;
    const dia = hoje();
    const { linhas } = await listarDemandas(db, dia, { q: filtro("q"), situacao: filtro("situacao"), prazo: filtro("prazo") }, null);
    a = {
      titulo: "Demandas judiciais", subtitulo: `Gerado em ${agora}.`,
      conteudo: {
        tipo: "planilha", colunas: ["Código", "Recebida em", "Quem solicitou", "Serviços solicitados", "Prazo", "Alerta", "Situação", "Responsável", "Concluída em"],
        linhas: linhas.map((d) => {
          const prazo = situacaoDoPrazo(d, dia);
          return [d.codigo, formatarData(d.recebidaEm), d.orgao, d.servicos, d.prazo ? formatarData(d.prazo) : "", prazo.nivel === "normal" ? "" : prazo.texto,
            d.situacao, d.responsavel ?? "", d.concluidaEm ? formatarData(d.concluidaEm) : ""];
        }),
      },
    };
  } else if (origem === "indicadores" && id === "totais") {
    a = await arquivoDeTotais(db, new URL(req.url).searchParams, hoje(), formato, agora);
  } else return naoEncontrado();

  if (!(FORMATOS[a.conteudo.tipo] as readonly string[]).includes(formato)) return naoEncontrado();
  const f = formato as Formato;
  const arquivo = await gerarArquivo(a, f);
  if (origem !== "modelo") await registrar(db, s, "baixou", ENTIDADE[origem] ?? "documento", id, { registro: a.titulo, formato: f });
  return new Response(new Uint8Array(arquivo), {
    headers: {
      "Content-Type": TIPO_MIME[f], "Content-Disposition": `attachment; filename="${nomeDeArquivo(a.titulo)}.${f}"`, "Cache-Control": "private, no-store",
    },
  });
}
