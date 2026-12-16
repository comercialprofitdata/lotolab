# Mapa-múndi de loterias (especialista internacional + engenheiro de dados abertos)

ATENÇÃO: o parecer jurídico (07-juridico.md) aponta risco legal em publicar resultados de loterias estrangeiras (LCP arts. 54 e 57; DL 6.259 art. 55). Este catálogo vale como inventário técnico; o que publicar depende do parecer de advogado.

## Diagnóstico
- /mundo/ tem só Powerball e Mega Millions (data.ny.gov).
- Erro no gráfico da Mega Ball: a janela de 3 anos mistura 1–25 (antiga) e 1–24 (atual, Florida Lottery); o 25 aparece 6 vezes, última em 04/04/2025.
- Muitos sites oficiais recusam robôs (megamillions, SELAE, Sisal, Santa Casa, Polla, The Lott, Mizuho, África do Sul): só ficha + link.

## Níveis
A = 2 fontes oficiais (Powerball e Mega Millions: NY + CSV do Texas, conferidos em 14/12 e 15/12; EuroMillions: FDJ + XML da National Lottery). B = 1 fonte oficial aberta (selo "fonte única oficial"). C = só ficha + link.

## Catálogo
| Loteria | Operador | Sorteios / regra | Dado aberto | Nível |
|---|---|---|---|---|
| Powerball | powerball.com | seg/qua/sáb; 1 em 292.201.338 | data.ny.gov d6yy-54nr + CSV Texas | A |
| Mega Millions | megamillions.com | ter/sex 23h ET; US$5; 5/70+1/24 (1 em 290.472.336, calculado) | 5xaw-6ayf + CSV Texas | A |
| Millionaire for Life | NY Lottery | diário | a4w9-a3tp | B |
| NY Lotto / Take 5 / Pick 10 | NY Lottery | — | 6nbc-h7bj, dg63-4siq, bycu-cw7c | B |
| Lotto Texas | Texas Lottery (TDLR) | seg/qua/sáb 22h12 CT | lottotexas.csv | B |
| Lotto 6/49 | OLG, Loto-Québec, BCLC | dias NÃO CONFERIDO; C$3 | HTML | C |
| Lotto Max | olg.ca | ter/sex; C$6; 7 de 52 (1 em 33.446.140) | HTML | C |
| EuroMillions | FDJ, Allwyn, SELAE, Santa Casa | ter/sex; 1 em 139.838.160 | ZIP FDJ + XML UK | A |
| Eurojackpot | lotto.de | ter/sex, Helsinque; 5/50+2/12 | HTML | C |
| UK Lotto | national-lottery.co.uk | qua/sáb | XML | B |
| Loto (França) | fdj.fr | NÃO CONFERIDO | ZIP | B |
| Lotto 6aus49 | lotto.de | qua 18h25 / sáb 19h25 | HTML | C |
| El Gordo de Navidad | SELAE | 22/12/2026 (título do dossiê; conteúdo NÃO CONFERIDO) | não | C |
| SuperEnalotto | Sisal/ADM | 6 de 90 (1 em 622.614.630, calculado) | não | C |
| Totoloto / Euromilhões PT | jogossantacasa.pt | NÃO CONFERIDO | não | C |
| Melate e afins (México) | loterianacional.gob.mx | qua/sex/dom 21h; 6 de 56 | CSV oficial | B |
| Baloto (Colômbia) | Operador Nacional de Juegos | seg/qua/sáb 23h | HTML | C |
| Lotería de Medellín/Santander | datos.gov.co | — | 4w3i-wxax, 4zwu-ra3f (CC BY-SA 4.0) | B |
| Quini 6 / Loto Plus (Argentina) | Santa Fe / Ciudad | NÃO CONFERIDO | não | C |
| Loto (Chile) | Polla Chilena | NÃO CONFERIDO | não | C |
| Paraguai | CONAJZAR | só ficha regulatória | não | C |
| Loto 6/7 (Japão) | Mizuho | via busca | não | C |
| Austrália | Lotterywest / The Lott | Oz Lotto terça | não | C |
| Índia (Kerala) | statelottery.kerala.gov.in | Lei 17/1998 | não | C (ficha jurídica) |
| África do Sul | nlcsa.org.za | operador em disputa judicial | não | C |

## Página de país
Operador e regulador com link oficial; como funciona (preço local, horário de Brasília); chance x Mega-Sena (1 em 50.063.860); resultados só A/B e só desde a última mudança de regra; maiores prêmios só com comunicado oficial; curiosidades conferidas; aviso "Só informação. O LotoLab não vende bilhetes nem indica quem venda."; fonte e data da conferência.

## Robô
Dentro de atualizarMundo(), rodada às 09h UTC; ficha de regras com data de vigência e conferência (>180 dias = alerta); validação de faixa por época; divergência entre fontes oficiais = não publica; nunca espelho de terceiros; nível C sem raspagem; pedir licença por e-mail a FDJ, Allwyn, SELAE, Santa Casa.

## Não fazer
Usar lotteryusa, lottery.co.uk, euro-millions.com, Lottery Guru como fonte/link; mensageiros (theLotter, Jackpot.com); nome de ganhador (base do Texas tem); sites espelho indianos; afirmar operador da África do Sul; prêmio convertido em reais como chamariz. Licença NY sem metadados; FDJ/Allwyn NÃO CONFERIDO.

## Fontes
powerball.com/powerball-prize-chart · floridalottery.com (powerball, mega-millions) · data.ny.gov · api.us.socrata.com catalog · texaslottery.com CSVs · data.texas.gov 54pj-3dxy · olg.ca · national-lottery.co.uk CSV · fdj.fr · lotto.de · loterianacional.gob.mx CSV · baloto.com · datos.gov.co · loteriadelaciudad.gob.ar · lotterywest.wa.gov.au · nlcsa.org.za · (só busca: lanacion, pauta.cl, 24horas.cl, ewn, timeslive, sigma.world, yogonet, indiacode, mizuhobank, rakuten-bank, lottery.co.uk, abc7news)
