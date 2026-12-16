# LotoLab: plano do ecossistema de loterias (versão 3)

**Data:** 16/12/2026.
**Substitui:** PLANO_PLATAFORMA_LOTOLAB (v2) e PLANO_MESTRE_PRODUTO_E_MARKETING. Os dois foram para `9-arquivo-antigo`.
**Base:** a visão do dono (`VISAO_DO_DONO_2026-12-16.md`) e a banca de 9 duplas de especialistas (`5-pesquisas-e-avaliacoes/banca-2026-12-16/`, um arquivo por área, cada um com suas fontes).

> **Regra deste plano:** é o único plano. Ideia nova vai para `7-controles/IDEIAS.md` e é avaliada uma vez por mês. Nada de plano novo a cada conversa.

---

## 1. O que é o LotoLab

É um **ecossistema sobre loterias** que ganha dinheiro com **audiência**, não cobrando do usuário.

- **O site (portal)** é a porta de entrada. Tem resultados, estatísticas, mapas, curiosidades, notícias e loterias do mundo.
- **O app** é a extensão que faz a pessoa voltar: acompanhar jogos, gastos e avisos de resultado. Está na Play Store, terá instalação direta pelo site (PWA) no Android e no iPhone e, depois, a Apple App Store.
- **A receita** vem de anúncios (AdSense) e, mais tarde, de anúncios de lotéricas e patrocínio de seção.
- **O robô** lê, confere e publica tudo sozinho, todo dia, e avisa quando algo falha.

**Nunca:** prometer prêmio ou "aumentar a chance"; bets, cassino, venda ou intermediação de bilhete ou bolão; dado inventado; data, preço ou regra sem fonte oficial.

---

## 2. Ponto de partida (números medidos, não estimados)

| O quê | Hoje | Fonte |
|---|---|---|
| Visitantes do site | 119 usuários de 01 a 14/12 | GA4 |
| App | 341 aparelhos de 02/11 a 08/12; 77% usaram um dia só | GA4 |
| Páginas no ar | 3.130 (só Mega-Sena) | sitemap |
| Atraso do robô | 8 a 19 horas depois da CAIXA | registros do GitHub |
| Robô no horário | 30 de 60 execuções em 30 dias; 13 falhas sem aviso | registros do GitHub |
| Receita | R$ 0 (AdSense em análise) | — |
| Nota da banca de 15/12 | 60 de 100 | banca de 15/12 |

**Conclusão:** a próxima fase é **trazer visitantes e fazer o robô ser confiável**, não criar funções novas.

---

## 3. O mapa do ecossistema (endereços)

| Seção | Endereço | O que tem |
|---|---|---|
| Portal | `/` (hoje em `/app-de-loterias/`; muda depois de 02/01) | resultados prontos no topo, conferidor, próximos sorteios, mapas, curiosidade, quiz, notícias, app |
| Cada loteria | `/mega-sena/`, `/lotofacil/`... | resultado, conferir, estatísticas, por ano, ganhadores, regras com link da CAIXA |
| Concurso | `/mega-sena/3098/` | prêmios, cidades, fatos únicos do concurso, prazo de resgate, próximo concurso |
| Ano | `/mega-sena/ano/2024/` | todos os concursos do ano |
| Dezena | `/mega-sena/dezena/10/` (abr–jun) | histórico de cada número, sem "número quente" |
| Especiais | `/mega-da-virada/`, `/lotofacil-da-independencia/`, `/quina-de-sao-joao/`, `/dupla-de-pascoa/` | endereço fixo, anos anteriores dentro |
| Mapas | `/mapa/` → `/mapa/sp/` → `/mapa/sp/campinas/` | só cidades que já tiveram ganhador (2.116 cidades) |
| Mundo | `/mundo/` → `/mundo/estados-unidos/` | como funciona, chances, recordes, link oficial (ver seção 7: risco legal) |
| Curiosidades | `/curiosidades/` | fatos tirados dos dados |
| Notícias | `/noticias/2026/12/...` (jan–mar) | textos por modelo, dado da CAIXA, sem IA livre |
| Dados abertos | `/dados/` (abr–jun) | planilha para jornalistas e professores |
| Sobre | `/sobre/` | quem faz, como o robô trabalha, de onde vem o dado |
| Anuncie | `/anuncie/` (abr–jun) | para lotéricas e patrocinadores |
| App | `/app/` e `/instalar/` | como instalar no Android e no iPhone |

