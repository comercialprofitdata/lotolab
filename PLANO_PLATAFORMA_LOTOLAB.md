# LotoLab: o centro de referência das loterias no Brasil

Plano mestre, versão 2 (15/12/2026). Substitui a versão 1 do mesmo dia.

## 1. A missão

Ser o lugar mais completo e mais confiável sobre loterias em português. Quem ama loteria entra para ver o resultado e fica pelas curiosidades, pelos dados e pelas ferramentas. O app guarda os jogos e avisa.

## 2. O padrão NASA/MIT, na prática

"Padrão NASA/MIT" não é frase de efeito. São regras que dá para conferir:

| Regra | Como se prova |
|---|---|
| Todo número tem fonte e data | Cada página mostra "Fonte: CAIXA, coletado em…". Uma página de metodologia explica tudo |
| Dado conferido duas vezes | Teste automático a cada atualização: sem buraco na numeração, soma de ganhadores bate com a faixa, casos conhecidos batem (Mega 2500 = Dourados/MS) |
| Nada cai | Se a CAIXA sair do ar, a página mostra o último dado guardado e diz isso. Um alerta avisa a equipe se a atualização falhar |
| Rápido no celular barato | Páginas estáticas, carregam em menos de 2 segundos no 4G; medido com o Core Web Vitals do Google |
| Honesto | Nunca "números da sorte" nem promessa. Todo ranking de cidade traz o aviso: mostra onde se aposta mais, não sorte |
| Acessível | Letra grande funciona, leitor de tela funciona, contraste aprovado |
| Pioneiro | Fazer o que ninguém junta: histórico completo + cidades + conferidor + seus gastos, num lugar só |
| Medido | Clarity e Analytics mostram o que funciona; o que não funciona sai |

## 3. Os módulos da plataforma

### A. Resultados (a porta de entrada)
- Todas as loterias da CAIXA, não só 5: Mega-Sena, Lotofácil, Quina, Lotomania, Dia de Sorte, Timemania, Dupla Sena, +Milionária, Super Sete, Loteca e Federal. Antes de publicar, conferir na API da CAIXA quais estão disponíveis.
- Uma página para cada loteria e uma para cada concurso da história: dezenas, prêmios por faixa, cidades ganhadoras, arrecadação, anterior e próximo.
- Calendário de sorteios, com os horários especiais (Natal, Virada).

### B. Centro de dados
- Mapa do Brasil com os prêmios por estado e por cidade, e uma página para cada cidade com prêmio (só cidades com 2 ou mais).
- Rankings: maiores prêmios (também corrigidos pela inflação), maiores acúmulos, prêmios mais divididos, quanto paga cada faixa em média.
- Estatística honesta: frequência e atraso das dezenas, sempre com o aviso de que o passado não muda a chance.
- Download dos dados (planilha), com a fonte. Quem ama dados compartilha, e isso traz links de outros sites.

### C. Curiosidades e educação
- Uma curiosidade por dia, com fonte, em cartão pronto para WhatsApp e Instagram.
- "Entenda a chance": quanto é 1 em 50 milhões, explicado com comparações simples.
- História de cada loteria: quando começou, como mudou de preço e de regra (tudo conferido na CAIXA).
- Quiz e medalhas de conhecimento (já existe um quiz no app).

### D. Ferramentas
- Conferidor de qualquer concurso, de qualquer loteria.
- Calculadora de custo e chance por número de dezenas.
- Organizador de bolão: lista de quem pagou, cotas e link para o grupo.
- Fechamento com custo e cobertura explicados (já existe no app).
- "E se eu tivesse jogado": os seus números contra todo o histórico.

### E. Loterias do mundo
- Resultados e curiosidades das grandes loterias (EuroMillions, Powerball, Mega Millions etc.), **só como informação**.
- Cuidado legal: vender ou intermediar loteria estrangeira para quem está no Brasil é proibido. Por isso, nenhum link de compra e nenhum afiliado de site que revende bilhete estrangeiro. Fonte: o site oficial de cada loteria. Antes de começar, verificar quais oferecem dados de forma oficial.

