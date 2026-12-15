// =========================================================================
// LOTOLAB — WEB PUSH REAL (VAPID + TWA)
// =========================================================================
(function () {
  'use strict';

  const PREFERENCIAS_CHAVE = 'lotolab_push_preferences';
  const MODALIDADES_SUPORTADAS = new Set(['megasena', 'lotofacil', 'quina', 'lotomania', 'diadesorte']);
  const PREFERENCIAS_PADRAO = Object.freeze({
    resultados: false,
    acumulados: false,
    conteudo: false,
    modalidades: ['megasena']
  });

  function base64UrlParaUint8Array(base64Url) {
    const pad = '='.repeat((4 - (base64Url.length % 4)) % 4);
    const b64 = (base64Url + pad).replace(/-/g, '+').replace(/_/g, '/');
    const raw = atob(b64);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  function normalizarPreferencias(preferencias) {
    const modalidades = Array.isArray(preferencias?.modalidades)
      ? [...new Set(preferencias.modalidades.filter((modalidade) => MODALIDADES_SUPORTADAS.has(modalidade)))]
      : [...PREFERENCIAS_PADRAO.modalidades];
    return {
      resultados: preferencias?.resultados === true,
      acumulados: preferencias?.acumulados === true,
      conteudo: preferencias?.conteudo === true,
      modalidades
    };
  }

  function temPreferencias(preferencias) {
    return preferencias.resultados || preferencias.acumulados || preferencias.conteudo;
  }

  function preferencias() {
    try {
      const salvas = localStorage.getItem(PREFERENCIAS_CHAVE);
      if (salvas) return normalizarPreferencias(JSON.parse(salvas));

      // Preserva o opt-in anterior de lembretes de sorteio, sem incluir conteúdo.
      if (localStorage.getItem('lotolab_aviso_20h30') === '1') {
        return { resultados: true, acumulados: true, conteudo: false, modalidades: ['megasena'] };
      }
    } catch (error) {
      console.warn('Não foi possível ler preferências de notificações:', error.message);
    }
    return { ...PREFERENCIAS_PADRAO, modalidades: [...PREFERENCIAS_PADRAO.modalidades] };
  }

  function salvarPreferencias(valor) {
    const salvas = normalizarPreferencias(valor);
    try {
      localStorage.setItem(PREFERENCIAS_CHAVE, JSON.stringify(salvas));
      localStorage.removeItem('lotolab_aviso_20h30');
      return { ok: true, preferencias: salvas };
    } catch (error) {
      console.error('Não foi possível salvar preferências de notificações:', error.message);
      return { ok: false, motivo: error.message };
    }
  }

  function suportado() {
    return typeof window !== 'undefined'
      && 'serviceWorker' in navigator
      && 'PushManager' in window
      && 'Notification' in window;
  }

  function chaveVapidConfigurada() {
    return window.NASA_SUPABASE_CONFIG?.pushEnabled === true
      && Boolean(window.NASA_SUPABASE_CONFIG?.vapidPublicKey);
  }

  async function salvarInscricaoNoSupabase(subscription, prefs) {
    const json = subscription.toJSON();
    const endpoint = json?.endpoint;
    const p256dh = json?.keys?.p256dh;
    const auth = json?.keys?.auth;
    if (!endpoint || !p256dh || !auth) {
      return { ok: false, motivo: 'A inscrição Push do aparelho está incompleta.' };
    }

    const cliente = typeof window.obterClienteSupabase === 'function' ? window.obterClienteSupabase() : null;
    if (!cliente) return { ok: false, motivo: 'A conexão com o serviço de notificações não está disponível.' };

    const plataforma = (window.matchMedia?.('(display-mode: standalone)').matches || document.referrer.startsWith('android-app://'))
      ? 'android_twa'
      : 'web';

    const { error } = await cliente.rpc('registrar_push_subscription', {
      p_endpoint: endpoint,
      p_p256dh: p256dh,
      p_auth: auth,
      p_plataforma: plataforma,
      p_preferencias: prefs
    });

    if (error) return { ok: false, motivo: error.message };
    return { ok: true };
  }

  // Só a parte técnica tem limite de tempo; a resposta da pessoa, não.
  function comLimite(promessa, etapa) {
    let relogio;
    const limite = new Promise((_, falhar) => {
      relogio = setTimeout(() => falhar(new Error(`Sem resposta: ${etapa}`)), 20000);
    });
    return Promise.race([promessa, limite]).finally(() => clearTimeout(relogio));
  }

  async function ativar(valor = preferencias(), aoMudarEtapa = () => {}) {
    const prefs = normalizarPreferencias(valor);
    const salvo = salvarPreferencias(prefs);
    if (!salvo.ok) return salvo;
    if (!temPreferencias(prefs)) return desativar();
    if (!suportado()) return { ok: false, motivo: 'Este navegador não oferece suporte a notificações Push.' };
    if (!chaveVapidConfigurada()) {
      return { ok: false, motivo: 'As notificações ainda não foram configuradas no servidor.' };
    }

    try {
      aoMudarEtapa('permissao');
      const permissao = Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
      if (permissao !== 'granted') {
        return { ok: false, motivo: 'A permissão de notificações foi negada no aparelho.' };
      }

      aoMudarEtapa('inscricao');
      const reg = await comLimite(navigator.serviceWorker.ready, 'app');
      let sub = await comLimite(reg.pushManager.getSubscription(), 'consulta');
      if (!sub) {
        sub = await comLimite(reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: base64UrlParaUint8Array(window.NASA_SUPABASE_CONFIG.vapidPublicKey)
        }), 'inscrição');
      }

      const resultado = await comLimite(salvarInscricaoNoSupabase(sub, prefs), 'servidor');
      if (!resultado.ok) return resultado;
      sincronizarJogos(sub);
      return { ok: true, modo: 'push_real' };
    } catch (error) {
      console.error('Não foi possível ativar notificações Push:', error.message);
      return { ok: false, motivo: error.message };
    }
  }

  // Envia só os números dos concursos com jogo salvo (nenhuma dezena), para o
  // aviso dizer "confira seu jogo". Roda ao abrir, ao salvar e ao sair do app.
  function concursosComJogo() {
    const lista = Array.isArray(window.carteiraJogos) ? window.carteiraJogos : [];
    const jogos = { megasena: [], lotofacil: [], quina: [], lotomania: [], diadesorte: [], virada: false };
    lista.forEach((jogo) => {
      if (!MODALIDADES_SUPORTADAS.has(jogo?.modalidade)) return;
      const alvo = String(jogo.concursoAlvo ?? jogo.concurso ?? '');
      if (jogo.modalidade === 'megasena' && /virada/i.test(alvo)) { jogos.virada = true; return; }
      const numero = Number(alvo.replace(/\D/g, ''));
      if (Number.isInteger(numero) && numero > 0 && numero < 100000) jogos[jogo.modalidade].push(numero);
    });
    ['megasena', 'lotofacil', 'quina', 'lotomania', 'diadesorte'].forEach((m) => {
      jogos[m] = [...new Set(jogos[m])].sort((a, b) => b - a).slice(0, 30);
    });
    return jogos;
  }

  let ultimoEnvioJogos = '';
  async function sincronizarJogos(inscricao) {
    try {
      if (!suportado() || !chaveVapidConfigurada()) return;
      const sub = inscricao || await Promise.race([
        navigator.serviceWorker.ready.then((reg) => reg.pushManager.getSubscription()),
        new Promise((pronto) => setTimeout(() => pronto(null), 3000))
      ]);
      if (!sub) return;
      const jogos = concursosComJogo();
      const assinatura = sub.endpoint + JSON.stringify(jogos);
      if (assinatura === ultimoEnvioJogos) return;
      const cliente = typeof window.obterClienteSupabase === 'function' ? window.obterClienteSupabase() : null;
      if (!cliente) return;
      const { error } = await cliente.rpc('informar_jogos_push', { p_endpoint: sub.endpoint, p_jogos: jogos });
      if (!error) ultimoEnvioJogos = assinatura;
    } catch (erro) {
      console.warn('Não foi possível informar os jogos para o aviso:', erro.message);
    }
  }

  let esperaSincronizar = null;
  function agendarSincronizacao() {
    clearTimeout(esperaSincronizar);
    esperaSincronizar = setTimeout(() => sincronizarJogos(), 1500);
  }
  if (typeof window.addEventListener === 'function' && typeof document !== 'undefined') {
    window.addEventListener('storage', agendarSincronizacao);
    document.addEventListener?.('visibilitychange', () => { if (document.hidden) sincronizarJogos(); });
    window.addEventListener('load', () => setTimeout(() => sincronizarJogos(), 5000));
  }

  async function desativar() {
    const salvo = salvarPreferencias(PREFERENCIAS_PADRAO);
    if (!salvo.ok) return salvo;
    if (!suportado()) return { ok: true };

    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!sub) return { ok: true };

      const endpoint = sub.endpoint;
      await sub.unsubscribe();
      const cliente = typeof window.obterClienteSupabase === 'function' ? window.obterClienteSupabase() : null;
      if (!cliente) return { ok: false, motivo: 'A conexão com o serviço de notificações não está disponível.' };
      const { error } = await cliente.rpc('desativar_push_subscription', { p_endpoint: endpoint });
      if (error) return { ok: false, motivo: error.message };
      return { ok: true };
    } catch (error) {
      console.error('Não foi possível desativar notificações Push:', error.message);
      return { ok: false, motivo: error.message };
    }
  }

  async function status() {
    const prefs = preferencias();
    if (!suportado()) return { suportado: false, ativo: false, preferencias: prefs };
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      return {
        suportado: true,
        permissao: Notification.permission,
        ativo: Boolean(sub),
        preferencias: prefs
      };
    } catch (error) {
      console.warn('Não foi possível consultar o estado das notificações:', error.message);
      return { suportado: true, permissao: Notification.permission, ativo: false, preferencias: prefs };
    }
  }

  window.pushReal = {
    suportado,
    ativar,
    desativar,
    status,
    preferencias,
    salvarPreferencias,
    chaveVapidConfigurada,
    sincronizarJogos: agendarSincronizacao
  };
})();
