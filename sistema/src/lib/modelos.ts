import type { Conteudo } from "./documentos";

export type ModeloPronto = {
  slug: string; titulo: string; categoria: string; conteudo: Conteudo;
  /** Só para baixar em branco: não vira documento dentro do sistema. */
  somenteBaixar?: boolean;
};

export const secoes = (...lista: [titulo: string, ajuda: string][]): Conteudo => ({
  tipo: "texto", secoes: lista.map(([titulo, ajuda]) => ({ titulo, ajuda, texto: "" })),
});
export const planilha = (colunas: string[], linhas = 8): Conteudo => ({
  tipo: "planilha", colunas, linhas: Array.from({ length: linhas }, () => colunas.map(() => "")),
});

const PAL = "Cuidados paliativos";
/** Roteiros para a equipe adaptar. Sem escalas, doses nem condutas: isso vem do protocolo clínico do serviço. */
const MODELOS_PALIATIVOS: ModeloPronto[] = [
  {
    slug: "pal-identificacao", titulo: "Protocolo de identificação de necessidades paliativas", categoria: PAL,
    conteudo: secoes(
      ["Objetivo", "Para que serve e em que momento do atendimento é usado."], ["Quem deve ser avaliado", "Perfis e situações que levam à avaliação, definidos pela equipe."],
      ["Instrumento adotado", "Nome, versão e autorização de uso do instrumento escolhido pelo serviço."], ["Passo a passo", "Quem aplica, quando e como registra no prontuário."],
      ["O que fazer com o resultado", "Encaminhamento para avaliação multiprofissional. O instrumento apoia, a decisão é da equipe."],
      ["Capacitação", "Quem precisa ser treinado e com que frequência."], ["Referências", "Normas e publicações usadas."], ["Aprovação e revisão", "Responsável técnico, data e próxima revisão."],
    ),
  },
  {
    slug: "pal-avaliacao", titulo: "Roteiro de avaliação multiprofissional", categoria: PAL, somenteBaixar: true,
    conteudo: secoes(
      ["Identificação", "Conforme o prontuário."], ["Entendimento da situação", "O que a pessoa e a família sabem e querem saber."],
      ["Necessidades físicas", "Sintomas, funcionalidade e conforto."], ["Necessidades emocionais", ""], ["Necessidades sociais", "Renda, moradia, rede de apoio, direitos."],
      ["Necessidades espirituais", "Crenças e práticas importantes para a pessoa."], ["Cuidador", "Quem cuida, sobrecarga e apoio necessário."],
      ["Síntese da equipe", "Prioridades e próximos passos."], ["Profissionais", "Nome, categoria, registro e assinatura."],
    ),
  },
  {
    slug: "pal-plano", titulo: "Plano de cuidados individualizado", categoria: PAL, somenteBaixar: true,
    conteudo: secoes(
      ["Identificação", "Conforme o prontuário."], ["O que é importante para a pessoa", "Valores, preferências e objetivos, nas palavras dela."],
      ["Necessidades priorizadas", ""], ["Cuidados combinados", "Ação, responsável e frequência."], ["Orientações ao cuidador", "Sinais de alerta e a quem ligar."],
      ["Plano para intercorrências", "O que fazer e quem acionar, conforme prescrição e decisões registradas."], ["Data de revisão", ""], ["Participantes da decisão e assinaturas", ""],
    ),
  },
  {
    slug: "pal-sintomas", titulo: "Registro de acompanhamento de sintomas", categoria: PAL, somenteBaixar: true,
    conteudo: planilha(["Data e hora", "Sintoma", "Intensidade (escala do serviço)", "O que foi feito", "Resposta", "Quem registrou"], 14),
  },
  {
    slug: "pal-cuidador", titulo: "Guia de apoio ao cuidador", categoria: PAL,
    conteudo: secoes(
      ["Como falar com a equipe", "Telefones, horários e o que fazer fora do horário."], ["Cuidados do dia a dia", "Higiene, posição, alimentação e conforto, conforme orientação da equipe."],
      ["Medicamentos", "Como organizar e registrar. Não mudar nada sem falar com a equipe."], ["Sinais de alerta", "Quando ligar e quando chamar a urgência."],
      ["Cuidar de quem cuida", "Descanso, divisão de tarefas e apoio emocional."], ["Direitos e benefícios", "Com quem falar no serviço social."],
    ),
  },
  {
    slug: "pal-conversa", titulo: "Roteiro de reunião familiar e decisão compartilhada", categoria: PAL,
    conteudo: secoes(
      ["Antes da reunião", "Alinhar a equipe, conferir quem a pessoa quer que participe e reservar tempo e lugar."], ["Abertura", "Apresentar todos e combinar o objetivo da conversa."],
      ["Ouvir primeiro", "O que já sabem, o que querem saber e o que mais preocupa."], ["Compartilhar informações", "Em linguagem simples, com pausas para perguntas."],
      ["Valores e preferências", "O que é importante para a pessoa neste momento."], ["Combinar os próximos passos", "Opções possíveis, decisão tomada em conjunto e quem faz o quê."],
      ["Depois da reunião", "Registrar no prontuário e avisar a equipe."],
    ),
  },
  {
    slug: "pal-antecipado", titulo: "Registro de planejamento antecipado de cuidados", categoria: PAL, somenteBaixar: true,
    conteudo: secoes(
      ["Identificação", "Conforme o prontuário."], ["Pessoa de confiança", "Quem fala pela pessoa se ela não puder decidir."], ["Valores e objetivos de cuidado", "Nas palavras da pessoa."],
      ["Preferências de cuidado", "O que deseja e o que não deseja, após conversa com a equipe médica."], ["Local de preferência para ser cuidada", ""],
      ["Com quem foi conversado", "Participantes e data."], ["Revisão", "Pode mudar a qualquer momento. Data da próxima conversa."], ["Assinaturas", ""],
    ),
  },
  {
    slug: "pal-rede", titulo: "Articulação com a rede em cuidados paliativos", categoria: PAL,
    conteudo: planilha(["Serviço", "O que oferece", "Como acionar", "Contato institucional", "Horário", "Responsável pela articulação"]),
  },
  {
    slug: "pal-acao", titulo: "Plano de ação para cuidados paliativos (5W2H)", categoria: PAL,
    conteudo: { tipo: "planilha", colunas: ["O que será feito", "Por quê", "Onde", "Quando", "Quem", "Como", "Quanto custa"], linhas: [
      ["Escolher o instrumento de identificação", "Padronizar a avaliação", "", "", "", "Reunião técnica com registro em ata", ""],
      ["Capacitar a equipe", "Dar segurança para identificar e conversar", "", "", "", "Encontros com discussão de situações, sem dados de pacientes", ""],
      ["Preparar o guia do cuidador", "Apoiar quem cuida em casa", "", "", "", "Adaptar o modelo do sistema e validar com a equipe", ""],
      ["Mapear os serviços da rede", "Agilizar encaminhamentos", "", "", "", "Preencher a planilha de articulação com a rede", ""],
      ["Acompanhar os totais mensais", "Saber se as ações avançam", "", "", "", "Lançar e discutir os indicadores na reunião mensal", ""],
    ] },
  },
];

