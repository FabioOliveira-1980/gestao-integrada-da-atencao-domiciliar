/** Organização do cuidado: o que cada frente pede e os materiais que ajudam. Nada aqui guarda dado de paciente. */
export const FRENTES: { titulo: string; descricao: string; perguntas: string[]; materiais: string[] }[] = [
  {
    titulo: "Identificação de necessidades", descricao: "Reconhecer cedo quem pode se beneficiar, sem depender só do diagnóstico.",
    perguntas: ["O instrumento de identificação foi escolhido e aprovado?", "Está definido quem aplica e em que momento?"], materiais: ["pal-identificacao"],
  },
  {
    titulo: "Avaliação multiprofissional", descricao: "Olhar conjunto para necessidades físicas, emocionais, sociais e espirituais.",
    perguntas: ["Todas as categorias têm espaço para contribuir?", "A avaliação do cuidador faz parte do roteiro?"], materiais: ["pal-avaliacao"],
  },
  {
    titulo: "Plano de cuidados individualizado", descricao: "Um plano único, combinado com a pessoa e a família, com data de revisão.",
    perguntas: ["O plano registra o que é importante para a pessoa?", "A equipe inteira consulta o mesmo plano?"], materiais: ["pal-plano"],
  },
  {
    titulo: "Acompanhamento de sintomas", descricao: "Avaliar, agir e reavaliar, com registro no prontuário.",
    perguntas: ["O serviço definiu qual escala usar?", "Há combinação de quando reavaliar depois de cada ajuste?"], materiais: ["pal-sintomas"],
  },
  {
    titulo: "Apoio a cuidadores e familiares", descricao: "Orientação clara, contato fácil e atenção à sobrecarga e ao luto.",
    perguntas: ["O cuidador sabe para quem ligar, também à noite?", "Existe um caminho de apoio ao luto?"], materiais: ["pal-cuidador"],
  },
  {
    titulo: "Comunicação e decisão compartilhada", descricao: "Conversas preparadas, em linguagem simples, com decisões tomadas em conjunto.",
    perguntas: ["A equipe se alinha antes das reuniões familiares?", "As decisões ficam registradas e acessíveis?"], materiais: ["pal-conversa"],
  },
  {
    titulo: "Planejamento antecipado de cuidados", descricao: "Registrar valores e preferências, que podem mudar a qualquer momento.",
    perguntas: ["A pessoa de confiança está identificada no prontuário?", "Há data para retomar a conversa?"], materiais: ["pal-antecipado"],
  },
  {
    titulo: "Articulação com a rede", descricao: "Saber quem acionar e como, antes de precisar.",
    perguntas: ["Os contatos dos serviços estão atualizados?", "O hospital de referência conhece o plano de cuidados?"], materiais: ["pal-rede", "pal-acao"],
  },
];
