import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)), "server-only": fileURLToPath(new URL("./testes/vazio.ts", import.meta.url)) } },
  test: { include: ["testes/**/*.test.ts"], testTimeout: 30000, hookTimeout: 30000 },
});
