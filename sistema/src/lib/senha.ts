import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const N = 2 ** 15, R = 8, P = 2, TAM = 32;

function derivar(senha: string, sal: Buffer, n: number, r: number, p: number) {
  return new Promise<Buffer>((ok, falha) =>
    scrypt(senha.normalize("NFKC"), sal, TAM, { N: n, r, p, maxmem: 256 * n * r }, (e, k) => (e ? falha(e) : ok(k))),
  );
}

export async function gerarHash(senha: string) {
  const sal = randomBytes(16);
  const chave = await derivar(senha, sal, N, R, P);
  return ["scrypt", N, R, P, sal.toString("base64"), chave.toString("base64")].join("$");
}

export async function conferirSenha(senha: string, hash: string) {
  const [, n, r, p, sal, chave] = hash.split("$");
  const esperada = Buffer.from(chave, "base64");
  const obtida = await derivar(senha, Buffer.from(sal, "base64"), +n, +r, +p);
  return timingSafeEqual(esperada, obtida);
}
