import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  MAX_PUSHES_PER_WEEK,
  categoriaPush,
  deveEnviarPush,
  personalizarPayloadPush,
  resultadoDisponivelNaData
} from '../supabase/functions/_shared/push-policy.js';

function criarStorage(inicial = {}) {
  const valores = new Map(Object.entries(inicial));
  return {
    getItem: (chave) => valores.get(chave) ?? null,
    setItem: (chave, valor) => valores.set(chave, String(valor)),
    removeItem: (chave) => valores.delete(chave)
  };
}

function carregarPush({ config = {}, storage = criarStorage(), respostaRpc = { error: null }, carteira = [], permissao } = {}) {
  const codigo = fs.readFileSync('js/push-real.js', 'utf8');
  const chamadasRpc = [];
  let pedidosPermissao = 0;
  const inscricao = {
    endpoint: 'https://push.example.test/device',
    toJSON: () => ({
      endpoint: 'https://push.example.test/device',
      keys: { p256dh: 'public-key', auth: 'auth-key' }
    }),
    unsubscribe: async () => true
  };
  const registration = {
    pushManager: {
      getSubscription: async () => null,
      subscribe: async () => inscricao
    }
  };
  const Notification = {
    permission: 'default',
    requestPermission: async () => {
      pedidosPermissao++;
      if (permissao) await permissao;
      Notification.permission = 'granted';
      return 'granted';
    }
  };
  const window = {
    NASA_SUPABASE_CONFIG: config,
    PushManager: {},
    Notification,
    carteiraJogos: carteira,
    matchMedia: () => ({ matches: false }),
    obterClienteSupabase: () => ({
      rpc: async (...args) => {
        chamadasRpc.push(args);
        return respostaRpc;
      }
    })
  };
  const navigator = { serviceWorker: { ready: Promise.resolve(registration) } };
  const api = new Function(
    'window',
    'navigator',
    'Notification',
    'localStorage',
    'document',
    'atob',
    'Uint8Array',
    'console',
    `${codigo}\nreturn window.pushReal;`
  )(
    window,
    navigator,
    Notification,
    storage,
    { referrer: '' },
    (valor) => Buffer.from(valor, 'base64').toString('binary'),
    Uint8Array,
    { warn() {}, error() {} }
  );
  return { api, storage, chamadasRpc, get pedidosPermissao() { return pedidosPermissao; } };
}

test('Push usa preferências explícitas e migra o opt-in antigo sem habilitar conteúdo', () => {
  const novo = carregarPush();
  assert.deepEqual(novo.api.preferencias(), {
    resultados: false,
    acumulados: false,
    conteudo: false,
    modalidades: ['megasena']
  });

  const legado = carregarPush({ storage: criarStorage({ lotolab_aviso_20h30: '1' }) });
  assert.deepEqual(legado.api.preferencias(), {
    resultados: true,
    acumulados: true,
    conteudo: false,
    modalidades: ['megasena']
  });

  const salvo = novo.api.salvarPreferencias({ resultados: true, acumulados: false, conteudo: true });
  assert.equal(salvo.ok, true);
  assert.deepEqual(novo.api.preferencias(), {
    resultados: true,
    acumulados: false,
    conteudo: true,
    modalidades: ['megasena']
  });
});

test('Push não solicita permissão do aparelho antes da ativação em produção', async () => {
  const push = carregarPush({ config: { vapidPublicKey: 'AQID', pushEnabled: false } });
  const resultado = await push.api.ativar({ resultados: true });

  assert.equal(resultado.ok, false);
  assert.match(resultado.motivo, /servidor/);
  assert.equal(push.pedidosPermissao, 0);
  assert.equal(push.chamadasRpc.length, 0);
  assert.deepEqual(push.api.preferencias(), {
    resultados: true,
    acumulados: false,
    conteudo: false,
    modalidades: ['megasena']
  });
});

test('Inscrição Push sincroniza preferências selecionadas com o Supabase', async () => {
  const push = carregarPush({ config: { vapidPublicKey: 'AQID', pushEnabled: true } });
  const preferencias = {
    resultados: true,
    acumulados: true,
    conteudo: false,
    modalidades: ['megasena', 'lotofacil']
  };

  const resultado = await push.api.ativar(preferencias);

  assert.deepEqual(resultado, { ok: true, modo: 'push_real' });
  await new Promise((pronto) => setTimeout(pronto, 0));
  assert.equal(push.chamadasRpc.length, 2);
  assert.equal(push.chamadasRpc[0][0], 'registrar_push_subscription');
  assert.deepEqual(push.chamadasRpc[0][1].p_preferencias, preferencias);
  assert.equal(push.chamadasRpc[1][0], 'informar_jogos_push');
  assert.deepEqual(push.chamadasRpc[1][1].p_jogos, { megasena: [], lotofacil: [], virada: false });
});

