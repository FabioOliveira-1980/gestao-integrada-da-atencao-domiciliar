import { obterBanco } from "@/db";
import { codigoValido } from "@/lib/instalacao";
import { anotarFalha, AVISO_LIMITE, bloqueado, origemDoPedido } from "@/lib/limite";
import { mesmaOrigem } from "@/lib/origem";
import { abrirCopia, restaurarCopia } from "@/servicos/backup";
import { ErroDeRegra, existeUsuario } from "@/servicos/usuarios";

const MAX = 100 * 1024 * 1024;

/** O corpo é o próprio arquivo. Senha e código vão em cabeçalhos, para serem conferidos antes de ler o envio. */
export async function POST(req: Request) {
  const recusar = (erro: string, status = 400) => Response.json({ erro }, { status });
  if (!mesmaOrigem(req)) return recusar("Pedido recusado.", 403);
  const origem = await origemDoPedido();
  if (bloqueado(origem)) return recusar(AVISO_LIMITE, 429);
  const db = await obterBanco();
  if (await existeUsuario(db)) return recusar("O sistema já tem dados. A cópia só pode ser restaurada em um sistema vazio.", 409);
  const ler = (h: string) => { try { return decodeURIComponent(req.headers.get(h) ?? ""); } catch { return ""; } };
  if (!codigoValido(ler("x-codigo"))) { anotarFalha(origem); return recusar("Código de instalação inválido ou não configurado no servidor.", 403); }
  const tamanho = Number(req.headers.get("content-length"));
  if (!tamanho || tamanho > MAX) return recusar("Escolha um arquivo de cópia de até 100 MB.", 413);
  try {
    const registros = await restaurarCopia(db, await abrirCopia(Buffer.from(await req.arrayBuffer()), ler("x-senha")));
    return Response.json({ registros });
  } catch (e) {
    if (e instanceof ErroDeRegra) { anotarFalha(origem); return recusar(e.message); }
    console.error("Falha ao restaurar:", e instanceof Error ? e.name : "erro");
    return recusar("Não foi possível restaurar esta cópia. Nada foi gravado.", 500);
  }
}
