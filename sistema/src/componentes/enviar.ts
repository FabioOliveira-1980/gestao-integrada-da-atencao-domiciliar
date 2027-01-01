import { startTransition } from "react";

/**
 * Envia o formulário sem usar o atributo `action`, porque com ele o React limpa os campos ao terminar
 * e caixas de seleção controladas passam a mostrar um valor diferente do que está guardado.
 */
export const enviarSemLimpar = (acao: (dados: FormData) => void) => (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const dados = new FormData(e.currentTarget);
  startTransition(() => acao(dados));
};
