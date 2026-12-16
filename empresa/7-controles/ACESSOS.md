# Contas e acessos (NUNCA escrever senha, chave ou token aqui)

As chaves ficam na pasta `_Acessos`, fora deste projeto.

| Serviço | Conta / identificador | Para quê |
|---|---|---|
| GitHub | organização/conta comercialprofitdata | código e publicação do site |
| GitHub Pages | loterias.pd.dev.br | hospedagem do site |
| Supabase | projeto nphtzdepmvsqcryomnfu | avisos no celular, agendador (token de acesso do PC vencido desde 16/12) |
| Agendador do Windows, no PC do dono | tarefa "LotoLab - robo de resultados" | robô que busca na CAIXA e publica; registro em `.robo/robo.log` na pasta do projeto |
| Cloudflare | conta comercial.profitdata (wrangler conectado no PC) | DNS de pd.dev.br |
| Google Analytics 4 | G-C94M7NSS32 | medição |
| Microsoft Clarity | ztfqd8xv0s | mapas de calor e gravação de sessão |
| Google AdSense | ca-pub-8085841865398374 (pd.dev.br, em análise) | anúncios |
| Google Search Console | loterias.pd.dev.br | busca do Google |
| Google Play Console | app br.dev.pd.meuvolante | app Android |
| Asaas | (arquivo .env.asaas, ignorado pelo Git) | cobrança, congelada |

Atenção: o arquivo `client_secret_….json` está na raiz do projeto. O Git ignora esse arquivo, mas pela regra da casa ele deve ficar em `_Acessos`.
