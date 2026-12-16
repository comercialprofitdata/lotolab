// Vigia dos resultados: roda no GitHub uma vez por dia (.github/workflows/vigia-resultados.yml).
//
// Confere três coisas para cada loteria publicada:
//   1. Se o próximo sorteio que a CAIXA anunciou (campo "proximo" do arquivo) já passou e o concurso não chegou.
//   2. Se já saiu um concurso, segundo o espelho público, que o robô do PC ainda não trouxe da CAIXA.
//      O espelho costuma atrasar um dia, então isto só pega atrasos maiores.
//      Nos dois casos só conta sorteio de dia anterior: o do dia ainda pode estar chegando.
//   3. Se a página do último concurso abre no site no ar (pega publicação parada).
// Escreve um relatório em Markdown e, no GitHub, problema=1 ou 0 em GITHUB_OUTPUT.
//
//   node scripts/vigia-resultados.mjs <relatorio.md>
import fs from 'fs';
import path from 'path';
import { LOTERIAS } from './gerar-plataforma.mjs';

const SITE = 'https://loterias.pd.dev.br';
const ESPELHO = 'https://loteriascaixa-api.herokuapp.com/api/';

const paraData = (s) => { const [d, m, a] = String(s).split('/').map(Number); return Date.UTC(a, m - 1, d); };

// Regras puras (testadas em tests/plataforma.test.mjs).
export function avaliar({ nome, nosso, proximo, espelho, noAr, hoje }) {
  const problemas = [];
  if (proximo && proximo.n > nosso.n && paraData(proximo.d) < paraData(hoje)) {
    problemas.push(`${nome}: a CAIXA marcou o concurso ${proximo.n} para ${proximo.d} e o robô do PC ainda não trouxe o resultado (o último guardado é o ${nosso.n}).`);
  } else if (espelho && espelho.n > nosso.n && paraData(espelho.d) < paraData(hoje)) {
    problemas.push(`${nome}: o concurso ${espelho.n}, de ${espelho.d}, já saiu e o robô do PC ainda não trouxe da CAIXA (o último guardado é o ${nosso.n}).`);
  }
  if (noAr === false) {
    problemas.push(`${nome}: a página do concurso ${nosso.n} não abre no site. A publicação pode ter parado.`);
  }
  return problemas;
}

async function pegarJson(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
    return r.ok ? await r.json() : null;
  } catch (_) { return null; }
}

async function abreNoSite(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
    return r.status === 200;
  } catch (_) { return null; } // sem resposta não é prova de página faltando
}

async function principal() {
  const saida = process.argv[2] || 'relatorio-vigia.md';
  const hoje = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const linhas = ['| Loteria | No site (dados) | Próximo, segundo a CAIXA | Espelho público | Página no ar |', '|---|---|---|---|---|'];
  const problemas = [];
  for (const [lot, cfg] of Object.entries(LOTERIAS)) {
    const arq = path.join('dados', lot + '.json');
    if (!fs.existsSync(arq)) continue;
    const dados = JSON.parse(fs.readFileSync(arq, 'utf8'));
    const lista = dados.concursos;
    const u = lista[lista.length - 1];
    const nosso = { n: u.n, d: u.d };
    const e = await pegarJson(ESPELHO + lot + '/latest');
    const espelho = e && e.concurso ? { n: Number(e.concurso), d: e.data } : null;
    const noAr = await abreNoSite(`${SITE}/${cfg.slug}/${u.n}/`);
    problemas.push(...avaliar({ nome: cfg.nome, nosso, proximo: dados.proximo, espelho, noAr, hoje }));
    linhas.push(`| ${cfg.nome} | ${nosso.n} (${nosso.d}) | ${dados.proximo ? `${dados.proximo.n} (${dados.proximo.d})` : 'não informado'} | ${espelho ? `${espelho.n} (${espelho.d})` : 'sem resposta'} | ${noAr === null ? 'sem resposta' : noAr ? 'abre' : 'NÃO abre'} |`);
  }
  const texto = [
    problemas.length ? '## O que precisa de atenção' : '## Tudo em dia',
    '',
    ...(problemas.length ? problemas.map((p) => `- ${p}`) : ['Os resultados do site estão em dia com o espelho público e as páginas abrem.']),
    '',
    `Conferido em ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })} (horário de Brasília).`,
    '',
    ...linhas,
    '',
    problemas.length ? [
      '### O que fazer',
      '',
      '1. Ver se o PC do LotoLab está ligado e conectado. O robô roda nele a cada 30 minutos, das 7h à meia-noite.',
      '2. Abrir o registro do robô: pasta do projeto, `.robo/robo.log`. A última linha diz o que aconteceu.',
      '3. Se a CAIXA estiver fora do ar, esperar: o robô tenta de novo sozinho.',
      '',
      'Este aviso fecha sozinho quando o vigia encontrar tudo em dia.'
    ].join('\n') : ''
  ].join('\n');
  fs.writeFileSync(saida, texto);
  console.log(texto);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `problema=${problemas.length ? 1 : 0}\n`);
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) await principal();
