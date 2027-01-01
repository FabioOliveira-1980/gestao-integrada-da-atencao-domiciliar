# Como publicar o GESTÃO AD

Para usar só em um computador, nada disto é preciso: siga o `README.md`. Este guia é para quem vai colocar o sistema em um servidor, para a equipe acessar de outros lugares. É um trabalho para alguém com prática em informática.

## Antes de publicar: decisões da instituição

- [ ] Autorização da instituição e consulta ao encarregado de proteção de dados (LGPD). O sistema guarda dados da equipe, mesmo sem ter pacientes.
- [ ] Quem paga e responde pelo servidor e pelo endereço (domínio).
- [ ] Quem é o administrador do sistema e quem o substitui.
- [ ] Quem baixa a cópia de segurança uma vez por mês e onde ela fica guardada.
- [ ] Por quanto tempo guardar os dados de quem sai da equipe. O sistema não apaga nada sozinho.
- [ ] Revisão do texto da página "Privacidade e uso dos dados".

## Publicar em um servidor com Docker

O servidor precisa de Docker, das portas 80 e 443 abertas e do domínio apontando para ele.

1. Copie a pasta `sistema` para o servidor, sem as pastas `.dados`, `.next` e `node_modules`.
2. Copie `.env.example` para `.env` e preencha todos os campos obrigatórios.
3. Execute `docker compose up -d --build`. O endereço seguro (HTTPS) é criado sozinho.
4. Abra o endereço. Na tela de primeiro acesso, crie o administrador ou restaure uma cópia de segurança, usando o `CODIGO_INSTALACAO`.

Para atualizar: baixe uma cópia de segurança, troque os arquivos e repita o passo 3. As tabelas são atualizadas sozinhas.

## Publicar em outra hospedagem

Serve qualquer uma com Node.js 24 e PostgreSQL 17, ou mais novos.

1. Defina `DATABASE_URL`, `CODIGO_INSTALACAO` e, para a cópia automática, `BACKUP_DIR` e `BACKUP_SENHA`.
2. Execute `npm ci`, `npm run build`, `npm run db:migrar` e `npm start`.
3. Use HTTPS: sem ele, ninguém consegue entrar.
4. O servidor da frente precisa anotar o endereço de quem acessa em `X-Forwarded-For`. O freio contra tentativas de senha depende disso.
5. Use um só processo do sistema. O endereço `/saude` responde `ok` quando sistema e banco funcionam.

## Cópia de segurança

- **Baixada:** em Configurações, Cópias e IA. É protegida pela senha escolhida na hora.
- **Automática:** uma por dia, com as 30 mais recentes. Em servidor, precisa de `BACKUP_DIR` e `BACKUP_SENHA`; neste computador fica em `.dados/copias/automaticas-principal`, sem senha.
- **Restaurar:** só em sistema vazio, na tela de primeiro acesso. Em um computador com problema, feche o sistema, mude o nome da pasta `.dados/principal` e abra de novo.
- Faça um ensaio de restauração a cada seis meses. Cópia nunca testada não é garantia.

## Assistente de escrita com IA

Vem desligado. Para usar:

1. Crie uma conta da instituição em https://platform.claude.com, coloque crédito, defina um limite de gasto e gere uma chave. O uso é pago.
2. Coloque a chave em `ANTHROPIC_API_KEY`, no arquivo `.env` do servidor. Neste computador, no arquivo `.env.local` da pasta `sistema`. Nunca envie a chave por e-mail ou mensagem.
3. Reabra o sistema e ligue em Configurações, Cópias e IA.

O texto colado vai para um serviço fora do Brasil e fica guardado lá por até 30 dias. Confirme as condições atuais no site do serviço e com o encarregado de proteção de dados.

## O que já foi ensaiado e o que falta

Ensaiado em 01/01/2027, em um computador com Windows: modo de produção, PostgreSQL, dependências de servidor, criação das tabelas, restauração de cópia, todas as telas e arquivos.

Ainda não testado: `Dockerfile` e `docker-compose.yml` (não havia Docker), HTTPS em domínio real e o serviço de IA verdadeiro, que foi simulado. Faça um teste com dados fictícios antes de liberar para a equipe.
