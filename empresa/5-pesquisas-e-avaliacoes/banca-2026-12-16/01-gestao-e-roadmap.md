# Gestão e roadmap (diretor de produto de mídia + consultor de empresa de 1 pessoa)

## Diagnóstico
- Técnica boa (dados 70), gestão fraca (42): nome trocado 3 vezes (Meu Volante PRO, LotoPRO, LotoLab), 3 planos contraditórios (PLANO_MESTRE com AdMob/Google Ads; Plano v2 com PRO pago em fev; Visão 16/12 sem cobrança), 7 projetos ProfitData para 1 pessoa.
- Audiência real de partida: 119 usuários no site de 01 a 14/12 (GA4); app: 341 aparelhos de 02/11 a 08/12, 77% usaram 1 dia só. Próxima fase = trazer visitantes, não criar funções.
- As duas receitas dependem de terceiros (AdSense em análise; regras CAIXA para lotéricas).

## O que fazer (cada item é base do seguinte)
1. Um plano só (v3); mover PLANO_MESTRE e v2 para 9-arquivo-antigo.
2. Robô confiável antes de mais páginas (publica todo dia, testa, avisa falha, mostra fonte e hora da coleta).
3. Página de concurso boa antes de muitas páginas; depois as 6 loterias que faltam.
4. Letra e botões maiores, início mais curto.
5. Divulgação semanal (Search Console, cartão no WhatsApp, Instagram). Corrigir GABARITO-POSTS-RESULTADOS.md ("jogos calibrados com matemática", "SAIU O PRÊMIO!" ferem as regras).
6. Receita: AdSense quando aprovado; lotéricas: só conversar com 5 em jan-mar; PRO congelado.
7. App: Play já existe; iPhone via PWA (push desde iOS 16.4 só instalado); App Store só abr-jun e se passar nos critérios (regra 4.2, US$ 99/ano).

## Estrutura de empresa que falta
| Pasta | Arquivo | Conteúdo |
|---|---|---|
| empresa/ | PAINEL.md | meta da fase, 5 números da semana, 3 prioridades |
| 2-historico-e-decisoes | DECISOES.md | data, decisão, por quê, quando revisar |
| 7-controles | CUSTOS.md, ACESSOS.md (sem senha), PENDENCIAS.md, RISCOS.md, IDEIAS.md | controles |
| 8-publicacao | MODELO_RESULTADO, MODELO_CURIOSIDADE, MODELO_NOTICIA, CALENDARIO | fonte, data, "+18, sem vínculo com a CAIXA", palavras proibidas |
| marketing/brand | BRANDBOOK.md | posicionamento de portal, tom de voz, cor de cada loteria, rodapé padrão |

Rotina do dono, 30 min toda segunda (Claude prepara resumo no domingo): 5 min números; 10 min aprovar prévias; 10 min escolher até 3 prioridades; 5 min anotar decisões. 1ª segunda do mês +30 min: custos, riscos, parar/continuar.

## Fases e metas (ESTIMATIVAS)
- Dez/26: Virada sem erro; resultado no ar até 2h após a CAIXA; ~1.000 usuários no mês.
- Jan-mar/27: 3.000+ páginas indexadas; 3.000 cliques Google/mês em março; 15% voltam em 30 dias; RPM real medido; 5 lotéricas ouvidas.
- Abr-jun/27: 10.000 usuários/mês; receita ≥ custos fixos; uma lotérica pagando ou linha encerrada.

## Parar ou continuar
- 31/03: <1.000 cliques/mês do Google → parar seções novas, focar Mega/Lotofácil/Quina e domínio.
- AdSense recusado 2x → corrigir conteúdo, nada novo.
- Seção com <2% das visitas em 60 dias → congelar (globo inclusive).
- Lotéricas: <2 interessadas em 5, ou regra CAIXA impede → encerrar.
- App Store só se iPhone ≥30% das visitas e PWA no iPhone em uso.
- 30/06: <5.000 usuários/mês e receita < custos → "modo robô" (1h/semana).

## Não fazer
Cobrança/PRO; Google Ads; robô de WhatsApp com IA; App Store antes dos critérios; link de compra; trocar nome/marca até 30/06/2027; plano novo a cada conversa (ideia vai para IDEIAS.md).

## Fontes
developers.google.com/search/docs/essentials/spam-policies · .../creating-helpful-content · support.google.com/publisherpolicies/answer/10437795 · support.google.com/adsense/answer/9724 · developer.apple.com/app-store/review/guidelines/ · developer.apple.com/programs/ · webkit.org/blog/13878/ · bnldata.com.br (publicidade das lotéricas, Circular 1.084/2025, texto oficial NÃO CONFERIDO) · CAIXA Notícias Mega da Virada 2026
