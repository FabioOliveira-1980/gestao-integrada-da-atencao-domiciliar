"use client";

import { useState } from "react";
import { Image as Imagem } from "lucide-react";
import { desenhar, paraSvg } from "@/lib/desenho-fluxo";
import type { Etapa } from "@/lib/fluxos";

/** Gera a imagem no próprio navegador, com o dobro do tamanho para não perder nitidez. */
export function BaixarImagem({ etapas, nome, rascunho }: { etapas: Etapa[]; nome: string; rascunho: boolean }) {
  const [erro, setErro] = useState(false);
  async function baixar() {
    setErro(false);
    try {
      const d = desenhar(etapas), topo = rascunho ? 28 : 0;
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(paraSvg(d, "Arial, sans-serif"))}`;
      await img.decode();
      const tela = document.createElement("canvas");
      tela.width = Math.ceil(d.w * 2);
      tela.height = Math.ceil((d.h + topo) * 2);
      const c = tela.getContext("2d")!;
      c.scale(2, 2);
      c.fillStyle = "#FFFFFF";
      c.fillRect(0, 0, d.w, d.h + topo);
      if (rascunho) { c.fillStyle = "#B45309"; c.font = "bold 13px Arial"; c.fillText("RASCUNHO: não aprovado para uso", 12, 20); }
      c.drawImage(img, 0, topo, d.w, d.h);
      const arquivo = await new Promise<Blob | null>((r) => tela.toBlob(r, "image/png"));
      if (!arquivo) throw new Error("imagem");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(arquivo);
      a.download = `${nome}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    } catch { setErro(true); }
  }
  return (
    <>
      <button type="button" className="botao-claro" onClick={baixar}><Imagem className="size-5" aria-hidden />Imagem</button>
      {erro && <p role="alert" className="text-sm text-red-700">Não foi possível gerar a imagem. Use o PDF.</p>}
    </>
  );
}