test('Falha ao registrar inscrição é apresentada, não reportada como ativação bem-sucedida', async () => {
  const push = carregarPush({
    config: { vapidPublicKey: 'AQID', pushEnabled: true },
    respostaRpc: { error: { message: 'schema pendente' } }
  });

  const resultado = await push.api.ativar({ resultados: true });

  assert.equal(resultado.ok, false);
  assert.equal(resultado.motivo, 'schema pendente');
});

test('Resultado, acumulado e conteúdo respeitam categorias escolhidas', () => {
  const resultado = { acumulado: false };
  const acumulado = { acumulado: true };

  assert.equal(deveEnviarPush({ resultados: true }, 'resultado', resultado), true);
  assert.equal(deveEnviarPush({ acumulados: true }, 'resultado', resultado), false);
  assert.equal(deveEnviarPush({ acumulados: true }, 'resultado', acumulado), true);
  assert.equal(deveEnviarPush({ conteudo: true }, 'quiz'), true);
  assert.equal(deveEnviarPush({ resultados: true }, 'quiz'), false);
  assert.equal(categoriaPush('resultado'), 'resultado');
  assert.equal(categoriaPush('resultado_diario'), 'resultado');
  assert.equal(categoriaPush('acumulado'), 'acumulado');
  assert.equal(categoriaPush('quiz'), 'conteudo');
});

