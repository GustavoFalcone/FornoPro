# Forno Pro

Projeto independente, sem dependência do checkout ou da landing page. Node 24.16+, npm ci, npm run dev. Acesse http://127.0.0.1:5193. Sem login, o modo de desenvolvimento mantém a biblioteca de demonstração no IndexedDB do navegador. Em Minha pizzaria, entre ou crie uma conta para gravar no servidor. Dados do modo local não são misturados com os de uma conta.

## Vercel (produção)

Publique a raiz deste repositório como Vite, com a pasta api/ no mesmo nível de src/. A função api/[route].js atende login, cadastro, sessão, saída, leitura e gravação. Não exponha o servidor de desenvolvimento. O build de produção da Vercel usa PostgreSQL via TLS, não o arquivo SQLite local.

1. Conecte um PostgreSQL exclusivo do Forno Pro ao ambiente Production. O servidor usa DATABASE_URL_POOLED, DATABASE_URL ou POSTGRES_URL (nessa ordem) no formato postgres:// ou postgresql://. A conta do banco precisa criar o esquema forno na primeira execução. Não use prefixo VITE_ nem grave as credenciais no Git.
2. Para outro domínio, configure APP_ORIGIN com a origem pública HTTPS sem barra final. Por padrão o app aceita POST de https://forno-pro.vercel.app. Publique novamente após alterar as variáveis.
3. Com a mesma conexão privada em um terminal confiável, execute node scripts/invite.mjs email-do-comprador para emitir um convite individual de sete dias. O comando local de server.mjs não gera convites para a Vercel. Não compartilhe a URL do banco ou o convite no repositório.
4. Sem sessão, GET /api/session confirma apenas que a função está ativa. A entrada e a leitura de registros precisam do banco. O acesso em produção permanece restrito e não há conversão automática de fichas locais em contas comerciais.

## Alternativa: servidor Node com disco persistente

Use npm run build e npm start em um servidor Node de instância única atrás de HTTPS. Nunca exponha vite dev/preview. Não basta hospedar dist em um serviço estático. Defina no ambiente do processo (não em variáveis VITE_):

- APP_ORIGIN: origem pública HTTPS exata, sem barra final, obrigatória. Encaminhe os caminhos /api/ e os arquivos para a mesma origem.
- HOST e PORT: por padrão 127.0.0.1 e 3000. Configure o proxy para aceitar até 6 MB por registro. Use limites por IP no proxy.
- FORNO_DATA: diretório privado, persistente e gravável fora da pasta servida. Por padrão .forno-pro no perfil do usuário do sistema. Configure backup consistente do SQLite em WAL e teste a restauração. Não use disco efêmero.

Em produção só há cadastro por convite. Após verificar o pagamento externamente, o operador pode executar no servidor, usando o mesmo FORNO_DATA: node server.mjs invite email-do-comprador. Envie o código somente ao comprador pelo e-mail correspondente. Validade: sete dias; consumido ao criar a conta. Não há envio automático. Para o gateway futuro, chame issueInvite(email) no servidor somente depois de validar assinatura do evento, produto, pagamento confirmado e unicidade do pedido. Ainda dependem de configuração: provedor, segredo, política de reembolso/revogação, entrega do convite e recuperação de senha. Nenhum webhook foi simulado.

Sessão: cookie HttpOnly por 30 dias. Os registros são isolados por conta e têm controle de versão. Reabra a página para ver alterações feitas em outro aparelho. Se houver conflito, exporte a edição desejada antes de recarregar. Não há edição colaborativa em tempo real. O navegador precisa de conexão ao servidor para salvar na conta.

## Verificação local

Execute node avaliacao/vercel.mjs para testar a API da Vercel em PostgreSQL temporário (PGlite), sem acessar o banco real. Verifica convites, sessões, isolamento, revisões e paginação de bibliotecas grandes.

Com Edge e Playwright instalados no ambiente de desenvolvimento, execute node qa.cjs, node avaliacao/fluxos.cjs e node avaliacao/test-server.mjs. Este último usa a porta 5294 e banco temporário. Os exemplos de preços são ilustrativos e devem ser ajustados. A ilustração de montagem representa distribuição e ordem, não o peso exato. Ingredientes criados manualmente usam uma inicial. Para usar sua marca, abra Minha pizzaria, envie um logo e escolha a cor do PDF.
