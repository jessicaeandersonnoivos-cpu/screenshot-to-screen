# Hospedagem híbrida — validação em andamento

## Destinos
- Frontend: https://casamentoandersonjessica.vercel.app
- API: https://pixel-perfect-picture-match-112.lovable.app
- Banco, autenticação, regras RLS e credenciais permanecem no Lovable Cloud.
- O webhook existente não muda. Não alterar sua configuração no Mercado Pago.

## Contratos HTTP
Todos possuem OPTIONS. `transparent-config` usa GET; os demais usam POST JSON.
- /api/public/mp/transparent-config
- /api/public/mp/orders
- /api/public/mp/verify
- /api/public/mp/transparent-pix
- /api/public/mp/transparent-card
- /api/public/mp/transparent-recover

CORS permite exclusivamente a origem Vercel acima em chamadas cross-origin. Chamadas locais da mesma origem continuam válidas. CORS e Origin não autenticam convidados. Não há cookies no transporte HTTP de pagamentos.

## Autorização de pagamentos de convidados
Uma prova aleatória de posse de 256 bits é criada no navegador e mantida separada do UUID da intenção. O servidor deriva SHA-256(protocolo + UUID + prova), formatado como UUID compatível com a chave de idempotência existente. Apenas a chave derivada é persistida. Consulta exige UUID + prova + referência; recuperação exige UUID + prova. A prova não é incluída em URL, banco ou logs. Não é credencial administrativa nem token do Mercado Pago.

Não disponibilizar pagamentos históricos através de UUID/referência isolados: eles não possuem essa prova. Histórico, painel e webhook continuam preservados. Limpeza do armazenamento, troca de navegador ou troca de origem perde a capacidade de consulta do convidado; nesses casos, não iniciar outra cobrança antes de conferir o histórico no painel. A confirmação pelo webhook não depende da prova do navegador.

As funções antigas continuam existentes e usam as mesmas operações e validações, incluindo a prova de posse para consultas. Clientes antigos em cache precisam recarregar a página; não haverá fallback inseguro sem autorização.

## Valores e repetição
Preço de presente com giftId vem sempre de gifts. Contribuição livre mantém o valor escolhido, validado e persistido antes da ordem. Mesma intenção mantém a mesma chave no gateway. Dados divergentes são rejeitados. Token de cartão é de uso único; uma repetição não o reenvia. Não há retry automático de POST no navegador. Confirmação financeira continua pela reconciliação existente, nunca pela URL de retorno.

Uma falha ambígua no cartão antes de persistir o vínculo pode exigir conferência e reconciliação assistida; não criar uma nova intenção para contornar uma tentativa pendente. Não confundir ausência de resposta com ausência de cobrança.

## Rate limiting — limitação explícita
Contagem local, janela de 60 segundos: criação 8, consultas 30, configuração HTTP 60. Mapa limitado a 2.000 entradas, sem promessas, filas ou IP persistido no banco. Usa o IP fornecido pela borda Cloudflare; na ausência desse header, compartilha bucket `unknown`. É proteção best-effort por instância, não global: outras instâncias, reinícios e origens distribuídas podem contorná-la. Não substitui um serviço distribuído de proteção contra abuso. Nenhuma garantia de quota global é feita.

## Sequência de publicação
1. Publicar primeiro este projeto Lovable, incluindo as rotas HTTP.
2. Conferir endpoints publicados: configuração, OPTIONS, requisições inválidas, origem recusada, prova inválida e saúde do webhook — sem criar pagamentos.
3. Somente depois configurar Vercel:
   - VITE_API_BASE_URL=https://pixel-perfect-picture-match-112.lovable.app
   - VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY da conexão pública atual.
   - Não enviar chaves administrativas ou credenciais Mercado Pago à Vercel; não excluir variáveis existentes.
4. Adicionar https://casamentoandersonjessica.vercel.app/** em More → Users → Settings → Advanced → Redirect URLs. Preservar entradas atuais. Não há ferramenta de agente que edite essa lista.
5. Validar a saída/frontend e o alvo de hospedagem do TanStack Start na Vercel antes do deploy. O preset atual usa Cloudflare para o servidor; não copiar o pacote de servidor Cloudflare para a Vercel. Esta etapa de empacotamento/hospedagem externa ainda precisa de validação. Não considerar uma importação integral do servidor equivalente a frontend-only.
6. Validar integração no domínio Vercel e login real do painel antes de considerar a mudança concluída.

## Testes sem cobranças reais
- Os testes automatizados substituem a API do Mercado Pago e o banco por simulações locais, mantendo o código de validação e reconciliação sob teste.
- Testes HTTP no ambiente publicado enviam somente GET/OPTIONS, entradas inválidas ou consultas de uma intenção inexistente. Não enviam POST válido de criação de ordens, PIX ou cartões.
- Não pagar QR PIX real, não usar cartão real e não disparar criação com credenciais de produção para testar.
- Para um teste fim a fim financeiro sem cobrança, usar ambiente e contas de teste oficiais Mercado Pago em uma sessão de validação autorizada separadamente. Não alternar os secrets atuais durante esta implementação. Com as credenciais atuais intocadas, aprovação bancária real e entrega real de webhook não são comprovadas pelos testes simulados.

## Pendências
- A tentativa de publicação foi recusada na confirmação. Os novos endpoints não foram publicados: GET /api/public/mp/transparent-config no domínio publicado retornou 404. O webhook existente retornou 200 no GET de saúde.
- Os 41 testes automatizados passaram. Os seis endpoints locais responderam OPTIONS 204; os cinco POSTs rejeitaram entradas inválidas com 400; origem externa foi rejeitada com 403. Configuração local retornou 200.
- Navegador local: lista de presentes, detalhes, validação do formulário e tela de entrada administrativa conferidos. Sessão administrativa autenticada, pagamento bancário real e entrega real de webhook não foram exercitados. A revisão independente automática não está disponível no plano Free deste workspace.
- Autorização do retorno de autenticação na lista externa Vercel.
- Empacotamento e deploy do frontend na Vercel.
- Teste integrado no domínio Vercel, sessão real administrativa e notificação financeira real em ambiente de teste autorizado.
