import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function montar(salvo = {}) {
  const guardado = { ...salvo };
  const container = { innerHTML: '' };
  const contexto = {
    console, Intl, Date, setTimeout: () => {},
    localStorage: { getItem: (k) => guardado[k] ?? null, setItem: (k, v) => { guardado[k] = v; } },
    document: {
      getElementById: (id) => (id === 'container-bilhetes-salvos' ? container : null),
      querySelector: () => null, addEventListener: () => {}
    },
    addEventListener: () => {}, location: { search: '' },
    custoDoBilhete: () => 6
  };
  contexto.window = contexto;
  vm.createContext(contexto);
  vm.runInContext(fs.readFileSync('js/carteira-gestao.js', 'utf8'), contexto);
  return { w: contexto, container, guardado };
}

const dia = (soma) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + soma); return d.toLocaleDateString('pt-BR'); };
const jogo = (id, concursoAlvo, data, extra = {}) => ({ id, modalidade: 'megasena', concursoAlvo, data, dezenas: [1, 2, 3, 4, 5, 6], ...extra });
const lista = () => [
  jogo(1, '#100', '10/01/2025'),
  jogo(2, '#901', dia(5)),
  jogo(3, 'Mega da Virada 2026', 'Data oficial a confirmar'),
  jogo(4, '#105', '20/01/2025'),
  jogo(5, '#900', dia(2)),
  jogo(6, '#110', '05/02/2025', { premioGanho: 50, conferido: true, acertos: 4 }),
  jogo(7, '#902', '—')
];
const posicoes = (html, textos) => textos.map((t) => { const p = html.indexOf(t); assert.notEqual(p, -1, `faltou ${t}`); return p; });
const crescente = (v) => assert.deepEqual(v, [...v].sort((a, b) => a - b));

test('carteira: próximo sorteio no topo, sem data e Virada no fim, meses do mais recente ao mais antigo', () => {
  const { w, container } = montar();
  w.carteiraJogos = lista();
  w.renderizarCarteiraInteligente();
  crescente(posicoes(container.innerHTML, ['Próximos sorteios', '#900', '#901', '#902', 'Mega da Virada 2026', 'Já sorteados', 'Fevereiro 2025', 'Janeiro 2025']));
  assert.equal(container.innerHTML.split('corpo-bilhetes-grupo').length - 1, 1, 'só o próximo sorteio começa aberto');
  assert.ok(!container.innerHTML.includes('#110'), 'mês antigo começa fechado');
  assert.match(container.innerHTML, /carteira-mes-premio/, 'prêmio aparece com o mês fechado');
});

test('carteira: abrir mês ordena os sorteados e a escolha sobrevive à reabertura', () => {
  const { w, container, guardado } = montar();
  w.carteiraJogos = lista();
  w.renderizarCarteiraInteligente();
  w.alternarGrupoCarteira('mes:2025-01');
  crescente(posicoes(container.innerHTML, ['Janeiro 2025', '#105', '#100']));

  const outra = montar(guardado);
  outra.w.carteiraJogos = lista();
  outra.w.renderizarCarteiraInteligente();
  assert.ok(outra.container.innerHTML.includes('#105'));
  outra.w.alternarGrupoCarteira('mes:2025-01');
  assert.ok(!outra.container.innerHTML.includes('#105'));
});

test('carteira: busca acha jogo em mês fechado e nenhum jogo se perde na lista', () => {
  const { w, container } = montar();
  w.carteiraJogos = lista();
  w.carteiraFiltros.busca = '#100';
  w.renderizarCarteiraInteligente();
  assert.ok(container.innerHTML.includes('corpo-bilhetes-grupo'));
  w.carteiraFiltros.busca = '';
  w.carteiraFiltros.modo = 'lista';
  w.renderizarCarteiraInteligente();
  assert.equal(container.innerHTML.split('card-bilhete-individual').length - 1, 7);
  assert.equal(w.carteiraJogos.length, 7);
});