### F. Lotéricas
- Guia de lotéricas por cidade: endereço, horário e mapa.
- Espaço pago para a lotérica aparecer em destaque na sua cidade e na página da cidade quando sai prêmio por lá.
- Antes de vender: conferir as regras da CAIXA sobre publicidade de lotéricas e ter um contrato simples. O anúncio nunca vende aposta pelo LotoLab.

### G. Links oficiais
- Botão "apostar no site oficial", que leva ao portal e ao app Loterias CAIXA. Sem afiliado e sem intermediar.
- Ajuda para quem joga demais (Jogadores Anônimos), em todas as páginas.

### H. O app
- Jogos guardados, conferência automática, aviso no celular (agora para as 5 loterias), gastos e orçamento, bolão, fechamento.
- Nova tela inicial: resumo pessoal e bloco "Descubra", que puxa curiosidades e dados do site.
- PRO: sem anúncios, avisos de todas as loterias, exportar, histórico ilimitado. Vende ferramenta, nunca chance.

### I. Canais
- Canal no WhatsApp com resultado e curiosidade do dia.
- Cartão de resultado gerado sozinho a cada sorteio.
- Vídeo curto diário (Reels/TikTok) feito a partir do cartão.
- Play Store: título, fotos e pedido de avaliação.

## 4. Como o dinheiro entra

| Fonte | Quando | Observação |
|---|---|---|
| Anúncios (AdSense) | Quando aprovado | Bloquear anúncios de bets |
| Lotéricas em destaque | Depois de 3 meses de visitas | Conferir as regras da CAIXA antes |
| PRO | Fevereiro | Vendido no site (Asaas/Pix) |
| Patrocínio de conteúdo (educação financeira) | Com audiência | Nunca de casas de aposta |
| Dados para jornais e sites regionais | Com o centro de dados pronto | Ideia a validar |

Não há número de receita aqui de propósito: ele depende das visitas, que ainda não temos. O Clarity e o Analytics vão dar os números reais.

## 5. A ordem de construção

**Onda 1, até 31/12 (pico da Virada):**
1. Histórico completo da CAIXA. Baixando desde 15/12; termina em umas 6 horas.
2. Teste automático dos dados.
3. Página de cada loteria e de cada concurso (as 5 atuais).
4. Nova porta de entrada do site: resultados de hoje, curiosidade do dia, conferidor, Virada.
5. Cartão de resultado para WhatsApp.
6. Atualização automática diária.

**Onda 2, janeiro:**
- Mapa e páginas de cidade.
- Rankings e curiosidades.
- As outras loterias da CAIXA.
- Calculadora e "e se eu tivesse jogado".
- Nova tela inicial do app.
- Play Store.

**Onda 3, fevereiro:**
- PRO.
- Guia de lotéricas (gratuito primeiro, para ter conteúdo).
- Loterias do mundo.
- Canal do WhatsApp e vídeos.

**Onda 4, março em diante:**
- Venda de destaque para lotéricas.
- Download de dados.
- Patrocínios.

## 6. Feito em 15/12/2026

- Página da Virada completa: contagem, estimativa, conferidor e todas as Viradas desde 2009 com as cidades.
- Clarity e Analytics medindo, com opção de desligar na Privacidade.
- Aviso no celular para as 5 loterias: app, servidor e banco atualizados.
- Sitemap enviado ao Google e duas páginas pedidas para indexar.
- Download do histórico completo iniciado.

## 7. Pontas soltas

- Conferir em 16/12, às 9h, o primeiro aviso com as 5 loterias; depois no domingo, 20/12, e em 01/01.
- Página "Jogo responsável", revisão dos Termos e classificação 18+ na Play Store.
- Preço da Quina (R$ 2,50 ou R$ 3,00): conferir na CAIXA.
- Pendências do Bloco 2:
  - salvar quando a CAIXA está lenta;
  - bolão;
  - aba Análise;
  - "Mudar Concurso";
  - desfazer depois de apagar;
  - tamanho de letra;
  - jogo de exemplo;
  - a palavra "calibrados";
  - o cartão "Instalar".
- Não testado ainda: aparelho Android real; resultado da Virada no dia 01/01.

## 8. Do Vitório

- AdSense: feito em 15/12. Bloqueados apostas, bebidas, enriquecimento rápido e cassino social. Conta em análise.
- Aprovar a nova porta de entrada do site e a nova tela inicial do app antes de publicar.
