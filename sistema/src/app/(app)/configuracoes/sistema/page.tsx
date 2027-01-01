import type { Metadata } from "next";
import { GerarCopia, LigarIa } from "@/componentes/sistema";
import { obterBanco } from "@/db";
import { formatarInstante } from "@/lib/datas";
import { LIMITE_DIARIO } from "@/lib/ia";
import { exigirPermissao } from "@/lib/sessao";
import { ultimasCopias } from "@/servicos/backup";
import { configuracaoAutomatica } from "@/servicos/backup-automatico";
import { iaLigada, temChave } from "@/servicos/ia";

export const metadata: Metadata = { title: "Cópias e IA" };

export default async function PaginaSistema() {
  await exigirPermissao("sistema");
  const db = await obterBanco(), automatica = configuracaoAutomatica(), chave = temChave();
  const [u, ligada] = await Promise.all([ultimasCopias(db), iaLigada(db)]);
  return (
    <>
      <h1 className="text-2xl font-semibold text-azul">Cópias e IA</h1>
      <section className="cartao mt-6 p-5">
        <h2 className="text-lg font-semibold text-azul">Cópia de segurança</h2>
        <p className="mt-1 text-suave">Reúne tudo em um arquivo: usuários, equipe, demandas, totais, fluxos, projetos e documentos. Baixe uma vez por mês e guarde em um pen drive ou na pasta protegida da instituição.</p>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <div><dt className="text-sm text-suave">Última cópia baixada</dt><dd className="font-medium">{u.baixada ? `${formatarInstante(u.baixada.em)}, por ${u.baixada.quem}` : "Nenhuma ainda"}</dd></div>
          <div><dt className="text-sm text-suave">Última cópia automática</dt><dd className="font-medium">{!automatica ? "Não configurada neste servidor" : u.automatica ? formatarInstante(u.automatica.em) : "Será feita enquanto o sistema estiver aberto"}</dd>
            {automatica && <dd className="text-sm text-suave [overflow-wrap:anywhere]">Uma por dia, guardando as 30 mais recentes em {automatica.pasta}. Fica no mesmo lugar que o sistema, por isso não substitui a cópia baixada.</dd>}</div>
        </dl>
        <GerarCopia />
        <p className="mt-4 text-sm text-suave">Para recuperar, abra o sistema vazio e use “Restaurar uma cópia de segurança” na tela de primeiro acesso.</p>
      </section>
      <section className="cartao mt-6 p-5">
        <h2 className="text-lg font-semibold text-azul">Assistente de escrita com IA</h2>
        <p className="mt-1 font-medium">{ligada && chave ? "Ligado" : ligada ? "Ligado na tela, mas sem a chave no servidor" : "Desligado"}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-suave">
          <li>O texto que a pessoa colar é enviado para a Anthropic, empresa estrangeira que mantém a IA Claude, e fica guardado lá por até 30 dias.</li>
          <li>O assistente não lê os registros do sistema, e o uso é cobrado da conta da instituição.</li>
          <li>O sistema recusa CPF, Cartão do SUS, número de processo e sinais comuns de dados de paciente, mas não reconhece tudo. A conferência de quem envia continua necessária.</li>
          <li>Cada pessoa pode usar até {LIMITE_DIARIO} vezes por dia. A auditoria registra quem usou, sem guardar o texto.</li>
        </ul>
        {!chave && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-amber-950">Para ligar, quem cuida do servidor precisa cadastrar a chave do serviço. O passo a passo está no arquivo PUBLICACAO.md.</p>}
        <LigarIa ligada={ligada} podeLigar={chave} />
      </section>
    </>
  );
}
