import type { DadosFluxo, Etapa } from "./fluxos";

type Passo = [id: string, texto: string, responsavel: string, destino: string | [resposta: string, para: string][], detalhe?: string];

const montar = (slug: string, inicio: string, d: Partial<DadosFluxo> & { titulo: string }, passos: Passo[], fins: Record<string, string>): ModeloFluxo => {
  const vazio = { responsavel: "", prazo: "", detalhe: "" };
  const etapas: Etapa[] = [
    { id: "ini", tipo: "inicio", texto: inicio, ...vazio, saidas: [{ rotulo: "", para: passos[0][0] }] },
    ...passos.map(([id, texto, responsavel, destino, detalhe]): Etapa => ({
      id, tipo: typeof destino === "string" ? "etapa" : "decisao", texto, responsavel, prazo: "", detalhe: detalhe ?? "",
      saidas: typeof destino === "string" ? [{ rotulo: "", para: destino }] : destino.map(([rotulo, para]) => ({ rotulo, para })),
    })),
    ...Object.entries(fins).map(([id, texto]): Etapa => ({ id, tipo: "fim", texto, ...vazio, saidas: [] })),
  ];
  return { slug, dados: {
    objetivo: "", responsavel: "", prazo: "", setores: "", criterios: "", documentos: "", indicadores: "", ...d,
    situacao: "Rascunho", aprovadoPor: "", revisarEm: null, etapas,
  } };
};
export type ModeloFluxo = { slug: string; dados: DadosFluxo };

const EQUIPE = "Equipe multiprofissional", MEDICO = "Médico da equipe", ENF = "Enfermagem", ADM = "Apoio administrativo", COORD = "Coordenação";

/**
 * Pontos de partida para a equipe adaptar. Não trazem prazos nem critérios clínicos:
 * isso vem do protocolo local, e só a aprovação do responsável torna o fluxo vigente.
 */
