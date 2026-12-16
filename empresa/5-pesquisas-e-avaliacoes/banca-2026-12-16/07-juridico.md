# Jurídico e compliance (direito digital/LGPD + regulação de loterias). Não substitui advogado contratado.

## Diagnóstico
- Resultados das loterias CAIXA: permitido, risco baixo.
- MAIOR RISCO: página /mundo/. Lei das Contravenções Penais (DL 3.688/1941) art. 54 pune quem exibe "lista de sorteio de loteria estrangeira"; art. 57 pune divulgar resultado de loteria onde seus bilhetes não circulam legalmente; DL 6.259/1944 art. 55 diz o mesmo. CONFERIDO por Claude em 16/12 no Planalto: artigos presentes e sem marca de revogação.
- LGPD: ANPD diz que legítimo interesse "dificilmente" serve para anúncio personalizado.
- Termos de uso desatualizados ("Meu Volante PRO", "Planos pagos", só Mega e Lotofácil).
- MP 1.394/2026 proibiu bets e sua publicidade (vigente até 04/03/2027); não atinge as demais loterias (art. 1º §2º). Anexo X do CONAR e Portaria SPA/MF 1.231/2024 tratam só de quota fixa.

## O que fazer
1. /mundo/: trocar resultados por curiosidade (recordes, como funciona, chances). Sem lista de sorteios atualizada até parecer de advogado. Link para operador oficial só como "fonte". Aviso: "A lei proíbe introduzir ou circular bilhetes de loterias estrangeiras no Brasil (DL 6.259/1944, arts. 46-47). Conteúdo apenas informativo."
2. Loterias estaduais (Loterj, Lotep etc.): não publicar resultados nem aceitar anúncios (Lei 13.756 art. 35-A §4º; LCP art. 54 parágrafo único).
3. Resultados CAIXA completos, com link para loterias.caixa.gov.br e "confira no canal oficial" (DL 204/1967 art. 31 §2º).
4. Marca: nome da modalidade em texto simples; sem logo, trevo ou cores da CAIXA; "Sem vínculo com a CAIXA. As marcas pertencem aos titulares."; nunca "Loteria Federal" no nome/domínio/campanha (DL 204 art. 31); LPI art. 132 IV só protege citação sem conotação comercial → usar nomes apenas para descrever. Mega-Sena no INPI: NÃO CONFERIDO (busca.inpi.gov.br, Marcas, "MEGA-SENA").
5. Lotéricas: Circular 1.084/2025 exige autorização prévia da CAIXA (via BNLData; oficial NÃO CONFERIDO); Lei 12.869/2013 art. 3º. Contrato: lotérica declara autorização e responde pelo conteúdo; sem logo CAIXA; rótulo "Publicidade" (CDC 36); sem promessa (CDC 37 §2º); sem venda/reserva de aposta ou cota de bolão; 18+; nunca no quiz nem curiosidades. Advogado antes do 1º contrato.
6. LGPD sem banner: multa até 2% do faturamento, limite R$ 50 mi (art. 52 II); provável para site pequeno: advertência ou reclamação (estimativa). Mitigação mínima: (a) AdSense só não personalizado; (b) Clarity sem cookies, texto mascarado, sem gravar conta/carteira; (c) GA4 sem Google Signals e sem personalização de anúncio; (d) link "Privacidade e cookies" em todo rodapé + botão de desligar; (e) teste de balanceamento escrito (art. 10). Anúncio personalizado exige consentimento = banner.
7. Menores: ECA art. 81 VI; ECA Digital (Lei 15.211/2025, vigente desde 17/03/2026) art. 6º IV e art. 9º (verificação de idade sem autodeclaração — alcance para site informativo: consultar advogado). Exibir: 18+ no rodapé; "Loteria é jogo de azar. Nenhum método prevê resultado."; chance real com fonte; Jogadores Anônimos. Quiz sem linguagem infantil. CONAR art. 37 §1º.
8. Termos: LotoLab; portal+app+PWA; fontes oficiais; estrangeiro só informativo; anúncios de terceiros; links externos; 18+; marcas; "erros podem ocorrer, confira na CAIXA"; tirar "Planos pagos". Privacidade: visitante do site; tabela de cookies (GA4, Clarity, AdSense); não personalizado; lotéricas não recebem dados; resumo do balanceamento; menores/ECA Digital.

## Fases
Até 31/12: itens 1, 2, 4, 6, 7. Jan–mar: termos e privacidade novos; parecer de advogado (estrangeiras, ECA Digital, contrato de lotérica); confirmar Circular 1.084 com a CAIXA; acompanhar MP 1.394 (cai se não votada até 04/03/2027). Abr–jun: lotéricas só com contrato validado; SPA planeja rever regras das loterias da Caixa no 3º tri/2027 (Portaria SPA/MF 408/2026, item 10).

## Métricas
100% das páginas com 18+ e link de privacidade; 0 links de compra/aposta (script em cada publicação); 0 anúncio de lotérica sem declaração de autorização; pedidos LGPD em ≤15 dias.

## Não fazer
Resultado contínuo de loteria estrangeira ou estadual sem parecer; links a revendedores de bilhete estrangeiro ou apostas (LCP 51-52; MP 1.394 art. 1º); ensinar "como jogar Powerball do Brasil"; logo/cores CAIXA; "Loteria Federal" como marca; vender/intermediar cota de bolão; anúncio personalizado sem consentimento; afirmar que ECA Digital ou LCP "não se aplicam".

## Fontes
planalto.gov.br: del3688, Del6259, Del0204compilado, l13756, l14790, mpv1394, l8069, L15211, l13709, l9279, l12869, l8078compilado · congressonacional.leg.br mpv/175871 · gov.br/fazenda SPA (legislação apostas; Portaria 408/2026) · conar.org.br/codigos · ANPD guia de cookies · INPI Nota Técnica 001-2016 Loteria · learn.microsoft.com clarity cookie-consent · bnldata.com.br (secundária)
