# Robô que lê, confere e publica (editor de dados automatizado + SRE)

## Diagnóstico (medido em 16/12)
- Fonte errada no site: em 15/12 a CAIXA recusou o GitHub (403) nas 5 loterias e tudo veio do espelho, mas a página dizia "Fonte: CAIXA". CORRIGIDO em 16/12: concurso do espelho fica marcado e a página diz "espelho público e não oficial, ainda não conferido com a CAIXA".
- Espelho atrasado: às 08h25 de 16/12 a CAIXA já tinha Mega 3099 (1 aposta de Campo Grande/MS, R$ 15.317.036,35), Lotofácil 3855, Quina 7187, Timemania 2481, Dia de Sorte 1373; o espelho estava 1 concurso atrás (11h+). Espelho sem Loteca (404); CAIXA deu 500 no Super Sete.
- Agendamento do GitHub falha: `30 1,4 * * *` deveria rodar 60x em 30 dias; rodou 30, com atraso de 1 a 19h; 03/12 não rodou; 13 falhas (12 seguidas de 23/11 a 04/12) sem aviso.
- Nada fica guardado: deploy com `contents: read`; só megasena.json no repositório. 3 sistemas buscam resultado ao mesmo tempo (atualizar-historico.mjs, gerar-plataforma atualizar, enviar-push).

## O que construir
1. Coletor único para as 11 loterias (CAIXA → espelho) + EUA (data.ny.gov). Site e avisos leem o mesmo `estado.json`.
2. Achar de onde a CAIXA aceita consulta: testar 3 dias Supabase, Cloudflare Worker e, como reserva, tarefa agendada no PC do dono (daqui, 10 de 11 consultas ok).
3. Selos por concurso: CONFERIDO (CAIXA = espelho em tudo) · SÓ CAIXA (publica; notícia só após 2ª leitura 30 min depois) · NÃO CONFERIDO (só espelho; dezenas com aviso; sem notícia nem push de prêmio) · DIVERGENTE (vale CAIXA; segura notícia; abre Issue campo a campo). Regras: quantidade/faixa das dezenas por loteria (Mega 6 de 1–60; Lotofácil 15 de 1–25; Super Sete 7 colunas 0–9; +Milionária 6+2 trevos; Dupla Sena 6+6; Federal 5 bilhetes); concurso = anterior+1 e bate com dataProximoConcurso/numeroConcursoProximo; faixa 1 sem ganhador = acumulado; soma das cidades = ganhadores da faixa 1; rateio vazio = "prêmios em apuração" e busca de novo; estimativa que salta >3x vai para revisão.
4. Horários (cronograma CAIXA dez/2026): seg–sex 21h; Federal qua 20h; dom 11h; sábado sem sorteio; 24/12 apostas até 16h, sorteio 17h; 25/12 e 31/12 sem sorteio; Virada 3100: apostas até 22h de 31/12, sorteio 01/01/2027 a partir das 11h. Disparo pelo agendador do Supabase em ondas (+40 min, +75 min, +2h, +3h30, 07h, 12h); EUA 08h e 12h; GitHub só reserva.
5. Guardar no repositório: `robo.yml` com permissão de escrita; `dados/<loteria>/<ano>.json`, `dados/robo/estado.json`, `dados/robo/coletas/AAAA-MM-DD.jsonl` (hora, URL, HTTP, fonte, SHA-256, selo); chama `gh workflow run deploy-pages.yml`.
6. Fonte visível: "Fonte: CAIXA, consultado em 16/12 às 21h47" ou "espelho não oficial, NÃO CONFERIDO".
7. Alertas por vigia no Supabase a cada 30 min: >2h atraso → Issue `atraso`; >12h → `urgente` + push só no celular do dono + faixa no site; falha → Issue (e-mail e GitHub Mobile); resumo diário "8 de 8 conferidos".
8. Notícias por modelo (texto nosso, dado da CAIXA; Lei 9.610 art. 8º: informação de uso comum não é protegida, texto de jornal é): resultado; acumulou; recorde "entre os N concursos da base"; 1ª vez de uma cidade; "neste dia" (moeda da época antes de 07/1994); agenda do dia; "semana em números". Proibido: dezena quente, chance, estimado como pago, identificar ganhador, notícia com selo NÃO CONFERIDO/DIVERGENTE.
9. Revisão humana só nas exceções: verde (sai sozinho) resultado/acumulado/agenda conferidos; amarelo (dono aprova pelo botão Merge no celular) recorde, 1ª vez, Virada, push geral, modelo novo. 2 primeiras semanas tudo amarelo; 14 dias sem erro vira verde. Interruptores ROBO_NOTICIAS=off e ROBO_PUBLICAR=off.
10. GA4: novos `noticia_vista`, `noticia_clicou`, `fonte_caixa_clicou`, `mapa_estado_tocou`, `mundo_pais_tocou`, `aviso_desatualizado_visto`; já existem `compartilhou_resultado`, `landing_conferiu`, `ativou_aviso`, `instalou_app`; `content_group` por página; Looker Studio + Issue toda segunda com 12 números.

## Fases
Até 31/12: fonte honesta (feito), robo.yml com selos nas 5 loterias, Supabase disparando, vigia com Issues, plantão da Virada 01/01 11h20–15h. Jan–mar: as 6 loterias restantes, notícias verde/amarelo, GA4 e painel, teste dos 3 lugares de consulta. Abr–jun: "neste dia", "semana em números", 2ª fonte oficial EUA, página pública "como conferimos".

## Métricas
Atraso CAIXA→site: hoje 11h+ (medido); meta ≤60 min em 95%. Execuções no horário: hoje 30/60; meta 100%. Falhas sem alerta: hoje 13; meta 0. Selos: ≥90% CONFERIDO em 24h. ~39 sorteios/semana (cronograma dez/2026). Tamanho: Mega+Lotofácil+Quina = 14,1 mil páginas, 114 MB; 11 loterias ~270 MB (estimativa).

## Riscos
Não chamar o espelho de oficial; não raspar jornais; não usar IA para notícia livre; GitHub desliga agendamento após 60 dias sem atividade; cronograma "sujeito a alterações" (divergências reais: Loteca encerra 14h x 15h; próximo concurso da Loteca 19/12 na API x 17/12 no cronograma); ≤1 pedido/s à CAIXA; nada de notícia automática de ganhador da Virada.

## Fontes
loterias.caixa.gov.br/Paginas/{Mega-Sena, Quina, Timemania, Dupla-Sena, Dia-de-Sorte, Lotomania, Super-Sete, Mais-Milionaria, Federal, Loteca}.aspx · caixa.gov.br/Downloads/caixa-loterias/Cronograma_12_Dezembro_2026.pdf · servicebus2.caixa.gov.br/portaldeloterias/api/* (16/12 08h25) · loteriascaixa-api.herokuapp.com/api · data.ny.gov/api/views/{d6yy-54nr, 5xaw-6ayf}.json · docs.github.com (events-that-trigger-workflows) · support.google.com/analytics/answer/9267744 · planalto.gov.br/ccivil_03/leis/l9610.htm · gh run list / gh run view 49643181743
