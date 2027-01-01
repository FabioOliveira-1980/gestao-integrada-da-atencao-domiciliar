# GESTÃO AD

Gestão Integrada da Atenção Domiciliar: sistema interno, com login, para equipe e gestão. Não guarda dados de pacientes.

## Usar neste computador

1. Nesta pasta, execute `npm run dev`.
2. Abra http://localhost:3001.
3. Na primeira vez, crie a conta do administrador.

Os dados ficam em `.dados/principal` (PostgreSQL embutido, PGlite). Abra apenas uma cópia do sistema por vez: dois processos no mesmo banco podem corrompê-lo. Para guardar os dados, use Configurações, Cópias e IA. O sistema também faz uma cópia por dia em `.dados/copias/automaticas-principal`. Cópias feitas antes de mudanças de estrutura ficam em `.dados/copias`.

## Comandos

| Comando | Para quê |
|---|---|
| `npm run dev` | Abre o sistema |
| `npm run dev:teste` | Abre na porta 3100 com banco separado (`.dados/teste`) |
| `npm test` | Testes automáticos |
| `npm run typecheck` e `npm run lint` | Verificação do código |
| `npm run db:gerar` | Cria a migração após mudar `src/db/schema.ts` |
| `npm run db:migrar` | Aplica as migrações em produção |

## Publicar

Veja `PUBLICACAO.md`: servidor, cópia de segurança, assistente de escrita e o que ainda falta testar.

## Organização

- `src/lib/permissoes.ts`: o que cada perfil pode ver, editar e excluir.
- `src/lib/modulos.ts`: módulos do menu.
- `src/lib/cadastros.ts`: descrição dos cadastros da equipe e das demandas judiciais. Listas, fichas, formulários e validação são montados a partir dela; campo novo exige também coluna em `src/db/schema.ts` e migração.
- `src/lib/indicadores.ts`: meses, soma das unidades, metas, comparação e regras dos alertas (prazo no dia 10, variação de 30%).
- `src/servicos/indicadores.ts`: lançamento dos totais e lista de alertas do Painel.
- `src/componentes/grafico.tsx`: gráfico de colunas ou linha, sem biblioteca externa.
- `src/lib/fluxos.ts`: regras dos fluxos (o que falta no desenho, numeração do passo a passo).
- `src/lib/desenho-fluxo.ts`: posiciona caixas e setas sozinho. O mesmo desenho vale para tela, PDF e imagem.
- `src/lib/modelos-fluxos.ts`: os dez fluxos iniciais, sempre criados como Rascunho.
- `src/lib/projetos.ts` e `src/servicos/projetos.ts`: projetos com etapas e cronograma. A coluna `area` separa os de cuidados paliativos dos da atenção domiciliar (`AREAS_PROJETO`); as telas são as mesmas, em `src/componentes/telas-projeto.tsx`.
- `src/lib/planos.ts` e `src/servicos/planos.ts`: planos de ação 5W2H, modelos e soma dos custos.
- `src/servicos/tarefas.ts`: quadro de acompanhamento, com etapas de projetos e ações de planos Em andamento.
- `src/lib/educacao.ts` e `src/servicos/educacao.ts`: presença, avaliação, resumo do ano, calendário, listas de presença e atas.
- `src/lib/paliativos.ts`: as oito frentes da organização do cuidado e os materiais de cada uma.
- `src/componentes/editor.tsx`: base dos editores (salvar, aviso de alteração pendente, conflito de versão).
- `src/lib/identificadores.ts`: recusa número de processo, CPF e Cartão do SUS em texto livre.
- `src/lib/modelos.ts`: modelos prontos da biblioteca.
- `src/servicos/exportar.ts`: gera PDF (pdfmake), DOCX (docx) e XLSX (write-excel-file).
- `src/servicos/busca.ts`: busca geral, feita sobre as listas de cada módulo e com as mesmas permissões.
- `src/servicos/backup.ts` e `backup-automatico.ts`: cópia, restauração e cópia diária. Tabela nova precisa entrar em `TABELAS_DA_COPIA`.
- `src/lib/ia.ts` e `src/servicos/ia.ts`: assistente de escrita, desligado por padrão.
- `src/proxy.ts`, `src/lib/limite.ts` e `src/lib/origem.ts`: proteção das páginas, freio de tentativas e recusa de pedidos de outros sites.
- `src/servicos/`: regras de negócio, cobertas por `testes/`.
- `src/app/acoes.ts`: ações dos formulários. Toda ação e toda tela chamam `exigirPermissao`.
- `drizzle/`: migrações. A tabela de auditoria tem trava no banco contra edição e exclusão.
