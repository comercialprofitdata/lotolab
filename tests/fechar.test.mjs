import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

globalThis.window = globalThis;
await import('../js/fechamento-motor.js');
const M = globalThis.fechamentoMotor;

test('fechamento serve para qualquer quantidade e a garantia é verdadeira', () => {
  for (const [mod, n] of [['megasena', 7], ['megasena', 9], ['megasena', 12], ['lotofacil', 17], ['quina', 10], ['diadesorte', 10]]) {
    const dezenas = Array.from({ length: n }, (_, i) => i * 2 + 3);
    const lista = M.opcoes(mod, dezenas);
    assert.ok(lista.length >= 2, `${mod} ${n} tem opções`);
    for (const o of lista) {
      const { jogos, garantia } = M.gerar(mod, dezenas, o);
      assert.equal(jogos.length, o.jogos);
      assert.ok(garantia >= o.garante);
      const r = M.REGRAS[mod];
      for (const j of jogos) {
        assert.equal(j.length, r.aposta);
        assert.ok(j.every((d) => dezenas.includes(d)), 'só usa as dezenas escolhidas');
      }
    }
    // Opções com menos jogos sempre garantem menos: nunca uma opção inútil.
    for (let i = 1; i < lista.length; i++) assert.ok(lista[i].jogos < lista[i - 1].jogos);
  }
});

test('fora dos limites não inventa fechamento', () => {
  assert.deepEqual(M.opcoes('megasena', [1, 2, 3, 4, 5, 6]), []);
  assert.deepEqual(M.opcoes('lotomania', Array.from({ length: 60 }, (_, i) => i)), []);
});

test('chance do grupo é a conta exata', () => {
  assert.equal(M.chanceDoGrupo('megasena', 10).umEm, Math.round(50063860 / 210));
});

test('tela Fechar: volante de 10 colunas, sorteio de verdade e salvar sem duplicar', () => {
  const js = fs.readFileSync('js/fechar.js', 'utf8');
  const css = fs.readFileSync('css/fluxo-jogo.css', 'utf8');
  assert.match(css, /\.fechar-volante \{[^}]*repeat\(10,/);
  assert.match(js, /crypto\.getRandomValues/);
  assert.doesNotMatch(js, /calcularFrequenciaHistorica/);
  assert.match(js, /Esses jogos já estão na Carteira/);
  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(html, /id="fechar-novo"/);
  assert.match(html, /js\/fechamento-tabela\.js[\s\S]*js\/fechamento-motor\.js[\s\S]*js\/fechar\.js/);
});

test('a tela Fechar nunca promete prêmio', () => {
  const js = fs.readFileSync('js/fechar.js', 'utf8');
  const textos = js.replace(/\.garante\b/g, '').replace(/Nenhuma opção garante prêmio/g, '');
  assert.doesNotMatch(textos, /\b[Gg]arant(e|imos|ido)\b/);
  assert.doesNotMatch(js, /Cobre até/);
  for (const [mod, n] of [['megasena', 12], ['lotofacil', 18]]) {
    for (const o of M.opcoes(mod, Array.from({ length: n }, (_, i) => i + 1))) {
      assert.match(o.texto, /Não é garantia de prêmio\.$/);
      assert.match(o.texto, /^O mais provável é não ganhar nada\./);
      assert.doesNotMatch(o.texto, /\bgarante\b/i);
    }
  }
});

test('Fechar sugere jogos sem repetir, das dezenas escolhidas, os de melhor nota primeiro', () => {
  const dezenas = [3, 8, 12, 19, 25, 31, 37, 44, 52, 58];
  const avaliar = (j) => ({ aprovadosCount: j.includes(3) ? 6 : 4, score: 50 });
  const r = M.sugerir('megasena', dezenas, 20, avaliar);
  assert.equal(r.total, 210);
  assert.equal(r.jogos.length, 20);
  assert.equal(new Set(r.jogos.map((x) => x.jogo.join())).size, 20);
  assert.ok(r.jogos.every((x) => x.jogo.length === 6 && x.jogo.every((d) => dezenas.includes(d))));
  assert.ok(r.jogos.every((x) => x.aprovados === 6), 'os de nota maior vêm primeiro');
  const grande = M.sugerir('megasena', Array.from({ length: 20 }, (_, i) => i + 1), 50, avaliar);
  assert.equal(grande.jogos.length, 50);
  const js = fs.readFileSync('js/fechar.js', 'utf8');
  assert.match(js, /volante-quad-/);
  assert.match(js, /As notas não aumentam a chance de ganhar/);
});
