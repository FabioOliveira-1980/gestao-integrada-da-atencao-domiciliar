// Abre o sistema na porta 3100 com um banco separado, para testes.
import { spawn } from "node:child_process";
spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "localhost", "-p", "3100"], {
  stdio: "inherit",
  env: { ...process.env, PGLITE_DIR: ".dados/teste" },
}).on("exit", (c) => process.exit(c ?? 0));
