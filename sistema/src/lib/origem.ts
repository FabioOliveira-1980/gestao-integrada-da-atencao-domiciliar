/** Recusa pedidos disparados por outro site. Navegadores sempre enviam `Origin` em POST. */
export function mesmaOrigem(req: Request) {
  const origem = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try { return !!origem && new URL(origem).host === host; } catch { return false; }
}
