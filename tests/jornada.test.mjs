import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

function montar() {
  const ouvintes = {};
  const eventos = [];
  const enviados = [];
  const window = { NASA_SUPABASE_CONFIG: { url: 'https://x', anonKey: 'k' } };
  const document = {
    visibilityState: 'visible',
    addEventListener: (nome, fn) => { ouvintes[nome] = fn; },
    querySelectorAll: () => [{ id: 'view-inicio-new', offsetParent: null }, { id: 'view-volante', offsetParent: {} }]
  };
  const carteiraJogos = [];
  window.marcarComoJogadoProximoConcurso = () => { if (window.planejando) window.salvarJogoAtivoNaCarteira(); else if (!window.semConcurso) carteiraJogos.unshift({}); };
  window.salvarJogoAtivoNaCarteira = () => { carteiraJogos.unshift({}); };
  window.estaPlanejandoMegaVirada = () => Boolean(window.planejando);
  new Function('window', 'document', 'carteiraJogos', 'registrarEvento', 'linhaDeUso', 'fetch', 'setTimeout', 'clearTimeout',
    fs.readFileSync('js/jornada.js', 'utf8'))(window, document, carteiraJogos,
    (e, d) => eventos.push([e, d]), (evento, detalhe) => ({ evento, detalhe }),
    async (url, o) => { enviados.push(...JSON.parse(o.body)); return { ok: true }; }, (fn, ms) => { if (ms === 120) fn(); return 1; }, () => {});
  ouvintes.DOMContentLoaded();
  const tocar = (el) => ouvintes.click({ type: 'click', isTrusted: true, target: { closest: () => ({ tagName: 'BUTTON', textContent: '', innerText: '', getAttribute: () => null, closest: () => null, ...el }) } });
  return { window, eventos, enviados, tocar };
}

test('Jornada: conta o salvamento uma vez, pelo destino certo, e só se salvou', () => {
  const { window, eventos } = montar();
  window.marcarComoJogadoProximoConcurso();
  window.planejando = true;
  window.marcarComoJogadoProximoConcurso();
  window.salvarJogoAtivoNaCarteira();
  window.planejando = false;
  window.semConcurso = true;
  window.marcarComoJogadoProximoConcurso();
  assert.deepEqual(eventos, [['salvou_jogo', 'gerar'], ['salvou_jogo', 'virada'], ['salvou_jogo', 'virada'], ['salvar_sem_efeito', 'gerar']]);
});

test('Jornada: toques nunca levam dezenas nem nome de pessoa', () => {
  const { window, enviados, tocar } = montar();
  tocar({ textContent: '07', id: 'dezena-07' });
  tocar({ textContent: '42' });
  tocar({ id: 'btn-apagar-17342' });
  tocar({ innerText: 'Remover Maria', closest: (s) => (s.includes('#view-bolao') ? {} : null), getAttribute: (a) => (a === 'class' ? 'bolao-remover' : null) });
  tocar({ getAttribute: (a) => (a === 'onclick' ? "mudarAba('carteira')" : null) });
  tocar({ id: 'x', closest: (s) => (s === '#painel-dono' ? {} : null) });
  window.enviarToquesPendentes();
  assert.deepEqual(enviados.map((e) => e.detalhe), ['volante:numero', 'volante:btn-apagar', 'volante:button-bolao-remover', 'volante:mudarAba-carteira']);
});

test('Painel de jornada exige a conta do dono', () => {
  const sql = fs.readFileSync('supabase/migrations/20261214120000_painel_jornada.sql', 'utf8');
  assert.match(sql, /if not public\.is_owner\(\) then\s+raise exception/);
  assert.match(sql, /revoke all on function public\.painel_jornada\(integer\) from public, anon/);
});
