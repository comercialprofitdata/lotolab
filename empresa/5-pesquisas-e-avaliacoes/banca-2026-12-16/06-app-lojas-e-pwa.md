# App como extensão do site (engenheiro PWA/TWA/Capacitor + publicação Apple/Google)

## Diagnóstico
- Android: TWA br.dev.pd.meuvolante, targetSdk 36 (atende regra da Play de 31/08/2026).
- Do PORTAL não dá para instalar o app: `casca` não põe `<link rel="manifest">`, apple-touch-icon nem service worker.
- iPhone: produto não existe; web push só com o site instalado na Tela de Início (iOS 16.4+).
- Sobras: APK solto `download/MeuVolantePRO.apk` (v2.0.0, mesmo pacote); `io.github.vitoriobergamobrazil.twa` ainda em `.well-known/assetlinks.json` (fere a regra de zero vínculo).

## O que fazer
1. Manifest + apple-touch-icon em todas as páginas do portal (critério: HTTPS, nome, ícones 192/512, start_url, display).
2. Página /instalar/ com fotos reais: Android → botão da Play primeiro; iPhone → Safari › Compartilhar › Adicionar à Tela de Início › "Abrir como app web" ligado; depois abrir pelo ícone e tocar "Me avisar". (Posição do botão Compartilhar no iOS 26: NÃO CONFERIDO.)
3. Só uma faixa pequena, nunca tela cheia (Google penaliza intersticial). Mostrar a partir da 2ª página ou após "Conferir"; esconder se instalado (standalone + getInstalledRelatedApps). `baixar.html`: trocar redirecionamento automático para `market://` por botão.
4. sw.js `notificationclick` deve abrir a página do resultado; manifest com `screenshots`, `description` nova, `shortcuts` (Resultado de hoje, Conferir, Virada); nunca mudar `id` nem pacote; `js/instalar.js` não reconhece iPad (iPadOS se diz Mac).
5. ASO Play: título ≤30 sem emoji/#1/grátis — sugestão "LotoLab: Resultados Loterias"; sem "Mega-Sena"/"CAIXA" no nome; tirar "Pix" da descrição curta; capturas novas; botão "Avaliar" que abre a loja; nada em troca de nota.
6. Play permite resultados, estatísticas, conferência; proíbe chamada para apostar e gerir apostas/depósitos; app que acompanha loteria não pode exibir anúncio de jogo de azar. AdSense dentro da TWA é permitido.
7. Limpeza: remover APK e `js/migrar-app.js`; tirar o app antigo do assetlinks; corrigir PLAY_STORE_COMPLIANCE.md (diz "não contém anúncios", mas há banner desde 08/12 → declarar "Sim").
8. Apple via Capacitor (não wrapper simples nem PWABuilder): US$ 99/ano (R$ NÃO CONFERIDO); inscrever como organização (VBJ Soluções) com D-U-N-S grátis; build na nuvem (GitHub Actions macOS grátis em repo público; Codemagic 250 min/mês grátis; Ionic Appflow não aceita clientes novos desde 11/02/2025 e acaba 31/12/2027); teste no TestFlight. Contra a recusa 4.2/4.2.2: arquivos dentro do app (server.url remoto "não é para produção"), offline com últimos resultados, push nativo APNs (2º caminho no Supabase), widget WidgetKit, Universal Links. 4.8: login Google/Facebook exige "Entrar com a Apple"; login Google fora da WebView. 5.1.1: privacidade e exclusão de conta no app. 5.3: deixar claro que não vende aposta. Anúncio no iPhone só via "WebView API for Ads"; 1ª versão sem anúncio.

## Fases
Até 31/12: itens 1, 2, 3, 4, 7 + textos/capturas da Play; pedir D-U-N-S; nada de AAB novo nem App Store antes da Virada. Jan–mar: AAB v11; teste A/B de ícone; conta Apple, Capacitor na nuvem, TestFlight, APNs, "Entrar com a Apple". Abr–jun: widget, Universal Links, envio à App Store; depois Smart App Banner (`apple-itunes-app`).

## Métricas
Eventos já existem: `tocou_instalar`, `instalou_app`, `abriu_app`. 31/12: 100% das páginas instaláveis; ≥2% dos visitantes no celular tocam na faixa (estim.); ≥10% de quem instalou ativa aviso (estim.). Mar/27: nota ≥4,3 com 20+ avaliações. Jun/27: Apple aprovada em ≤2 envios; ≥25% das instalações do iPhone (estim.). Decisão em março sobre pagar a Apple.

## Fontes
developer.apple.com (app-store/review/guidelines atualizada 16/10/2026; programs; programs/enroll; support/purchase-activation; user-privacy-and-data-use; age-ratings) · capacitorjs.com/docs (environment-setup, config) · codemagic.io/pricing · docs.github.com billing actions · ionic.io/blog/?p=6282 · webkit.org/blog/13878 e 16993 · web.dev (install-criteria, customize-install) · developer.chrome.com get-installed-related-apps · developers.google.com avoid-intrusive-interstitials · support.google.com/googleplay/android-developer/answer/{9877032, 9898842, 13393723, 9899034, 9898684} · developer.android.com (in-app-review, target-sdk, developer-verification) · admanager/answer/6310245 · adsense/answer/48182 · developers.google.com/identity oauth2 policies
