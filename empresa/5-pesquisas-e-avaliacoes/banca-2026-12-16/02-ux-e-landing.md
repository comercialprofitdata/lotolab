# Usabilidade e landing pages (pesquisador de UX + designer de landing)

## Diagnóstico (no código)
- BUG: /mega-sena/2024/ mostrava o concurso 2024, não o ano (116 páginas de ano sumidas; sitemap duplicado). CORRIGIDO em 16/12 (anos em /<loteria>/ano/<aaaa>/).
- Topo da home vazio até o navegador buscar a CAIXA ("Buscando os resultados…"); Google não vê os números.
- Só tema escuro; títulos condensados em caixa-alta; notas 13px, eixos 11px, botões 36px; bordas com contraste 1,1–1,6:1 (mínimo 3:1). Texto em si bom (7,5–18:1).
- Menu celular: 6 links de 14px rolando de lado sem indicação.
- Globo gira sozinho sem pausa e prende a rolagem no celular (touch-action:none).

## Referências e o que aplicar
- NN/g home: conteúdo real no topo, sem pop-up → resultados prontos no HTML.
- NN/g rolagem: 57% do tempo na 1ª tela, 74% nas 2 primeiras.
- NN/g F e "faro": títulos começam pela palavra-chave; nada de "Saiba tudo".
- NN/g carrossel: o que se mexe sozinho é ignorado → globo parado.
- NN/g menu celular: escondido 44% de uso x visível 89% → 4 itens visíveis + "Mais".
- NN/g cegueira a anúncio: coluna direita ~0,8% dos olhares.
- FlashScore/SofaScore/Placar de Futebol: lista do dia com status (SAIU, HOJE 20h, ACUMULOU), favoritos fixados → "Minhas loterias".
- Met Office: busca + localização + recentes → "Buscar concurso ou cidade", "Ganhadores no seu estado".
- Our World in Data: prévias estáticas → gráfico interativo; fonte e data de atualização em toda página.
- Axis Maps: interação é complemento; legenda visível; toque substitui hover → mapa-múndi plano com continentes clicáveis + lista em texto.
- Weather Channel (web.dev): push no navegador ~1 milhão de inscritos em 3 meses → aviso de resultado pelo site.

## Arquitetura da home
1 cabeçalho (marca, busca, "Abrir o app") · 2 faixa da Virada (1 linha, parada) · 3 RESULTADOS prontos no HTML (destaque + linhas) · 4 Confira seu jogo · 5 anúncio (espaço reservado) · 6 próximos sorteios · 7 mapas Brasil e Mundo (prévia) · 8 curiosidade + quiz · 9 notícias · 10 recordes · 11 instalar o app · 12 rodapé com mapa do site e jogo responsável.
- 1ª tela 360px: cabeçalho 56, Virada 44, título 32, cartão da Mega (bolas 18px, prêmio, acumulou, próximo) + botão 48px + 3 linhas de outras loterias. Sem anúncio.
- 1ª tela 1280px: menu completo; 8 colunas grade de loterias, 4 colunas volante.

## Navegação
Menu: Resultados · Mapas · Mundo · Curiosidades · Notícias · App + busca. Brasil: /loterias/ → /mega-sena/ → /mega-sena/ano/2024/ → /mega-sena/2950/ (não mudar concursos indexados). Página da loteria: Resultado · Conferir · Estatísticas · Por ano · Ganhadores · Regras. Mundo: /mundo/america-do-norte/ → /mundo/estados-unidos/ → /mundo/estados-unidos/powerball/. Mapas: /mapas/sp/campinas/. Notícias: /noticias/2026/12/{titulo}/. App: /app/ e /instalar/. Trilha completa no desktop, "‹ Mega-Sena 2024" no celular.

## Regras de design
Corpo 18px no celular (nunca <16), notas ≥14px, linha 1,5, títulos sem caixa-alta/condensada, zoom 200%. Toque 48×48 com 8px de folga (volante 10 colunas ~30×44). Contraste texto ≥4,5:1 (mirar 7:1), bordas/foco ≥3:1. TEMA CLARO como padrão, segue prefers-color-scheme, botão Claro/Escuro salvo. Nada se mexe sozinho. Anúncio com rótulo "Publicidade", altura reservada, longe do volante, ≤30% da tela, sem pop-up. Resultados no HTML; 1–2 fontes locais.

## Fases
Até 31/12: só correções (bug dos anos, resultados no HTML, letras/botões/bordas, globo parado, menu 4+Mais, textos de link). Jan-mar: tema claro, home nova, hubs, 6 loterias, teste com 5 pessoas 40+; avaliar portal em "/" (mexe no start_url do app). Abr-jun: Notícias, Mundo por continente, Minhas loterias, push no site.

## Métricas
CWV celular: LCP ≤2,5s, INP ≤200ms, CLS ≤0,1. Nenhum alvo <24px, botões principais ≥48px. ESTIMATIVA: ≥40% das visitas à home clicam em resultado; cliques de raiva <2%; ≥2 páginas/visita. Teste com usuários ≥80% de sucesso em 5 tarefas.

## Fontes
nngroup.com (homepage-design-principles, scrolling-and-attention, f-shaped-pattern, information-scent, auto-forwarding, mega-menus-work-well, menu-design, find-navigation-mobile-even-hamburger, mobile-navigation-patterns, mobile-subnavigation, breadcrumbs, banner-blindness-old-and-new-findings, dark-mode, usability-for-senior-citizens, usability-seniors-improvements) · w3.org/WAI/WCAG22 (target-size-minimum, contrast-minimum) · web.dev (accessible-tap-targets, vitals, optimize-lcp, optimize-cls, case-studies/weather-channel) · developer.chrome.com/docs/lighthouse/seo/font-size · betterads.org/standards · support.google.com/adsense/answer/1346295 · flashscore.com · sofascore.com · placardefutebol.com.br · metoffice.gov.uk · ourworldindata.org · axismaps.com/guide. Não abriram: ge.globo, ESPN, weather.com, Climatempo, AccuWeather, BBC, Guardian, IBGE Cidades, Baymard, Material 3.
