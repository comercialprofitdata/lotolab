// Calcula, uma vez, os menores fechamentos que o motor acha para cada loteria,
// quantidade de dezenas e garantia, e grava em js/fechamento-tabela.js.
// Uso: node scripts/gerar-tabela-fechamentos.mjs [segundos por caso]
import fs from 'node:fs';
await import('../js/fechamento-motor.js');
const M = globalThis.fechamentoMotor;
const segundos = Number(process.argv[2] || 20);
const tabela = {};
for (const [mod, r] of Object.entries(M.REGRAS)) {
  tabela[mod] = {};
  for (let n = r.min; n <= r.max; n++) {
    if (M.combinacoes(n, r.sorteadas) > 120000) continue;
    for (const t of r.faixas) {
      if (t >= r.sorteadas) continue;
      const fim = Date.now() + segundos * 1000;
      let melhor = null;
      for (let semente = 1; Date.now() < fim || !melhor; semente++) {
        const m = M.cobrir(n, r.aposta, r.sorteadas, t, semente, 96);
        if (m && (!melhor || m.length < melhor.length)) melhor = m;
        if (!m && semente > 2) break;
        if (melhor && melhor.length === 1) break;
      }
      if (!melhor) continue;
      if (M.garantiaConferida(n, r.sorteadas, melhor) < t) throw new Error(`falhou ${mod} ${n} ${t}`);
      (tabela[mod][n] ||= {})[t] = melhor;
      console.log(mod, n, `garante ${t}:`, melhor.length, 'jogos');
    }
  }
}
fs.writeFileSync('js/fechamento-tabela.js',
  '// Gerado por scripts/gerar-tabela-fechamentos.mjs. Não editar à mão.\n' +
  '// Cada número é um jogo: os bits ligados são as posições das dezenas escolhidas (em ordem crescente).\n' +
  `window.FECHAMENTO_TABELA = ${JSON.stringify(tabela)};\n`);
