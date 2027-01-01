import { z } from "zod";
import { PERFIS } from "./permissoes";

const nome = z.string().trim().min(3, "Informe o nome completo.").max(120, "Nome muito longo.");
const email = z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido."));
const perfil = z.enum(PERFIS, "Escolha um perfil.");
export const senhaNova = z
  .string()
  .min(10, "A senha precisa de pelo menos 10 caracteres.")
  .max(128, "Senha muito longa.");

export const esquemaLogin = z.object({ email, senha: z.string().min(1, "Informe a senha.").max(128) });
export const esquemaUsuario = z.object({ nome, email, perfil, senha: senhaNova });
export const esquemaPrimeiroAcesso = z
  .object({ nome, email, senha: senhaNova, confirmacao: z.string() })
  .refine((d) => d.senha === d.confirmacao, { path: ["confirmacao"], message: "As senhas não são iguais." });
export const esquemaEdicao = z.object({
  id: z.uuid(), nome, perfil, ativo: z.boolean(),
});
export const esquemaRedefinir = z.object({ id: z.uuid(), senha: senhaNova });
export const esquemaTrocaSenha = z
  .object({ atual: z.string().min(1, "Informe a senha atual.").max(128), senha: senhaNova, confirmacao: z.string() })
  .refine((d) => d.senha === d.confirmacao, { path: ["confirmacao"], message: "As senhas não são iguais." })
  .refine((d) => d.senha !== d.atual, { path: ["senha"], message: "Escolha uma senha diferente da atual." });

export type Estado = {
  ok?: string;
  erro?: string;
  campos?: Record<string, string[] | undefined>;
  valores?: Record<string, string>;
};

/** Converte erros de validação em mensagens por campo, devolvendo o que foi digitado (exceto senhas). */
export function falhaDeValidacao(erro: z.ZodError, dados: FormData): Estado {
  return { campos: z.flattenError(erro).fieldErrors, valores: valoresDigitados(dados) };
}

export function valoresDigitados(dados: FormData) {
  const valores: Record<string, string> = {};
  for (const [k, v] of dados) {
    if (typeof v === "string" && !["senha", "confirmacao", "atual", "codigo"].includes(k)) valores[k] = v;
  }
  return valores;
}
