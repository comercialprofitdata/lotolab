# Plano Mestre LotoLab — Engenharia NASA / MIT / Harvard

**Última atualização:** 07/12/2026  
**Objetivo:** Levar o **LotoLab: Gerador e Loterias** ao topo da Google Play Store Brasil com acesso gratuito, retenção responsável e monetização por anúncios após validar a integração correta para PWA/TWA.  
**Regra de Ouro (Flight Readiness):** nenhuma fase fecha sem passar em teste automatizado (`npm run ci`) + auditoria visual real em Chrome CDP (mobile 390px + desktop 1280px, Dark & Light, `0` erros JS).

---

## FASE 1 — Integridade Total das 5 Loterias + Home Enxuta ("Zero Defeito") ✅
- [x] **5 Loterias ponta a ponta:** Mega-Sena e Lotofácil em destaque no topo + **Quina (01–80)**, **Lotomania (00–99, 50 dez, 0 acertos)** e **Dia de Sorte (01–31 + Mês da Sorte)** no menu *Mais ▾ / Outras loterias*.
- [x] **Ciência Estatística Real (MIT) nas 5 loterias:** Entropia 2D de Shannon, Qui-Quadrado ($\chi^2$), Z-score exato sem reposição, Paridade/Primos e Quadrantes calibrados em `js/app.js`, `js/gastos.js`, `js/simulador-retrospectivo.js` e `js/analisar-numeros.js`.
- [x] **Carteira, WhatsApp, Ritual e Impressão A4/PDF com identidade própria por loteria:** cor, ícone, rótulo, filtro próprio na Carteira e grade real de impressão (`60 / 25 / 80 / 100 / 31`) em `js/carteira-gestao.js`, `js/whatsapp-share.js`, `js/ritual.js` e `js/volante-impressao.js`.
- [x] **Home ultra-enxuta focada em JOGAR:** removido excesso de avisos acima do Hero (`GERAR JOGO` no topo imediato); banners de instalação ocultos no app Android; manchete dinâmica da CAIXA (expansível) + Quiz compacto de 1 pergunta movidos para **abaixo dos sorteios**.
- [x] **Bolão Completo:** regras oficiais CAIXA para as 5 loterias, divisão por cotas e conferência automática de prêmios.

## FASE 2 — App gratuito e monetização por anúncios
- [x] Liberar geração, indicadores, salvamento, fechamentos e bolões sem plano pago ou período de teste.
- [x] Remover a jornada de compra, os paywalls, os códigos promocionais e os limites de plano da interface.
- [x] Manter os dados antigos de assinaturas e o caminho de cancelamento para atender contratos anteriores; não criar novas assinaturas.
- [ ] **Decisão técnica:** escolher formato de anúncios compatível com a PWA servida dentro da TWA. O SDK nativo do AdMob não deve ser adicionado sem validar a integração e a experiência Android.
- [ ] **AdMob/Google:** criar conta, cadastrar app e unidades oficiais; registrar IDs e revisar consentimento, privacidade, Data safety, Advertising ID e declaração de anúncios no Play Console.
- [ ] Testar com unidades de demonstração; só ativar produção após teste em aparelho, atualização da política e nova build assinada se o SDK nativo for necessário.

## FASE 3 — Motor de Retenção: Push REAL em Segundo Plano + Android v10
- [x] **Fluxo e política de Push implementados:** opt-in por categoria e modalidade (Mega-Sena e Lotofácil), resultados oficiais agrupados em um resumo diário e até seis dias por aparelho por semana, com até um conteúdo semanal adicional. O acumulado acompanha o resultado do dia, sem alertas duplicados.
- [ ] **Ativar Push em produção:** executar/atualizar `supabase/schema-push-notifications.sql`, publicar `enviar-push` e `delete-account`, confirmar segredos VAPID e `PUSH_ADMIN_SECRET`, validar uma inscrição de teste com consentimento e só então definir `PUSH_NOTIFICATIONS_ENABLED=true` no GitHub e `pushEnabled: true` em `supabase/config.js`.
- [ ] **Android v10 (`2.4.0`):** ativar `enableNotifications: true` em `android/app/build.gradle` (TWA Notification Delegation), ajustar `In-App Updates` e publicar na Play Store via `npm run play:upload`.

## FASE 4 — Growth Loop & Escala (Harvard)
- [x] Perfil `@lotolab.app`, página ponte `https://loterias.pd.dev.br/baixar.html` e 13 artes + 5 Stories + 5 capas prontas em `marketing/instagram/`.
- [ ] Colocar `baixar.html` na bio do `@lotolab.app`, publicar 3x/semana e conquistar **20–30 avaliações 5★ reais** na Google Play.
- [ ] Ligar **Google Ads (App Campaigns)** somente após Gates 2 e 3 validados, controlando **CAC vs LTV**.

## FASE 5 — Assistente conversacional no WhatsApp (ideia aprovada para descoberta)
- [ ] Desenhar um fluxo que registre jogos e responda dúvidas sobre o próprio app e resultados oficiais, sem prometer previsões ou ganhos.
- [ ] Validar WhatsApp Business Platform/Cloud API, número comercial, webhook seguro, consentimento e custos por conversa/provedor.
- [ ] Definir privacidade, retenção e controles contra mensagens indevidas antes de qualquer piloto.
