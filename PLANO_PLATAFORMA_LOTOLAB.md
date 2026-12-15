# Plano: LotoLab como plataforma de loterias

Escrito em 15/12/2026, a partir do trabalho do dia e dos 4 especialistas (produto, SEO, monetização, dados).

**Ideia:** o site traz gente pelo Google e pelo WhatsApp. O app faz a pessoa voltar. O anúncio paga as visitas do site; o PRO paga o uso do app.

**Regras que valem para tudo:**
- Só dado oficial da CAIXA, com a fonte e a data da coleta.
- Nunca "números da sorte" nem promessa de prêmio.
- Todo número que diz "onde saiu" traz o aviso: mostra onde se aposta mais, não sorte.
- Toda página tem o botão "guarde seu jogo e receba o aviso", que leva para o app.

## Fase 1: agora até 31/12 (pico da Virada)

| # | O quê | Estado |
|---|---|---|
| 1 | Página da Virada: contagem, estimativa, conferidor, histórico 2009–2025 com cidades | Feito 15/12 |
| 2 | Clarity e Analytics medindo, com saída pela Privacidade | Feito 15/12 |
| 3 | Baixar todo o histórico da CAIXA (≈15,5 mil concursos) | Rodando desde 15/12 |
| 4 | Páginas por concurso de Mega-Sena e Lotofácil (dezenas, prêmios, cidades, anterior/próximo) | A fazer depois do 3 |
| 5 | Página de cada loteria (último resultado, histórico, conferidor) | A fazer |
| 6 | Sitemap enviado ao Search Console; Virada e landing pedidas para indexar | Feito 15/12 |
| 7 | Aviso no celular também para Quina, Lotomania e Dia de Sorte (hoje só Mega e Lotofácil) | A fazer |
| 8 | Cartão de resultado em imagem para WhatsApp, gerado a cada sorteio | A fazer |
| 9 | Link da tela inicial do app para a página da Virada e para as páginas novas | A fazer |
| 10 | Conferir os avisos: domingo 20/12 (mesmo dia) e 01/01 às 11h | Agendado |

## Fase 2: janeiro

- Mapa de ganhadores por estado e páginas de cidade. Uma página de cidade só existe com 2 ou mais prêmios, para não virar página rasa.
- Curiosidades com fonte, uma página cada:
  - maiores prêmios, também corrigidos pela inflação;
  - maiores sequências de acumulação;
  - concursos com o prêmio mais dividido;
  - quanto paga, em média, cada faixa;
  - especiais comparados aos comuns.
- Páginas por concurso de Quina, Lotomania e Dia de Sorte.
- Atualização automática diária dos dados (GitHub Action), re-baixando os 3 últimos concursos.
- Teste automático dos dados: sem buraco na numeração e casos conhecidos (Mega 2500 = Dourados/MS).
- Nova tela inicial do app: resumo pessoal e bloco "Descubra". O plano vai para o Vitório antes de mexer.
- Play Store: título, descrição, fotos com o conferidor e pedido de avaliação depois de uma conferência.
- Domínio próprio, se o Vitório decidir. A migração com redirecionamento fica para depois de 01/01.

## Fase 3: fevereiro

- PRO vendido no site (Asaas/Pix), com plano anual. O PRO vende ferramenta: sem anúncio, alertas, gastos, bolão, exportar. Nunca chance de ganhar.
- Decidir sobre o Play Billing com os números do Clarity e do Analytics.
- Medalhas de conhecimento e simulador do histórico pessoal (ideias do especialista de produto).

## Pontas soltas encontradas na revisão de 15/12

- **Avisos no celular:**
  - o das 9h saiu hoje para 2 aparelhos, mas só com a Lotofácil;
  - o app só oferece aviso para Mega e Lotofácil, e isso é limite antigo, não falha de hoje (item 7);
  - o aviso da Mega 3099 sai amanhã, 16/12, às 9h.
- **AdSense:** bloquear a categoria de anúncios de apostas no painel quando a conta estiver aprovada. Só o Vitório tem acesso.
- **Termos:**
  - revisar a página de Termos;
  - criar a página "Jogo responsável";
  - classificação 18+ na Play Store.
- **Preço da Quina:** é R$ 2,50 ou R$ 3,00? Conferir na CAIXA antes de qualquer texto novo.
- **Pendências do Bloco 2:**
  - salvar quando a CAIXA está lenta;
  - correções do bolão;
  - aba Análise;
  - "Mudar Concurso";
  - desfazer depois de apagar;
  - tamanho de letra;
  - jogo de exemplo fixo;
  - palavra "calibrados";
  - cartão "Instalar" fixo.
- **Não testado ainda:** aparelho Android real; bloco de resultado da Virada no dia 01/01.

## O que depende do Vitório

1. Search Console: feito em 15/12 (sitemap e 2 páginas).
2. Domínio: decidido em 15/12 seguir com loterias.pd.dev.br.
3. Bloquear a categoria de apostas no AdSense, quando aprovado.
4. Dizer se o aviso de domingo, 20/12, chegou no celular.
