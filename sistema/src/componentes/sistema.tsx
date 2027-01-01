"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { acaoLigarIa } from "@/app/acoes-sistema";
import type { Estado } from "@/lib/validacao";

const lerErro = async (r: Response) => ((await r.json().catch(() => null)) as { erro?: string } | null)?.erro ?? "Algo deu errado. Tente de novo.";

export function GerarCopia() {
  const router = useRouter();
  const [situacao, setSituacao] = useState<{ ok?: string; erro?: string; andando?: boolean }>({});
  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, d = new FormData(form), senha = String(d.get("senha"));
    if (senha !== d.get("repita")) return setSituacao({ erro: "As senhas não são iguais." });
    setSituacao({ andando: true });
    try {
      const r = await fetch("/configuracoes/sistema/copia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senha }) });
      if (r.redirected || !r.ok) return setSituacao({ erro: r.redirected ? "Sua sessão terminou. Entre de novo." : await lerErro(r) });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await r.blob());
      a.download = /filename="(.+?)"/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? "gestao-ad.copia";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      form.reset();
      setSituacao({ ok: "Cópia baixada. Guarde o arquivo fora deste computador e anote a senha em local seguro." });
      router.refresh();
    } catch { setSituacao({ erro: "Não foi possível gerar a cópia. Confira a conexão e tente de novo." }); }
  }
  return (
    <form onSubmit={enviar} className="mt-4 max-w-sm space-y-4">
      <label className="block font-medium">Senha para proteger o arquivo<input name="senha" type="password" autoComplete="new-password" required minLength={10} className="campo font-normal" /></label>
      <label className="block font-medium">Repita a senha<input name="repita" type="password" autoComplete="new-password" required className="campo font-normal" /></label>
      <p className="text-sm text-suave">Use pelo menos 10 caracteres. Sem essa senha, ninguém consegue abrir a cópia, nem quem fez o sistema.</p>
      <Aviso {...situacao} />
      <button className="botao" disabled={situacao.andando}><Download className="size-5" aria-hidden />{situacao.andando ? "Gerando…" : "Baixar cópia de segurança"}</button>
    </form>
  );
}

function Aviso({ ok, erro }: { ok?: string; erro?: string }) {
  return <div aria-live="polite">{erro && <p className="rounded-lg bg-red-50 p-3 text-red-800">{erro}</p>}{ok && <p className="rounded-lg bg-verde-claro p-3 text-azul">{ok}</p>}</div>;
}

export function LigarIa({ ligada, podeLigar }: { ligada: boolean; podeLigar: boolean }) {
  const [estado, acao, enviando] = useActionState(acaoLigarIa.bind(null, !ligada), {} as Estado);
  const [ciente, setCiente] = useState(false);
  return (
    <form action={acao} className="mt-4 space-y-4">
      {!ligada && podeLigar && (
        <label className="flex items-start gap-3"><input type="checkbox" checked={ciente} onChange={(e) => setCiente(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-verde" />A instituição autorizou o uso de um serviço externo de IA com textos administrativos.</label>
      )}
      <Aviso {...estado} />
      {(ligada || podeLigar) && <button className={ligada ? "botao-claro" : "botao"} disabled={enviando || (!ligada && !ciente)}>{ligada ? "Desligar assistente" : "Ligar assistente"}</button>}
    </form>
  );
}

export function RestaurarCopia({ pedirCodigo }: { pedirCodigo: boolean }) {
  const router = useRouter();
  const [situacao, setSituacao] = useState<{ erro?: string; ok?: string; andando?: boolean }>({});
  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget), arquivo = d.get("arquivo") as File;
    if (!arquivo?.size) return setSituacao({ erro: "Escolha o arquivo da cópia." });
    setSituacao({ andando: true });
    try {
      const r = await fetch("/restaurar", { method: "POST", body: arquivo, headers: { "Content-Type": "application/octet-stream", "x-senha": encodeURIComponent(String(d.get("senha"))), "x-codigo": encodeURIComponent(String(d.get("codigo") ?? "")) } });
      if (!r.ok) return setSituacao({ erro: await lerErro(r) });
      router.replace("/login?aviso=restaurado");
    } catch { setSituacao({ erro: "Não foi possível enviar o arquivo. Tente de novo." }); }
  }
  return (
    <details className="mt-8 border-t border-linha pt-4">
      <summary className="flex min-h-11 cursor-pointer items-center font-medium text-verde-escuro underline">Já usava o sistema? Restaurar uma cópia de segurança</summary>
      <form onSubmit={enviar} className="mt-3 space-y-4">
        <label className="block font-medium">Arquivo da cópia<input name="arquivo" type="file" accept=".copia" className="mt-1 block w-full rounded-lg border border-slate-400 bg-white p-2 font-normal" /></label>
        <label className="block font-medium">Senha da cópia<input name="senha" type="password" autoComplete="off" className="campo font-normal" /></label>
        <p className="text-sm text-suave">As cópias que o sistema faz sozinho neste computador não têm senha: deixe em branco.</p>
        {pedirCodigo && <label className="block font-medium">Código de instalação<input name="codigo" type="password" autoComplete="off" className="campo font-normal" /></label>}
        <Aviso {...situacao} />
        <button className="botao-claro" disabled={situacao.andando}>{situacao.andando ? "Restaurando…" : "Restaurar cópia"}</button>
      </form>
    </details>
  );
}
