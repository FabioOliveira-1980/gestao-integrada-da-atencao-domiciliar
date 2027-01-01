import { NextResponse, type NextRequest } from "next/server";

/** Só roda na página o código do próprio sistema: cada resposta leva uma senha de uso único para os scripts. */
export function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'", // larguras e posições dos gráficos são definidas na própria marcação
    "img-src 'self' data: blob:", "font-src 'self'", `connect-src 'self'${dev ? " ws:" : ""}`,
    "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", csp);
  const r = NextResponse.next({ request: { headers } });
  r.headers.set("content-security-policy", csp);
  return r;
}

// Envio de cópia de segurança fica fora: o corpo é grande e a rota não devolve página.
export const config = { matcher: [{ source: "/((?!_next/static|_next/image|favicon.ico|restaurar|saude).*)" }] };
