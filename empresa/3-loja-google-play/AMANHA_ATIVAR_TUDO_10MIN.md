# Checklist Google Play e monetização — modelo gratuito

**Atualizado em 7 de dezembro de 2026.** Este documento substitui o roteiro
antigo de ativação de assinaturas. O produto agora oferece os recursos
gratuitamente e não deve receber novas vendas, SKUs de assinatura ou cupons VIP.

## Situação no aplicativo

- Geração, indicadores, salvamento, fechamentos e bolões estão disponíveis sem
  plano pago ou período de teste.
- As telas de checkout e paywall não são carregadas.
- O cancelamento de renovações contratadas anteriormente continua acessível
  pelo menu da conta; também pode ser solicitado pelo suporte.
- Desde 08/12/2026 o app exibe um único banner do AdSense no fim da tela Início;
  a declaração de anúncios e a Segurança dos dados foram atualizadas na Play Console.

## Próximos passos externos

1. **Não criar assinaturas** nem seguir instruções antigas de Google Play
   Billing, PIX, cupons ou ativação de caixa.
2. Decidir a integração de anúncios para a arquitetura atual: o app Android é
   uma Trusted Web Activity que carrega o site. Não adicionar o SDK nativo do
   AdMob sem validar como os anúncios serão exibidos dentro da TWA.
3. Depois da decisão, cadastrar o app/unidades no AdMob ou plataforma escolhida
   e fornecer os IDs oficiais para a integração. Nunca usar IDs de teste em
   produção.
4. Antes de publicar anúncios, atualizar política de privacidade, consentimento
   aplicável, Data safety, Advertising ID e a declaração "Contém anúncios" no
   Play Console.
5. Testar a experiência em Android real, incluindo inicialização, navegação,
   geração, carteira, bolão e retorno offline; publicar somente após os testes.

Consulte [PLAY_STORE_COMPLIANCE.md](./PLAY_STORE_COMPLIANCE.md) para a lista
detalhada de conformidade e [PLANO_MESTRE_PRODUTO_E_MARKETING.md](./PLANO_MESTRE_PRODUTO_E_MARKETING.md)
para o plano técnico, incluindo a descoberta do assistente pelo WhatsApp.
