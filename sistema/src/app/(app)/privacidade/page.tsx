import type { Metadata } from "next";
import { obterBanco } from "@/db";
import { exigirPermissao } from "@/lib/sessao";
import { iaDisponivel } from "@/servicos/ia";

export const metadata: Metadata = { title: "Privacidade e uso dos dados" };

export default async function PaginaPrivacidade() {
  await exigirPermissao("painel");
  const ia = await iaDisponivel(await obterBanco());
  const partes: [string, string][] = [
    ["Pacientes", "O sistema não tem cadastro de pacientes. Não escreva nome, endereço, prontuário, diagnóstico individual nem número de processo em nenhum campo."],
    ["O que fica guardado sobre você", "Nome, e-mail, perfil de acesso e senha (em forma embaralhada, que ninguém consegue ler). Se você faz parte da equipe cadastrada, também categoria, registro profissional, contato institucional, escalas, reuniões, capacitações e, quando houver, ocorrências e planos de desenvolvimento."],
    ["Quem vê", "Cada perfil vê apenas o que precisa. Ocorrências, planos de desenvolvimento e participação em capacitações por pessoa aparecem só para administração, supervisão, gestão e auditoria."],
    ["Registro de uso", "Entradas no sistema, alterações, exclusões e arquivos baixados ficam anotados com data e nome. Esse registro não pode ser editado nem apagado pelo sistema."],
    ["Assistente de escrita", ia ? "Está ligado. O texto colado nele é enviado a um serviço externo de inteligência artificial, fora do Brasil. Use somente textos administrativos." : "Está desligado. Nenhum texto é enviado a serviços externos de inteligência artificial."],
    ["Seus direitos", "Você pode pedir para ver, corrigir ou questionar os seus dados. Procure o administrador do sistema ou o encarregado de proteção de dados da instituição."],
  ];
  return (
    <>
      <h1 className="text-2xl font-semibold text-azul">Privacidade e uso dos dados</h1>
      <div className="cartao mt-6 max-w-3xl space-y-5 p-6">{partes.map(([t, x]) => <section key={t}><h2 className="font-semibold text-azul">{t}</h2><p className="mt-1">{x}</p></section>)}</div>
    </>
  );
}
