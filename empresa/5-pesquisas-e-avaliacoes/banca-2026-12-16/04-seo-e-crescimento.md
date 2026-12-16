# SEO e crescimento (SEO de portais de dados + growth social)

## Diagnóstico (no ar, 16/12)
- Bug dos anos (CORRIGIDO em 16/12; ainda não publicado no momento deste registro).
- Lotofácil, Quina, Lotomania, Dia de Sorte davam 404: dados só no PC (resolvido com o commit dos dados em 16/12).
- Concurso raso (~250 palavras, sem og:image, sem lastmod no sitemap); Mega 3077 mostra "Time do coração: ." vazio.
- Raiz "/" ainda é o app antigo; o portal está em /app-de-loterias/.

## O que construir
1. Anos em /{loteria}/ano/{aaaa}/ (feito).
2. Imagem 1200×675 por concurso + max-image-preview:large (Discover e prévia do WhatsApp; reaproveitar o cartão de compartilhar).
3. Concurso único, tudo do dado da CAIXA: prazo de resgate (90 dias), atraso e frequência de cada dezena até aquele concurso, soma/pares/sequências x histórico, cidades e estados com link ao mapa, acúmulos seguidos e estimativa do próximo, "neste dia em outros anos", conferidor já preenchido. (Política "scaled content abuse".)
4. Publicar em ondas, 1 loteria por semana, olhando o Search Console.
5. /sobre/ (quem faz, como o robô trabalha, de onde vem o dado) + marcação WebSite com nome "LotoLab".
6. /dados/ com CSV aberto e marcação Dataset (licença dos dados da CAIXA NÃO CONFERIDO).
7. Sitemap com lastmod verdadeiro.
8. Robô ~21h40 e ~11h40 (longe da hora cheia; GitHub atrasa agendamentos). Mega: ter/qui 21h, dom 11h (página da CAIXA).

Endereços: / portal · /resultados/{aaaa-mm-dd}/ · /{loteria}/ · /{loteria}/{n}/ · /{loteria}/ano/{aaaa}/ · /{loteria}/dezena/{nn}/ · /{loteria}/como-jogar/ · /mega-da-virada/ (+ /mega-da-virada/2025/) · /dupla-de-pascoa/ · /quina-de-sao-joao/ · /lotofacil-da-independencia/ · /mapa/{uf}/{cidade}/ (só com ganhador) · /mundo/{pais}/ · /curiosidades/{slug}/ · /dados/ · /sobre/ · /anuncie/ · /app/
Marcações: Breadcrumb ok; FAQ desligado pelo Google em maio/2026; Event virtual não aceito.

## Calendário
Diário: página + cartão após cada sorteio. Mega da Virada 2026: concurso 3100, 01/01/2027 11h, apostas até 22h de 31/12 (trechos da CAIXA via busca). Dupla de Páscoa 2027, Quina de São João 2027, Lotofácil da Independência 2027: NÃO CONFERIDO. Regra: cada data num arquivo com link da fonte; sem fonte, "data ainda não divulgada pela CAIXA".

## Domínio (registro.br, 16/12)
lotolab.com.br registrado por terceiro desde 09/04/2025, estacionado, vence 29/12/2026 · lotolab.net.br livre · lotolab.com registrado desde 2017 · lotolab.app NÃO CONFERIDO · marca INPI NÃO CONFERIDO. Google: palavra no domínio quase não pesa; mudança exige 301 por 1 ano (Cloudflare na frente) e nova versão do app. Recomendação: nada antes da Virada; decidir em jan, migrar em fev.

## Redes
1 Canal do WhatsApp (robô gera cartão + texto; dono toca compartilhar, ~2 min/dia; API NÃO CONFERIDO). 2 Instagram (scripts de arte já existem). 3 Shorts/TikTok (restrições possíveis). Todo cartão: 18+, fonte CAIXA, sem palpite.

## Metas (ESTIMATIVA)
Técnicas: zero URL duplicada; ≥70% indexadas em 60 dias. Dez/jan: 2–10 mil visitas. Jan-mar: 100–500 cliques Google/dia; canal 500–2 mil. Abr-jun: 500–1.500 cliques/dia.

## Não fazer
17 mil páginas de uma vez; notícia por IA sem revisão; página de cidade sem ganhador; caça-clique ou "números quentes"; link de aposta; mudar domínio ou "/" antes de 02/01/2027.

## Fontes
developers.google.com/search/docs (creating-helpful-content, spam-policies, using-gen-ai-content, google-discover, structured-data/dataset, faqpage, event, breadcrumb, site-names, seo-starter-guide, site-move-with-url-changes, build-sitemap) · support.google.com/publisherpolicies/answer/10437963 · loterias.caixa.gov.br/Paginas/Mega-Sena.aspx · caixanoticias (Virada 2026 bolão, Dupla de Páscoa 2026, Quina de São João 2026) · docs.github.com schedule · whatsapp.com/legal/channels-guidelines · rdap.registro.br