**Regras de design** (UX e acessibilidade):
- letra de 18px no celular, nunca menos de 16px;
- botões de 48px;
- contraste de pelo menos 4,5:1;
- **tema claro como padrão**, com botão para escuro;
- nada se mexe sozinho;
- anúncio com rótulo "Publicidade", longe do volante e dos botões;
- resultados prontos no HTML, para não aparecer "Buscando…".

---

## 4. Como ganha dinheiro

| Fonte | Quando | Condição |
|---|---|---|
| AdSense | quando aprovado | páginas com conteúdo de verdade; categoria de apostas bloqueada |
| Anúncio de lotérica | piloto em 1 a 3 cidades, jan–mar | anúncio "neutro": sem logo nem nome da CAIXA ou das loterias, rótulo "Publicidade", advogado antes do 1º contrato (Circular CAIXA 1.084/2025) |
| Patrocínio de seção | jan–mar | exemplo: "Mapa de ganhadores — oferecido por…", nunca bet |
| Newsletter por e-mail | abr–jun | com patrocinador |
| Gráficos para a imprensa | abr–jun | primeiro de graça, com crédito e link; depois licença |

**Cenários (ESTIMATIVA: RPM de R$ 3 a 10 por mil páginas, sem fonte confiável).** O número real só existe depois de 30 dias de AdSense no ar.

| Visitas/mês | Receita/mês estimada |
|---|---|
| 10 mil | R$ 60 a 200 |
| 100 mil | R$ 1.000 a 3.700 |
| 1 milhão | R$ 12 a 40 mil |

**PRO (pago): congelado.**

---

## 5. O robô

1. **Um coletor só** para as 11 loterias da CAIXA. Hoje são 3 sistemas buscando a mesma coisa.
2. **Ordem das fontes:** primeiro a CAIXA, depois o espelho. A CAIXA recusa servidores na nuvem: GitHub (403) e Supabase em São Paulo, testados em 16/12. O PC do dono é aceito, então o robô roda nele (`scripts/robo-resultados.mjs`). Cloudflare, testado em 16/12: a CAIXA aceita quando a consulta sai de São Paulo e recusa quando sai de fora do Brasil; o horário automático do Cloudflare roda no exterior (Atlanta, Frankfurt, Singapura...), e fixar na América do Sul não funcionou (foi para Washington). Caminho online: o agendador do Supabase, em São Paulo, chama o Cloudflare, que então roda em São Paulo.
3. **Selo em cada concurso:**
   - **CONFERIDO:** CAIXA e espelho batem.
   - **SÓ CAIXA**
   - **NÃO CONFERIDO:** só o espelho respondeu. Mostra o aviso e não gera notícia.
   - **DIVERGENTE:** vale a CAIXA, abre um alerta e segura a notícia.
4. **Horário:** o Agendador do Windows roda o robô a cada 30 minutos, das 7h à meia-noite, e logo ao entrar no Windows. O agendador do GitHub fica só de reserva, com o espelho, porque atrasa.
5. **Guarda os dados no repositório** (o robô faz o commit) e **não publica** se faltar concurso na sequência ou se a geração das páginas falhar: o site fica na versão anterior (trava ligada em 16/12).
6. **Alertas:** o vigia roda todo dia às 15h e abre uma Issue no GitHub, que chega por e-mail, se o sorteio que a CAIXA anunciou já passou e não chegou, ou se a página do último concurso não abre. Fecha sozinho quando tudo volta ao normal. Falta: resumo diário do tipo "8 de 8 conferidos".
7. **Notícias por modelo** (resultado, acumulou, recorde, primeira vez de uma cidade, neste dia, semana em números):
   - verde: sai sozinha;
   - amarela: o dono aprova pelo celular. Nas 2 primeiras semanas, tudo é amarelo.
8. **Interruptores de emergência:** desligar as notícias, ou desligar toda a publicação.

---

## 6. O app em 3 canais