export const MODELOS_FLUXO: ModeloFluxo[] = [
  montar("admissao", "Solicitação recebida", {
    titulo: "Admissão na Atenção Domiciliar", objetivo: "Padronizar a entrada no serviço, da solicitação ao início do acompanhamento.",
    setores: "Atenção Domiciliar, unidade solicitante, atenção primária, regulação.",
    criterios: "Critérios de elegibilidade da norma vigente e do protocolo local.\nConcordância do usuário ou de seu representante.\nCondições do domicílio e do cuidador.",
    documentos: "Formulário de solicitação.\nRelatório da unidade de origem.\nInstrumento de avaliação da elegibilidade.\nTermo de consentimento.",
    indicadores: "Admissões no mês. Encaminhamentos recebidos. Tempo entre solicitação e avaliação.",
  }, [
    ["rec", "Conferir se a solicitação está completa", ADM, [["Completa", "ava"], ["Incompleta", "dev"]]],
    ["dev", "Pedir os dados que faltam à unidade solicitante", ADM, "rec"],
    ["ava", "Avaliar elegibilidade e complexidade", EQUIPE, "ele", "Use o instrumento de avaliação adotado pelo serviço."],
    ["ele", "É elegível para o serviço?", EQUIPE, [["Sim", "con"], ["Não", "enc"]]],
    ["enc", "Orientar e encaminhar ao serviço adequado da rede", "Serviço social", "f2"],
    ["con", "Usuário ou representante concorda?", ENF, [["Sim", "reg"], ["Não", "enc"]], "Explique como o serviço funciona, os limites e o papel do cuidador."],
    ["reg", "Registrar a admissão e definir a equipe de referência", ADM, "vis"],
    ["vis", "Agendar a primeira visita", ENF, "f1"],
  ], { f1: "Acompanhamento iniciado", f2: "Encaminhado à rede" }),
  montar("elegibilidade", "Caso para avaliação", {
    titulo: "Elegibilidade dos pacientes", objetivo: "Definir se a atenção domiciliar é adequada e em qual modalidade.",
    setores: "Atenção Domiciliar, atenção primária, unidade solicitante.",
    criterios: "Classificação nas modalidades AD1, AD2 ou AD3 pelo instrumento oficial em uso (IAEC-AD), conforme a norma vigente.\nA modalidade AD1 é acompanhada pela atenção primária.",
    documentos: "Relatório clínico da unidade de origem.\nInstrumento de avaliação da elegibilidade e complexidade (IAEC-AD).",
    indicadores: "Avaliações realizadas. Elegíveis e não elegíveis. Motivos de não elegibilidade.",
  }, [
    ["rel", "Analisar o relatório da unidade solicitante", EQUIPE, "ins"],
    ["ins", "Aplicar o instrumento de elegibilidade", EQUIPE, "est"],
    ["est", "O cuidado pode ser feito com segurança no domicílio?", MEDICO, [["Sim", "cas"], ["Não", "man"]]],
    ["man", "Manter no serviço atual e registrar o motivo", EQUIPE, "f3"],
    ["cas", "O domicílio e o cuidador atendem às necessidades?", "Serviço social", [["Sim", "mod"], ["Não", "apo"]]],
    ["apo", "É possível resolver com apoio da rede?", "Serviço social", [["Sim", "mod"], ["Não", "man"]]],
    ["mod", "Qual é a modalidade?", EQUIPE, [["AD1", "aps"], ["AD2 ou AD3", "adm"]]],
    ["aps", "Encaminhar com relatório à atenção primária", ENF, "f2"],
    ["adm", "Seguir para o fluxo de admissão", ENF, "f1"],
  ], { f1: "Elegível ao serviço", f2: "Atenção primária", f3: "Não elegível no momento" }),
  montar("desospitalizacao", "Hospital sinaliza possível alta", {
    titulo: "Desospitalização", objetivo: "Organizar a passagem segura do hospital para o domicílio, sem interromper o cuidado.",
    setores: "Hospital, Atenção Domiciliar, atenção primária, farmácia, transporte sanitário.",
    criterios: "Estabilidade avaliada pela equipe hospitalar e pela equipe da Atenção Domiciliar.\nInsumos, equipamentos e cuidador disponíveis antes da saída.",
    documentos: "Relatório de alta.\nPrescrição.\nLista de insumos e equipamentos.\nOrientações ao cuidador.",
    indicadores: "Desospitalizações no mês. Tempo entre sinalização e saída. Reinternações.",
  }, [
    ["bus", "Discutir o caso com a equipe do hospital", EQUIPE, "ele"],
    ["ele", "É elegível para a Atenção Domiciliar?", EQUIPE, [["Sim", "pla"], ["Não", "dev"]]],
    ["dev", "Registrar o motivo e devolver o parecer ao hospital", EQUIPE, "f2"],
    ["pla", "Planejar a alta com hospital, usuário e família", EQUIPE, "cui"],
    ["cui", "Treinar o cuidador ainda no hospital", ENF, "ins"],
    ["ins", "Insumos e equipamentos estão garantidos?", ADM, [["Sim", "tra"], ["Não", "pro"]]],
    ["pro", "Providenciar o que falta e manter a internação", ADM, "ins"],
    ["tra", "Confirmar data, transporte e relatório de alta", "Hospital", "vis"],
    ["vis", "Realizar a primeira visita", EQUIPE, "f1"],
  ], { f1: "Cuidado em domicílio", f2: "Permanece no hospital" }),
  montar("primeira-visita", "Visita agendada", {
    titulo: "Primeira visita domiciliar", objetivo: "Conhecer a situação no domicílio e combinar o cuidado com o usuário e a família.",
    setores: "Atenção Domiciliar, transporte, atenção primária.",
    criterios: "Segurança da equipe no território.\nCondição do usuário no momento da visita.",
    documentos: "Prontuário.\nFormulário de avaliação multiprofissional.\nTermo de consentimento.\nOrientações e contatos do serviço.",
    indicadores: "Primeiras visitas realizadas. Tempo entre admissão e primeira visita.",
  }, [
    ["con", "Confirmar a visita e as condições de acesso", ADM, "aces"],
    ["aces", "É possível ir ao domicílio com segurança?", COORD, [["Sim", "ava"], ["Não", "rem"]]],
    ["rem", "Remarcar e avisar a família", ADM, "con"],
    ["ava", "Avaliar o usuário, o domicílio e o cuidador", EQUIPE, "int"],
    ["int", "Há situação que exige ação imediata?", EQUIPE, [["Sim", "flu"], ["Não", "ori"]]],
    ["flu", "Seguir o fluxo de intercorrências", EQUIPE, "f2"],
    ["ori", "Orientar sobre cuidados, sinais de alerta e contatos", ENF, "reg"],
    ["reg", "Registrar no prontuário e iniciar o plano terapêutico", EQUIPE, "f1"],
  ], { f1: "Plano terapêutico iniciado", f2: "Fluxo de intercorrências" }),
  montar("plano-terapeutico", "Avaliação inicial concluída", {
    titulo: "Elaboração do plano terapêutico", objetivo: "Construir com o usuário e a família um plano único, com metas, responsáveis e revisão.",
    setores: "Atenção Domiciliar, atenção primária, especialidades de apoio.",
    criterios: "Necessidades identificadas na avaliação multiprofissional.\nPreferências e valores do usuário.",
    documentos: "Avaliação multiprofissional.\nPlano terapêutico.\nRegistro da conversa com usuário e família.",
    indicadores: "Planos terapêuticos elaborados. Planos revisados no prazo.",
  }, [
    ["reu", "Reunir as avaliações de cada profissional", EQUIPE, "pro"],
    ["pro", "Propor metas, ações, frequência e responsáveis", EQUIPE, "com"],
    ["com", "Conversar sobre a proposta com usuário e família", EQUIPE, "aco"],
    ["aco", "Há acordo sobre o plano?", EQUIPE, [["Sim", "reg"], ["Não", "pro"]]],
    ["reg", "Registrar o plano e a data de revisão", ENF, "exe"],
    ["exe", "Executar e acompanhar o plano", EQUIPE, "rev"],
    ["rev", "O que mostra a revisão?", EQUIPE, [["Ajustar o plano", "pro"], ["Manter o plano", "exe"], ["Metas alcançadas", "f1"]]],
  ], { f1: "Seguir para o fluxo de alta" }),
  montar("intercorrencias", "Família ou equipe relata uma mudança", {
    titulo: "Atendimento de intercorrências", objetivo: "Responder a mudanças no estado do usuário com rapidez e segurança.",
    setores: "Atenção Domiciliar, serviço de urgência, hospital de referência.",
    criterios: "Sinais de gravidade definidos no protocolo clínico do serviço.\nPlanejamento de cuidados registrado no prontuário, quando houver.",
    documentos: "Protocolo de intercorrências.\nRegistro do contato.\nRelatório de encaminhamento.",
    indicadores: "Intercorrências no mês. Encaminhamentos à urgência. Internações hospitalares.",
  }, [
    ["rec", "Receber o contato e colher as informações", ENF, "gra"],
    ["gra", "Há sinais de gravidade?", ENF, [["Sim", "urg"], ["Não", "ori"]], "Na dúvida, trate como sinal de gravidade."],
    ["urg", "Acionar o serviço de urgência e orientar a família", ENF, "aco"],
    ["aco", "Enviar informações e acompanhar o desfecho", EQUIPE, "reg"],
    ["ori", "Orientação por telefone é suficiente?", MEDICO, [["Sim", "mon"], ["Não", "vis"]]],
    ["vis", "Realizar visita não programada", EQUIPE, "mel"],
    ["mel", "A situação foi resolvida no domicílio?", EQUIPE, [["Sim", "mon"], ["Não", "urg"]]],
    ["mon", "Combinar novo contato para reavaliar", ENF, "reg"],
    ["reg", "Registrar e rever o plano terapêutico", EQUIPE, "f1"],
  ], { f1: "Intercorrência encerrada" }),
  montar("rede", "Necessidade que o serviço não atende", {
    titulo: "Encaminhamento para rede de saúde", objetivo: "Garantir acesso a outros serviços sem perder o acompanhamento.",
    setores: "Atenção Domiciliar, regulação, atenção primária, atenção especializada, assistência social.",
    criterios: "Necessidade identificada no plano terapêutico.\nFluxos e prioridades da regulação local.",
    documentos: "Formulário de encaminhamento.\nRelatório de referência.\nRelatório de contrarreferência.",
    indicadores: "Encaminhamentos realizados. Encaminhamentos com retorno.",
  }, [
    ["def", "Definir o serviço necessário e a prioridade", EQUIPE, "rel"],
    ["rel", "Preparar relatório e documentos", EQUIPE, "reg"],
    ["reg", "Precisa passar pela regulação?", ADM, [["Sim", "sol"], ["Não", "dir"]]],
    ["sol", "Solicitar vaga e acompanhar a resposta", ADM, "ava"],
    ["dir", "Combinar o atendimento com o serviço", ADM, "ava"],
    ["ava", "Avisar a família sobre data, local e transporte", ADM, "con"],
    ["con", "O atendimento aconteceu?", ENF, [["Sim", "ret"], ["Não", "reg"]]],
    ["ret", "Receber o retorno e atualizar o plano terapêutico", EQUIPE, "f1"],
  ], { f1: "Cuidado articulado" }),
  montar("alta", "Revisão indica possível alta", {
    titulo: "Alta da Atenção Domiciliar", objetivo: "Encerrar o acompanhamento com segurança e continuidade na rede.",
    setores: "Atenção Domiciliar, atenção primária, hospital, ambulatórios.",
    criterios: "Metas do plano terapêutico alcançadas, mudança de perfil ou pedido do usuário, conforme o protocolo local.",
    documentos: "Relatório de alta.\nOrientações por escrito.\nTermo de devolução de equipamentos.",
    indicadores: "Altas no mês, por motivo. Tempo de permanência. Retornos após a alta.",
  }, [
    ["dis", "Discutir a alta em equipe", EQUIPE, "cri"],
    ["cri", "Os critérios de alta foram atendidos?", EQUIPE, [["Sim", "fam"], ["Não", "f2"]]],
    ["fam", "Conversar com usuário e família e tirar dúvidas", EQUIPE, "rel"],
    ["rel", "Preparar relatório e orientações por escrito", EQUIPE, "aps"],
    ["aps", "A unidade de referência confirmou o acompanhamento?", ENF, [["Sim", "equ"], ["Não", "art"]]],
    ["art", "Articular novamente com a rede", "Serviço social", "aps"],
    ["equ", "Recolher equipamentos e registrar a alta", ADM, "f1"],
  ], { f1: "Alta com seguimento na rede", f2: "Acompanhamento mantido" }),
  montar("obito", "Família comunica o óbito", {
    titulo: "Óbito domiciliar", objetivo: "Acolher a família e cumprir as providências legais e institucionais.",
    setores: "Atenção Domiciliar, Serviço de Verificação de Óbito, autoridade policial quando couber, vigilância em saúde.",
    criterios: "A emissão da Declaração de Óbito segue a Resolução CFM nº 1.779/2005, as normas do Ministério da Saúde e o fluxo municipal. Confira o texto vigente antes de aprovar este fluxo.\nMorte violenta ou suspeita segue o caminho da autoridade policial.",
    documentos: "Declaração de Óbito.\nRegistro no prontuário.\nComunicação interna.\nOrientações à família.",
    indicadores: "Óbitos no mês. Óbitos no domicílio. Famílias com contato após o óbito.",
  }, [
    ["aco", "Acolher a família e acionar o médico da equipe", ENF, "sus"],
    ["sus", "Há sinal de morte violenta ou suspeita?", MEDICO, [["Sim", "pol"], ["Não", "ver"]]],
    ["pol", "Preservar o local e acionar a autoridade policial", EQUIPE, "fam"],
    ["ver", "Constatar o óbito e verificar o prontuário", MEDICO, "cau"],
    ["cau", "O médico pode emitir a Declaração de Óbito?", MEDICO, [["Sim", "dec"], ["Não", "svo"]], "Decisão do médico, conforme a norma do CFM e o fluxo municipal."],
    ["dec", "Emitir a Declaração de Óbito", MEDICO, "fam"],
    ["svo", "Seguir o fluxo municipal do Serviço de Verificação de Óbito", MEDICO, "fam"],
    ["fam", "Orientar a família sobre registro e próximos passos", "Serviço social", "reg"],
    ["reg", "Registrar, comunicar os setores e recolher equipamentos", ADM, "lut"],
    ["lut", "Fazer contato de apoio ao luto", "Psicologia", "f1"],
  ], { f1: "Providências concluídas" }),
  montar("paliativos", "Possível necessidade paliativa", {
    titulo: "Atendimento de pacientes em cuidados paliativos", objetivo: "Oferecer cuidado que alivie o sofrimento e respeite os valores do usuário e da família.",
    setores: "Atenção Domiciliar, equipe de cuidados paliativos, atenção primária, hospital de referência.",
    criterios: "Instrumento de identificação adotado pelo serviço.\nAvaliação da equipe.\nValores e preferências do usuário.",
    documentos: "Avaliação multiprofissional.\nPlano de cuidados.\nRegistro de conversas e decisões compartilhadas.\nPlanejamento antecipado de cuidados.",
    indicadores: "Pacientes em cuidados paliativos. Planos de cuidados elaborados. Reuniões familiares realizadas.",
  }, [
    ["ide", "Aplicar o instrumento de identificação", EQUIPE, "nec"],
    ["nec", "Há necessidade de cuidados paliativos?", EQUIPE, [["Sim", "ava"], ["Não", "f2"]]],
    ["ava", "Avaliar sintomas e necessidades físicas, emocionais, sociais e espirituais", EQUIPE, "com"],
    ["com", "Conversar sobre entendimento, valores e preferências", EQUIPE, "pla"],
    ["pla", "Combinar o plano de cuidados e registrar as decisões", EQUIPE, "aco"],
    ["aco", "Acompanhar sintomas e apoiar o cuidador", EQUIPE, "sin"],
    ["sin", "Como está o controle dos sintomas?", EQUIPE, [["Controlados", "fas"], ["Não controlados", "aju"]]],
    ["aju", "Ajustar o cuidado e discutir com a equipe de referência", MEDICO, "aco"],
    ["fas", "O quadro ou as preferências mudaram?", EQUIPE, [["Sim", "com"], ["Não", "aco"], ["Óbito", "lut"]]],
    ["lut", "Seguir o fluxo de óbito e apoiar o luto", EQUIPE, "f1"],
  ], { f1: "Cuidado concluído", f2: "Manter o acompanhamento habitual" }),
];
