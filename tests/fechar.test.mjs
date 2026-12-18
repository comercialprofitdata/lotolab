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
