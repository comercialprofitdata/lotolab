import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const ler = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

function conferencia() {
  const window = {};
  return new Function('window', 'console', `${ler('js/conferencia-real.js')}
    return { aplicarAvaliacao, faltaConfirmarPremio, jaConferidoNesteConcurso };`)(window, { log() {}, warn() {} });
}

test('Quadra marcada como conferida sem valor volta a ser conferida e revelada', () => {
  const c = conferencia();
  const b = { modalidade: 'megasena', dezenas: [1, 2, 3, 4, 50, 51], conferido: true, acertos: 4, revelado: true };
  assert.equal(c.faltaConfirmarPremio(b), true);
  c.aplicarAvaliacao(b, { concurso: 3098, dezenas: [1, 2, 3, 4, 5, 6], rateio: [{ acertos: 4, premio: 1200 }] });
  assert.equal(b.premioGanho, 1200);
  assert.equal(b.revelado, false);
  assert.equal(c.faltaConfirmarPremio(b), false);
});

test('Mês da Sorte vem da CAIXA como mesSorte e é reconhecido', () => {
  const c = conferencia();
  const b = { modalidade: 'diadesorte', dezenas: [1, 2, 3, 7, 8, 9, 11], mesDaSorte: 'Março' };
  assert.equal(c.aplicarAvaliacao(b, { concurso: 1, dezenas: [1, 20, 21, 22, 23, 24, 25], mesSorte: 'MARCO', rateio: [] }).acertouMes, true);
  assert.equal(b.premioGanho, 2.5);
});

test('Próximo concurso é buscado nas cinco loterias', () => {
  const s = ler('js/sorteios-reais.js');
  assert.match(s, /const modalidades = Object\.keys\(SORTEIOS_CALENDARIO\)/);
  for (const m of ['megasena', 'lotofacil', 'quina', 'lotomania', 'diadesorte']) assert.match(s, new RegExp(`${m}: \\{ dias`));
});

test('Histórico: 20 acertos da Lotomania não é gravado como 0', () => {
  const s = ler('scripts/atualizar-historico.mjs');
  const trecho = s.slice(s.indexOf('function extrairAcertos'), s.indexOf('function converter('));
  const extrair = new Function(`${trecho}; return extrairAcertos;`)();
  assert.equal(extrair('lotomania', { descricaoFaixa: '20 acertos', faixa: 1 }), 20);
  assert.equal(extrair('lotomania', { descricaoFaixa: '0 acertos', faixa: 7 }), 0);
});
