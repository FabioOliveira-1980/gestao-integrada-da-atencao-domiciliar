import { obterBanco } from "@/db";
import { hoje } from "@/lib/datas";
import { mesmaOrigem } from "@/lib/origem";
import { exigirPermissao } from "@/lib/sessao";
import { senhaNova } from "@/lib/validacao";
import { ACAO_COPIA, ENTIDADE_COPIA, gerarCopia } from "@/servicos/backup";
import { registrar } from "@/servicos/usuarios";

export async function POST(req: Request) {
  const s = await exigirPermissao("sistema", "editar");
  if (!mesmaOrigem(req)) return Response.json({ erro: "Pedido recusado." }, { status: 403 });
  const senha = senhaNova.safeParse((await req.json().catch(() => null))?.senha);
  if (!senha.success) return Response.json({ erro: senha.error.issues[0].message }, { status: 400 });
  const db = await obterBanco();
  const arquivo = await gerarCopia(db, senha.data);
  await registrar(db, s, ACAO_COPIA, ENTIDADE_COPIA, undefined, { bytes: arquivo.length });
  return new Response(new Uint8Array(arquivo), {
    headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="gestao-ad-${hoje()}.copia"`, "Cache-Control": "private, no-store" },
  });
}
