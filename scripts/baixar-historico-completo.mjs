// Baixa TODOS os concursos das 5 loterias da API oficial da CAIXA, um por vez.
// Uso: node scripts/baixar-historico-completo.mjs [loteria...]
// Pode parar e rodar de novo: continua de onde parou (dados/brutos/<loteria>/<n>.json).
// Concurso que falhou 4 vezes vai para dados/brutos/<loteria>/_falhas.json.
import fs from 'fs';
import path from 'path';
const API = 'https://servicebus2.caixa.gov.br/portaldeloterias/api/';
const LOTERIAS = process.argv.slice(2).length ? process.argv.slice(2) : ['megasena', 'lotofacil', 'quina', 'lotomania', 'diadesorte'];
const PAUSA = 1000;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function pegar(lot, n) {
  for (let t = 0; t < 4; t++) {
    try {
      const r = await fetch(API + lot + (n ? '/' + n : ''), { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (LotoLab historico)' }, signal: AbortSignal.timeout(20000) });
      if (r.ok) { const d = await r.json(); if (d && d.numero) return d; }
    } catch (_) {}
    await sleep(3000 * (t + 1));
  }
  return null;
}
for (const lot of LOTERIAS) {
  const dir = path.join('dados', 'brutos', lot);
  fs.mkdirSync(dir, { recursive: true });
  const ult = await pegar(lot, 0);
  if (!ult) { console.log(lot, 'sem resposta da CAIXA'); continue; }
  const falhas = [];
  let feitos = 0;
  for (let n = 1; n <= ult.numero; n++) {
    const arq = path.join(dir, n + '.json');
    if (fs.existsSync(arq)) continue;
    await sleep(PAUSA);
    const d = await pegar(lot, n);
    if (d && Number(d.numero) === n) { fs.writeFileSync(arq, JSON.stringify(d)); feitos++; }
    else falhas.push(n);
    if (n % 200 === 0) console.log(new Date().toISOString(), lot, n + '/' + ult.numero, 'falhas', falhas.length);
  }
  fs.writeFileSync(path.join(dir, '_falhas.json'), JSON.stringify(falhas));
  console.log('FIM', lot, 'novos', feitos, 'falhas', falhas.length);
}
