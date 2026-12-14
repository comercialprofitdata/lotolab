import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(path, 'utf8');

function carregarAcessoGratuito() {
  const janela = {};
  const documento = { addEventListener() {} };
  const armazenamento = { getItem() { return null; }, setItem() {} };
  const codigo = `${read('js/cadastro.js')}\nreturn window;`;
  return new Function('window', 'document', 'localStorage', 'toast', 'setTimeout', codigo)(
    janela,
    documento,
    armazenamento,
    () => {},
    () => {}
  );
}

test('visitantes podem gerar jogos e salvar sem cadastro ou créditos', () => {
  const janela = carregarAcessoGratuito();
  assert.equal(janela.exigirLeadAntesDeSalvar(), true);
  assert.equal(janela.limitarGeracaoGratuita(25), 25);
  assert.equal(janela.__ultimaGeracaoBloqueada, false);
});

test('a tela não carrega checkout, billing, cupons ou paywall', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /js\/(?:checkout-asaas|play-billing|upgrade-modal|vip)\.js/);
  assert.doesNotMatch(html, /selo-pro-qtd|banner-cta-pro-volante|Conhecer recursos/);
  assert.doesNotMatch(read('js/fluxo-jogo.js'), /Ver planos|abrirModalPaywall/);
  assert.match(html, /RECURSOS GRATUITOS/);
  assert.match(html, /js\/assinatura\.js/, 'o cancelamento de contratos anteriores continua disponível');
});

test('bolões liberam até 50 jogos e não apresentam uma opção PRO', () => {
  const janela = {};
  const documento = { addEventListener() {}, getElementById: () => null };
  const armazenamento = { getItem: () => '[]', setItem() {} };
  new Function('window', 'document', 'localStorage', read('js/bolao.js'))(janela, documento, armazenamento);

  assert.equal(janela.bolaoRegras.MAX_JOGOS_POR_BOLO, 50);
  assert.doesNotMatch(read('js/bolao.js'), /pro_mais|LIMITE_GRATIS|ehPro\(\)/);
});

test('service worker não pré-carrega scripts de venda desativados', () => {
  const sw = read('sw.js');
  assert.doesNotMatch(sw, /checkout-asaas|play-billing|upgrade-modal|contexto-loja|creditos-gratis|js\/vip\.js/);
});
