// Barreira contra identificação de pacientes em texto livre. Pega números com formato conhecido;
// nomes e endereços continuam dependendo de quem escreve.
const PADROES = [
  /\d{7}\s?-?\s?\d{2}\s?\.?\s?\d{4}\s?\.?\s?\d\s?\.?\s?\d{2}\s?\.?\s?\d{4}/, // número único de processo (CNJ)
  /(?<!\d)\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/, // CPF pontuado
  /cpf\D{0,12}\d{3}\D?\d{3}\D?\d{3}\D?\d{2}/i, // CPF anunciado, com qualquer pontuação
  /(?<!\d)[12789]\d{2}[ .]?\d{4}[ .]?\d{4}[ .]?\d{4}(?!\d)/, // Cartão Nacional de Saúde
];

export const temIdentificador = (texto: string) => PADROES.some((p) => p.test(texto));
export const AVISO_IDENTIFICADOR =
  "Parece haver um número de processo, CPF ou Cartão do SUS aqui. Retire o número para salvar.";

/** Caracteres de controle invisíveis, comuns ao colar de outros programas, quebram o banco e os arquivos gerados. */
export const limparTexto = (t: string) => t.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");
