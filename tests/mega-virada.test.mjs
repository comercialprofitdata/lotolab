import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

function extrair(codigo, inicioTexto, fimTexto) {
  const inicio = codigo.indexOf(inicioTexto);
  const fim = codigo.indexOf(fimTexto, inicio);
  assert.notEqual(inicio, -1, `Esperava encontrar: ${inicioTexto}`);
  assert.notEqual(fim, -1, `Esperava encontrar: ${fimTexto}`);
  return codigo.slice(inicio, fim);
}

test('destino da Mega da Virada é identificado como palpite, sem data ou concurso inventado', () => {
  const codigo = fs.readFileSync('js/whatsapp-share.js', 'utf8');
  const funcao = extrair(codigo, 'function obterDestinoJogo(modalidade) {', '\nwindow.obterDestinoJogo');
  const obterDestino = new Function(
    'window',
    'obterInfoProximoSorteio',
    `${funcao}\nreturn obterDestinoJogo;`
  )({ estaPlanejandoMegaVirada: () => true }, () => assert.fail('Não deve consultar concurso regular'));

  assert.deepEqual(obterDestino('megasena'), {
    concurso: 'Mega da Virada 2026',
    data: 'Data oficial a confirmar',
    status: 'Palpite planejado • não é aposta oficial',
    tipo: 'mega_virada_2026'
  });
});

test('modo de planejamento não registra o jogo como aposta realizada', () => {
  const codigo = fs.readFileSync('js/whatsapp-share.js', 'utf8');
  const funcao = extrair(codigo, 'function marcarComoJogadoProximoConcurso() {', '\nfunction salvarJogoAtivoNaCarteira');
  let salvouPalpite = false;
  const marcarComoJogado = new Function(
    'window',
    'salvarJogoAtivoNaCarteira',
    `${funcao}\nreturn marcarComoJogadoProximoConcurso;`
  )({ estaPlanejandoMegaVirada: () => true }, () => { salvouPalpite = true; });

  marcarComoJogado();

  assert.equal(salvouPalpite, true);
  assert.ok(funcao.indexOf('if (window.estaPlanejandoMegaVirada') < funcao.indexOf('registradoComoJogado: true'));
});

test('palpite da Mega da Virada não é classificado como concurso passado', () => {
  const codigo = fs.readFileSync('js/carteira-gestao.js', 'utf8');
  const funcao = extrair(codigo, '  window.concursoOuDataEhPassado = function', '\n\n  window.setFiltroTempoCarteira');
  const windowFalso = { baseConcursosMega: [{ concurso: 3081 }] };
  new Function('window', `${funcao}\nreturn true;`)(windowFalso);

  assert.equal(windowFalso.concursoOuDataEhPassado('Mega da Virada 2026', 'Data oficial a confirmar', 'megasena'), false);
  assert.equal(windowFalso.concursoOuDataEhPassado('#3080', '01/01/2026', 'megasena'), true);
});

test('carteira rotula o planejamento e exclui-o da correção de datas de concursos regulares', () => {
  const codigo = fs.readFileSync('js/carteira-gestao.js', 'utf8');

  assert.match(codigo, /const ehPlanoMegaVirada = mod === 'megasena'/);
  assert.match(codigo, /Palpite salvo • não é aposta oficial/);
  assert.match(codigo, /Palpites planejados/);
  assert.match(codigo, /não são comprovantes nem registros de apostas oficiais/);
});

test('compartilhamento e impressão mantêm o aviso de que o planejamento não é uma aposta oficial', () => {
  const carteira = fs.readFileSync('js/carteira-gestao.js', 'utf8');
  const impressao = fs.readFileSync('js/volante-impressao.js', 'utf8');
  const compartilhamento = fs.readFileSync('js/whatsapp-share.js', 'utf8');

  assert.match(compartilhamento, /não é comprovante nem registro de aposta oficial/);
  assert.match(carteira, /Palpites planejados/);
  assert.match(impressao, /contexto\.planejamento/);
  assert.match(impressao, /não é comprovante nem registro de aposta oficial/);
  assert.ok(impressao.includes("contexto.planejamento ? (jogos.length === 1 ? 'palpite' : 'palpites')"));
});

function carregarVirada({ base = [], salvos = null, agora = '2026-12-14T12:00:00-03:00' } = {}) {
  const window = { baseConcursosMega: base };
  const Relogio = class extends Date {
    constructor(...a) { super(...(a.length ? a : [agora])); }
    static now() { return new Date(agora).getTime(); }
  };
  new Function('window', 'obterSorteiosSalvos', 'Date', fs.readFileSync('js/mega-virada.js', 'utf8'))(window, () => salvos, Relogio);
  return window.megaVirada;
}

test('Virada 2026: concurso 3100 em 01/01/2027 às 11h, e a data da CAIXA prevalece', () => {
  assert.deepEqual([carregarVirada().info().data, carregarVirada().info().rotulo], ['01/01/2027', 'sexta, 01/01/2027, às 11h']);
  const outra = carregarVirada({ salvos: { megasena: { concurso: 3100, dataOficial: true, dataBR: '02/01/2027' } } });
  assert.equal(outra.info().rotulo, 'sábado, 02/01/2027');
});

test('Virada 2026: o nome não é lido como concurso 2026', () => {
  const v = carregarVirada();
  assert.equal(v.numeroDoBilhete({ modalidade: 'megasena', concursoAlvo: 'Mega da Virada 2026' }), 3100);
  assert.equal(v.numeroDoBilhete({ modalidade: 'megasena', concursoAlvo: '#3099' }), 3099);
  assert.equal(v.ehBilhete({ modalidade: 'lotofacil', concursoAlvo: '#3100' }), false);
});

test('Virada 2026: só vira o próximo sorteio depois do 3099, e acaba às 11h do dia 1º', () => {
  assert.equal(carregarVirada({ base: [{ concurso: 3098 }] }).ehProxima(), false);
  assert.equal(carregarVirada({ base: [{ concurso: 3099 }] }).ehProxima(), true);
  assert.equal(carregarVirada({ agora: '2026-12-31T23:59:00-03:00' }).realizada(), false);
  assert.equal(carregarVirada({ agora: '2027-01-01T11:01:00-03:00', base: [{ concurso: 3099 }] }).ehProxima(), false);
  assert.equal(carregarVirada({ agora: '2027-01-01T11:01:00-03:00' }).realizada(), true);
});

test('Aviso no celular reconhece a Virada pelo número do concurso', () => {
  const fn = fs.readFileSync('supabase/functions/enviar-push/index.ts', 'utf8');
  assert.match(fn, /CONCURSO_VIRADA = 3100/);
  assert.doesNotMatch(fn, /31\/12/);
});