| Canal | Quando | O que falta |
|---|---|---|
| Google Play | já existe | ficha nova ("LotoLab: Resultados Loterias"), capturas novas, tirar "Pix" da descrição, declarar "contém anúncios: Sim" |
| PWA Android e iPhone | até 31/12 | manifest e ícone em todas as páginas do portal; página `/instalar/` com fotos reais; faixa pequena (nunca tela cheia) |
| Apple App Store | abr–jun, só se o iPhone passar de 30% das visitas | Capacitor gerado na nuvem; offline; aviso nativo; widget; "Entrar com a Apple"; conta de US$ 99/ano em nome da empresa (D-U-N-S) |

**Limpeza:**
- tirar o APK solto e o app antigo do `assetlinks.json`, para cumprir a regra de zero vínculo com a conta vitoriobergamobrazil;
- corrigir a declaração de anúncios na Play.

---

## 7. O que a lei permite (parecer da banca; **não substitui advogado**)

| Pode | Não pode / cuidado |
|---|---|
| Publicar resultados das loterias CAIXA, com link oficial | Usar logo, trevo ou cores da CAIXA; usar "Loteria Federal" como marca |
| Curiosidades, chances e recordes de loterias do mundo | **Lista de resultados de loteria estrangeira:** a Lei das Contravenções (DL 3.688/1941, arts. 54 e 57) e o DL 6.259/1944 (art. 55) punem quem exibe ou divulga. Conferido no Planalto em 16/12: os artigos estão lá, sem marca de revogação. **Precisa de advogado.** |
| Link para o site oficial do operador, como "fonte" | Botão "jogar" ou "comprar"; ensinar a jogar a Powerball do Brasil; links para revendedores |
| AdSense não personalizado, sem aviso de aceite | Anúncio personalizado sem consentimento (a ANPD diz que o legítimo interesse "dificilmente" serve) |
| Anúncio de lotérica neutro e rotulado | Vender ou intermediar aposta ou cota de bolão; resultados de loterias estaduais (Loterj etc.) |

**Obrigatório em todas as páginas:**
- aviso de proibido para menores de 18 anos;
- "Sem vínculo com a CAIXA";
- "Loteria é jogo de azar. Nenhum método prevê resultado.";
- link de Privacidade;
- link de ajuda: Jogadores Anônimos.

**Termos e Privacidade** precisam ser reescritos. Hoje ainda dizem "Meu Volante PRO" e "planos pagos".

---

## 8. Fases

### Feito em 16/12
- [x] Pasta da empresa organizada, com diário de entregas e visão registrada.
- [x] Histórico completo baixado da CAIXA: 5 loterias, 18.521 concursos, zero falhas.
- [x] Erro corrigido: a página do ano (`/mega-sena/2024/`) apagava o concurso 2024. Os anos foram para `/ano/`.
- [x] Fonte honesta: concurso vindo do espelho agora diz "não oficial, ainda não conferido com a CAIXA". Antes dizia "CAIXA".
- [x] Lixo de caracteres invisíveis da CAIXA no campo "time do coração" removido. No Dia de Sorte, o mês aparece por nome.
- [x] Erro de data da própria CAIXA (Quina 380) registrado sem mexer no dado oficial.
- [x] Mega-Sena 3099 e Lotofácil 3855 buscadas na CAIXA pelo PC do dono e publicadas (o espelho estava 1 dia atrás).
- [x] Globo parado e sem prender a rolagem no celular.

### Até 31/12/2026 (pico da Mega da Virada: só correção, nada de reforma)
- [ ] Publicar a Lotofácil. As demais, uma por semana em janeiro, depois de melhorar a página de concurso.
- [x] Trava de publicação e vigia diário com aviso por Issue (16/12).
- [x] Robô no PC do dono testado: buscou na CAIXA e publicou sozinho (16/12).
- [x] Robô ligado no Agendador do Windows (16/12; primeira execução automática às 16h30, sem erro).
- [x] Página `/mundo/` só com informação, sem resultados estrangeiros (decidido e publicado em 16/12).
- [x] Anúncio não personalizado por padrão (decidido e publicado em 16/12).
- [ ] Clarity sem cookies e com texto mascarado; GA4 sem Google Signals.
- [ ] Letra e botões maiores, menu do celular, globo parado e liberando a rolagem.
- [ ] Manifest e ícone no portal; página `/instalar/`; limpeza do APK e do assetlinks.
- [ ] Aviso de 18+ e "sem vínculo" em todas as páginas.
- [ ] Eventos de medição: conferir, compartilhar, instalar.
- [ ] Painel dos 5 números.
- [ ] Corrigir o gabarito de posts do Instagram ("jogos calibrados com matemática" e "SAIU O PRÊMIO!" ferem as regras).
- [ ] Abrir o Canal do WhatsApp com o cartão de resultado.
- [ ] Plantão da Virada: 01/01/2027, das 11h20 às 15h.