test('Resumo diário respeita as modalidades selecionadas e envia somente resultados da data atual', () => {
  const payload = {
    resultadosPorModalidade: {
      megasena: { disponivel: true, nome: 'Mega-Sena', concurso: 1, dezenas: '01 · 02', acumulado: false },
      lotofacil: { disponivel: true, nome: 'Lotofácil', concurso: 2, dezenas: '03 · 04', acumulado: false }
    }
  };

  assert.equal(
    deveEnviarPush({ resultados: true, modalidades: ['megasena'] }, 'resultado_diario', payload),
    true
  );
  assert.equal(
    deveEnviarPush({ resultados: true, modalidades: ['quina'] }, 'resultado_diario', payload),
    false
  );
  const personalizado = personalizarPayloadPush(
    { resultados: true, modalidades: ['lotofacil'] },
    'resultado_diario',
    payload
  );
  assert.equal(personalizado.title, '🎯 Resultados de ontem');
  assert.match(personalizado.body, /Lotofácil #2: 03 · 04/);
  assert.doesNotMatch(personalizado.body, /Mega-Sena/);
  assert.equal(
    resultadoDisponivelNaData(
      { dataApuracao: '07/12/2026', numero: 123, listaDezenas: ['01'] },
      '07/12/2026'
    ),
    true
  );
  assert.equal(
    resultadoDisponivelNaData(
      { dataApuracao: '06/12/2026', numero: 122, listaDezenas: ['01'] },
      '07/12/2026'
    ),
    false
  );
});

test('Push de acumulado não revela acumulado a quem escolheu somente resultados', () => {
  const payload = {
    title: 'Resultado Mega-Sena',
    body: 'Dezenas e acumulado.',
    resultadoBody: 'Dezenas sorteadas.',
    acumuladoTitle: 'Mega-Sena acumulou',
    acumuladoBody: 'Próximo prêmio estimado.',
    acumulado: true
  };

  assert.equal(
    personalizarPayloadPush({ resultados: true }, 'resultado', payload).body,
    'Dezenas sorteadas.'
  );
  assert.equal(
    personalizarPayloadPush({ acumulados: true }, 'resultado', payload).title,
    'Mega-Sena acumulou'
  );
  assert.equal(
    personalizarPayloadPush({ resultados: true, acumulados: true }, 'resultado', payload).body,
    'Dezenas e acumulado.'
  );
});

test('Resumo diário limita resultados a seis dias e uma mensagem de conteúdo por semana', () => {
  const sql = fs.readFileSync('supabase/schema-push-notifications.sql', 'utf8');
  assert.equal(MAX_PUSHES_PER_WEEK, 7);
  assert.match(sql, /week_start DATE NOT NULL/);
  assert.match(sql, /date_trunc\('week', NOW\(\) AT TIME ZONE 'America\/Sao_Paulo'\)/);
  assert.match(sql, /push_weekly_usage\.total < p_limite/);
  assert.match(sql, /total - public\.push_weekly_usage\.conteudo_total < 6/);
  assert.match(sql, /NOT \(data_atual = ANY\(public\.push_weekly_usage\.resultados_dias\)\)/);
  assert.match(sql, /conteudo_total < 1/);
  assert.match(sql, /p_limite < 1[\s\S]*p_limite > 7/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.reservar_push_semanal\(TEXT, TEXT, INTEGER\) TO service_role/);
});

test('Workflow consulta resultados diariamente e mantém o quiz semanal opcional', () => {
  const workflow = fs.readFileSync('.github/workflows/push-diario.yml', 'utf8');
  assert.match(workflow, /cron: '0 12 \* \* 0'/);
  assert.match(workflow, /cron: '5 12 \* \* \*'/);
  assert.doesNotMatch(workflow, /cron: '0 12 \* \* \*'/);
  assert.match(workflow, /tipo=resultado_diario/);
  assert.match(workflow, /PUSH_NOTIFICATIONS_ENABLED=true[\s\S]*?exit 1/);
  assert.match(workflow, /PUSH_ADMIN_SECRET ainda não configurada[\s\S]*?exit 1/);
});

test('aviso diz "seu jogo" só quando há jogo salvo naquele concurso', () => {
  const payload = {
    url: './#carteira',
    resultadosPorModalidade: {
      megasena: { disponivel: true, nome: 'Mega-Sena', concurso: 3097, dezenas: '01 · 02', acumulado: false }
    }
  };
  const base = { resultados: true, acumulados: true, modalidades: ['megasena'] };
  const comJogo = personalizarPayloadPush({ ...base, jogos: { megasena: [3097] } }, 'resultado_diario', payload);
  assert.equal(comJogo.title, '🎯 Saiu o resultado do seu jogo de ontem');
  assert.match(comJogo.body, /#3097 \(você tem jogo\)/);
  const outroConcurso = personalizarPayloadPush({ ...base, jogos: { megasena: [3090] } }, 'resultado_diario', payload);
  assert.equal(outroConcurso.title, '🎯 Resultados de ontem');
  const virada = personalizarPayloadPush({ ...base, jogos: { virada: true } }, 'resultado_diario',
    { ...payload, resultadosPorModalidade: { megasena: { ...payload.resultadosPorModalidade.megasena, especial: true } } });
  assert.equal(virada.title, '🎯 Saiu o resultado do seu jogo de ontem');
});

const CONFIG_PUSH = { pushEnabled: true, vapidPublicKey: 'AQAB' };
const PREFS_PUSH = { resultados: true, acumulados: true, conteudo: false, modalidades: ['megasena', 'lotofacil'] };

test('Push informa o número dos concursos com jogo salvo, mesmo com # na frente', async () => {
  const push = carregarPush({
    config: CONFIG_PUSH,
    carteira: [
      { modalidade: 'megasena', concursoAlvo: '#3099' },
      { modalidade: 'megasena', concursoAlvo: 'Mega da Virada 2026' },
      { modalidade: 'lotofacil', concursoAlvo: '#3854' },
      { modalidade: 'lotofacil', concursoAlvo: 'Próximo Oficial' }
    ]
  });
  assert.equal((await push.api.ativar(PREFS_PUSH)).ok, true);
  await new Promise((r) => setTimeout(r, 20));
  const envio = push.chamadasRpc.find(([nome]) => nome === 'informar_jogos_push');
  assert.deepEqual(envio[1].p_jogos, { megasena: [3099], lotofacil: [3854], virada: true });
});

test('Push espera a pessoa responder à permissão além de 20 segundos', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let responder;
  const etapas = [];
  const push = carregarPush({ config: CONFIG_PUSH, permissao: new Promise((r) => { responder = r; }) });
  const ativacao = push.api.ativar(PREFS_PUSH, (etapa) => etapas.push(etapa));
  t.mock.timers.tick(60000);
  await Promise.resolve();
  assert.deepEqual(etapas, ['permissao']);
  responder();
  assert.equal((await ativacao).ok, true);
  assert.deepEqual(etapas, ['permissao', 'inscricao']);
});
