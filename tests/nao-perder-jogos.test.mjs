import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Conta com a Carteira vazia não perde o jogo salvo (as duas listas são a mesma)', () => {
  const codigo = fs.readFileSync('js/carteira-gestao.js', 'utf8').replace(/\r\n/g, '\n');
  const inicio = codigo.indexOf('  function trocarListaCarteira(');
  const fim = codigo.indexOf('  const MESES =', inicio);
  for (const guardado of [null, '[]']) {
    const r = new Function('window', 'localStorage', 'usuarioSessao', 'obterChaveCarteiraAtiva', `
      let carteiraJogos = [];
      window.carteiraJogos = carteiraJogos;
      ${codigo.slice(inicio, fim)}
      obterListaCarteira();
      carteiraJogos.unshift({ id: 1 });
      return { iguais: carteiraJogos === window.carteiraJogos, total: window.carteiraJogos.length };
    `)({}, { getItem: () => guardado }, { email: 'a@b.com', tipo: 'free' }, () => 'x');
    assert.deepEqual(r, { iguais: true, total: 1 });
  }
});
