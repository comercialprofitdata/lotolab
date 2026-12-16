# Arquitetura e medição (arquiteto web estático + analista GA4/Clarity)

## Diagnóstico
- No ar só a Mega (3.130 páginas). Tudo gerado: 18.546 arquivos, 122 MB, ~6,6 KB/página; Mega leva 2 s no GitHub. 50 mil páginas não é gargalo.
- Gargalos: (1) robô "2x/noite" roda 1x/dia com 8–19h de atraso (05–16/12 começou entre 09:16 e 20:45 UTC); (2) etapa "Build lottery pages" com continue-on-error → se falhar, publica sem as páginas (404 em massa); (3) service worker muda a cada publicação: ~2,2 MB rebaixados por usuário e cache de páginas sem limite; (4) gerador em 1 arquivo de 922 linhas com JS embutido; (5) portal quase não mede (4 eventos soltos).

## O que construir
1. Robô com horário garantido: agendador do Supabase (migration 20261214210000_agenda_avisos.sql) aciona a publicação ~22h30 e 23h30 nos dias de sorteio.
2. Trava de publicação: tirar continue-on-error; conferir ≥95% das páginas da publicação anterior e status.json; se falhar, não publica (Pages mantém a anterior) e abre Issue.
3. Guardar os dados de volta no git após atualizar.
4. Versão do app por hash de conteúdo; cache de páginas limitado a 50.
5. Gerador em módulos (fontes/, dados/, calculos/, templates/, paginas/, saida/); tabela única de loterias; JS das páginas em site/*.js; sitemap índice com lastmod real.
6. Testes em 3 camadas: node --test + contrato de dados + páginas-modelo; verificador de links internos; Playwright celular em 8 tipos de página.
7. Velocidade: fontes locais; altura reservada do anúncio; globo desenhado na geração (sem d3 externo); web-vitals (~3 KB) → GA4.
8. Mapas: d3-geo + topojson + malhas IBGE por estado (Brasil inteiro 1,43 MB / 413 KB gz; SP 136 KB / 40 KB gz), carregar só o estado clicado. Leaflet (BSD-2) / MapLibre (BSD-3) + OpenFreeMap só se precisar de ruas. Nunca tiles do OSM.
9. Página de cidade só com dado: 2.116 cidades com ganhador na faixa principal (709 com 3+), de 5.571 municípios.
10. Hospedagem: Pages até 31/12 (1 GB; 50 mil páginas ~330 MB estim.); jan/fev Cloudflare Workers pago US$ 5/mês (100 mil arquivos; estáticos grátis). Plano grátis Cloudflare NÃO serve (20 mil arquivos). Pages "não é para negócio".
11. Monitoramento: UptimeRobot grátis (50 monitores, 5 min, palavra-chave); vigiar home, portal, /mega-sena/, service worker e .well-known/assetlinks.json; status.json com último concurso; `erro_js` no GA4.

## Medição GA4
| Evento | Parâmetros |
|---|---|
| ver_resultado | loteria, concurso, origem |
| conferir_jogo ★ | loteria, acertos, origem (junta os 3 atuais) |
| clicar_mapa | nivel, uf, loteria, medida |
| abrir_pais | pais, origem |
| instalar_app ★ | etapa, plataforma |
| view_promotion / select_promotion ★ | promotion_id, creative_name, creative_slot (anúncio de lotérica) |
| share ★ | method, content_type, item_id (substitui compartilhou_resultado) |
| outros | ativar_aviso ★, terminar_quiz, erro_js, web_vital |
content_group: concurso, ano, loteria, mapa, mundo, quiz, app. Dimensões: loteria, origem, uf, pais, etapa, nivel. Função única de medição com lista fechada + teste. Funis: F1 Google→concurso→conferir→instalar→aviso; F2 Virada→conferir→compartilhar; F3 anúncio visto→clicado. Painel de 5 números (visitantes, Google, jogos conferidos, instalações, receita) no Looker Studio, PDF por e-mail toda segunda; plano B: rotina lendo a API do GA4.

## Fases
Até 31/12 (congelar infra): trava de publicação; verificador de links; dados das loterias; gatilho Supabase; UptimeRobot; eventos conferir_jogo, share, instalar_app + content_group; Looker com 5 números. Jan–mar: módulos + Playwright; hash no SW; Cloudflare Workers (ensaio em subdomínio); 6 loterias; lastmod; web-vitals. Abr–jun: ~2,1 mil páginas de cidade; anúncio de lotérica medido; painel automático; limite de peso.

## Metas
Resultado ≤2h após a CAIXA em 95% (hoje 8–19h, medido); nenhuma publicação com queda >5% de páginas; CWV p75 LCP ≤2,5 s, INP ≤200 ms, CLS ≤0,1; uptime ≥99,5%; 18,5 mil páginas em jan, ~30 mil em jun (estim.); banda <70 GB/mês até migrar (estim.).

## Não fazer
Migrar hospedagem ou mexer no SW antes de 01/01; plano grátis Cloudflare; páginas de cidade vazias; depender do agendador do GitHub; confiar só no espelho; tiles OSM; malha nacional inteira; mandar ao GA4 e-mail, dezenas ou IDs. Clique dentro do AdSense não é medível (só anúncios próprios).

## Fontes
docs.github.com (pages limits, events-that-trigger-workflows, actions limits) · developers.cloudflare.com (pages limits, workers limits, static-assets billing, pricing) · web.dev/articles/vitals · github.com/GoogleChrome/web-vitals · servicodados.ibge.gov.br malhas e localidades · operations.osmfoundation.org/policies/tiles · openfreemap.org · Leaflet LICENSE · maplibre-gl-js · playwright.dev/docs/ci-intro · uptimerobot.com/pricing · support.google.com/analytics/answer/{9267744, 10075209} · GA4 events reference · GA4 Data API quotas · Looker Studio schedule delivery · build-sitemap · spam-policies
