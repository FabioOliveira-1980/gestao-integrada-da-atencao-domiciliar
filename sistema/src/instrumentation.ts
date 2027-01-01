export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") (await import("@/servicos/backup-automatico")).agendarCopias();
}