export const MODELOS: ModeloPronto[] = [
  {
    slug: "relatorio-judicial", titulo: "Relatório técnico para demanda judicial", categoria: "Relatórios", somenteBaixar: true,
    conteudo: secoes(
      ["1. Identificação da demanda", "Número do processo, órgão solicitante, data de recebimento e prazo."],
      ["2. Contextualização do caso", "Motivo da solicitação e situação atual do atendimento."],
      ["3. Histórico assistencial", "Admissão, acompanhamentos e datas relevantes, conforme o prontuário."],
      ["4. Condição clínica e funcional", "Preenchimento pelo profissional habilitado que avaliou o paciente."],
      ["5. Avaliação multiprofissional", "Parecer de cada categoria envolvida, com nome e registro."],
      ["6. Serviços disponibilizados", "O que o serviço oferece para o caso e com qual frequência."],
      ["7. Assistência efetivamente prestada", "O que foi realizado, com datas e registros que comprovem."],
      ["8. Dificuldades identificadas", "Limites de acesso, insumos, equipe ou outros, com fatos."],
      ["9. Justificativa técnica", "Fundamentos técnicos, com protocolos e normas aplicáveis."],
      ["10. Considerações finais", "Síntese do que foi exposto, sem conclusão que não esteja sustentada acima."],
      ["11. Responsável técnico", "Nome, categoria, registro profissional e revisão do conteúdo."],
      ["12. Data e assinatura", "Local, data e assinatura do responsável técnico."],
    ),
  },
  {
    slug: "relatorio-supervisao", titulo: "Relatório de supervisão", categoria: "Relatórios",
    conteudo: secoes(
      ["Período e equipe", "Datas, unidade ou região e equipe supervisionada."],
      ["Atividades acompanhadas", "O que foi observado e como."],
      ["Pontos fortes", "Práticas que devem ser mantidas."],
      ["Pontos a melhorar", "Situações encontradas e seus efeitos."],
      ["Encaminhamentos", "O que será feito, por quem e até quando."],
    ),
  },
  {
    slug: "relatorio-mensal", titulo: "Relatório mensal", categoria: "Relatórios",
    conteudo: secoes(
      ["Resumo do mês", "Os três ou quatro fatos mais importantes."],
      ["Totais do mês", "Números consolidados, com a fonte de cada um. Não inclua dados individuais."],
      ["Equipe", "Mudanças no quadro, capacitações e reuniões."],
      ["Demandas judiciais", "Quantidades recebidas, concluídas e em atraso."],
      ["Dificuldades e providências", "Problemas e o que foi feito."],
      ["Prioridades do próximo mês", "Até cinco, com responsável."],
    ),
  },
  {
    slug: "ata", titulo: "Ata de reunião", categoria: "Atas de reunião",
    conteudo: secoes(
      ["Data, horário e local", ""], ["Participantes", "Nome e função."], ["Pauta", "Um assunto por linha."],
      ["Discussão", "Principais pontos de cada assunto."], ["Decisões", "O que ficou decidido."],
      ["Encaminhamentos", "Tarefa, responsável e prazo."],
    ),
  },
  {
    slug: "avaliacao-capacitacao", titulo: "Avaliação de capacitação", categoria: "Outros",
    conteudo: secoes(
      ["Tema e data", "Não escreva o seu nome."],
      ["Como você avalia este encontro?", "Marque uma opção:   (   ) Ótimo     (   ) Bom     (   ) Regular     (   ) Ruim"],
      ["O que funcionou bem?", ""], ["O que pode melhorar? Que temas gostaria de ver nos próximos encontros?", ""],
      ["O que você vai usar no trabalho?", "Não escreva dados de pacientes."],
    ),
  },
  {
    slug: "plano-5w2h", titulo: "Plano de ação 5W2H", categoria: "Planos de ação",
    conteudo: planilha(["O que será feito", "Por quê", "Onde", "Quando", "Quem", "Como", "Quanto custa"]),
  },
  {
    slug: "projeto", titulo: "Projeto assistencial", categoria: "Projetos assistenciais",
    conteudo: secoes(
      ["Justificativa", "Problema que o projeto enfrenta e por que agora."], ["Objetivo geral", "Uma frase."],
      ["Objetivos específicos", "Um por linha, que possam ser verificados."], ["Público-alvo", "Perfil de quem será beneficiado, sem nomes."],
      ["Metodologia", "Como o projeto funciona na prática."], ["Etapas e cronograma", "Etapa, início, fim e responsável."],
      ["Recursos necessários", "Pessoas, materiais e custos."], ["Indicadores de resultado", "O que será medido, como e com que frequência."],
    ),
  },
  {
    slug: "protocolo", titulo: "Protocolo institucional", categoria: "Protocolos institucionais",
    conteudo: secoes(
      ["Objetivo", ""], ["Campo de aplicação", "Onde e para quem vale."], ["Responsabilidades", "Quem faz o quê."],
      ["Definições", "Termos e siglas."], ["Descrição do procedimento", "Passo a passo."],
      ["Registros", "O que documentar e onde."], ["Referências", "Normas e publicações usadas."],
      ["Aprovação e revisão", "Responsável técnico, data e próxima revisão."],
    ),
  },
  {
    slug: "fluxo", titulo: "Fluxo operacional", categoria: "Fluxos operacionais",
    conteudo: planilha(["Etapa", "Responsável", "Critério de decisão", "Documentos", "Prazo", "Setores envolvidos"]),
  },
  {
    slug: "produtividade", titulo: "Planilha de produtividade", categoria: "Planilhas",
    conteudo: planilha(["Mês", "Categoria profissional", "Visitas programadas", "Visitas realizadas", "Observações"], 12),
  },
  {
    slug: "prazos", titulo: "Planilha de controle de prazos", categoria: "Planilhas",
    conteudo: planilha(["Atividade", "Responsável", "Início", "Prazo", "Situação", "Observações"], 12),
  },
  {
    slug: "indicadores", titulo: "Planilha de indicadores", categoria: "Planilhas",
    conteudo: planilha(["Indicador", "Mês", "Resultado", "Meta", "Fonte", "Observações"], 12),
  },
  {
    slug: "satisfacao", titulo: "Planilha de satisfação", categoria: "Planilhas",
    conteudo: planilha(["Mês", "Pergunta", "Ótimo", "Bom", "Regular", "Ruim", "Total de respostas"], 12),
  },
  ...MODELOS_PALIATIVOS,
];

export const EM_BRANCO: Record<"texto" | "planilha", { titulo: string; categoria: string; conteudo: Conteudo }> = {
  texto: { titulo: "Novo documento", categoria: "Outros", conteudo: { tipo: "texto", secoes: [{ titulo: "", texto: "" }] } },
  planilha: { titulo: "Nova planilha", categoria: "Planilhas", conteudo: planilha(["Coluna 1", "Coluna 2", "Coluna 3"], 5) },
};