### Janeiro a março de 2027 (base e divulgação)
- [ ] Página de concurso única: prazo de resgate, histórico de cada dezena, cidades com link para o mapa, "neste dia", imagem de prévia.
- [ ] Quina, Lotomania e Dia de Sorte, uma por semana, olhando o Search Console. Depois Timemania, Dupla Sena, +Milionária, Super Sete, Federal e Loteca.
- [ ] Tema claro como padrão e portal novo em `/`. Teste com 5 pessoas de 40 anos ou mais.
- [ ] `/sobre/`, notícias por modelo, Termos e Privacidade novos.
- [ ] Parecer de advogado: loterias estrangeiras, ECA Digital, contrato de lotérica.
- [ ] Domínio: decidir em janeiro e migrar em fevereiro. Hoje o lotolab.com.br é de outra pessoa e vence em 29/12/2026; o lotolab.net.br está livre (registro.br, 16/12).
- [ ] Hospedagem: sair do GitHub Pages para o Cloudflare Workers pago (US$ 5/mês). O plano grátis não comporta o número de arquivos.
- [ ] Conversar com 5 lotéricas e fazer um piloto pago em 1 a 3 cidades.
- [ ] Medir o RPM real do AdSense.
- [ ] Gerador em módulos e testes de navegador.

### Abril a junho de 2027 (reforçar o que funcionou)
- [ ] Mapas por estado e cidade; páginas de dezena; `/dados/`.
- [ ] Mundo por país, conforme o parecer.
- [ ] App Store, se passar nos critérios.
- [ ] Newsletter com patrocinador.
- [ ] Shorts e TikTok.

---

## 9. Metas (estimativas; ajustar com os dados reais)

| Quando | Meta |
|---|---|
| Dez/2026 | Virada sem nenhum resultado errado; resultado no ar até 2h depois da CAIXA |
| Mar/2027 | 3.000 páginas indexadas; 3.000 cliques do Google no mês; RPM real medido; 5 lotéricas ouvidas |
| Jun/2027 | 10.000 usuários/mês; receita maior ou igual aos custos fixos |

### Quando parar ou mudar
- **31/03:** com menos de 1.000 cliques/mês vindos do Google, não abrir seção nova. Focar em Mega, Lotofácil e Quina e resolver o domínio.
- **AdSense recusado 2 vezes:** só melhorar o conteúdo, sem nada novo.
- **Seção com menos de 2% das visitas em 60 dias:** congelar.
- **Lotéricas:** se menos de 2 em 5 tiverem interesse, ou se a regra da CAIXA impedir, encerrar essa receita.
- **30/06:** com menos de 5.000 usuários/mês e receita abaixo dos custos, o LotoLab passa a "modo robô" (1h por semana).

---

## 10. Rotina do dono: 30 minutos toda segunda

O Claude prepara o resumo antes.
1. **5 min:** os 5 números (visitantes, vindos do Google, jogos conferidos, instalações, receita).
2. **10 min:** aprovar ou recusar as prévias de tela.
3. **10 min:** escolher no máximo 3 prioridades da fase atual.
4. **5 min:** anotar as decisões em `2-historico-e-decisoes/DECISOES.md`.

**Na 1ª segunda do mês:** mais 30 minutos para custos, riscos e a decisão de parar ou continuar.

---

## 11. Custos previstos (confirmar antes de contratar)

| Item | Valor | Quando |
|---|---|---|
| Cloudflare Workers pago | US$ 5/mês | jan–fev/2027 |
| Apple Developer | US$ 99/ano (valor em reais NÃO CONFERIDO) | só se aprovado em março |
| Domínio próprio | NÃO CONFERIDO | jan/2027 |
| Advogado (parecer) | a orçar | jan–mar/2027 |
| GitHub, Supabase, GA4, Clarity, UptimeRobot, Looker Studio | planos grátis | — |
