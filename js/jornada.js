// ===================================================================
// JORNADA: toques, tempo em cada tela e jogos realmente salvos
// ===================================================================
// Responde "o que as pessoas fizeram e onde pararam". Nunca grava dezenas,
// nomes ou texto digitado: só o nome técnico do botão, sem números.

(function () {
  const ENVIO_MS = 5000;
  const LOTE_MAXIMO = 40;
  let fila = [];
  let relogio = null;

  function enfileirar(evento, detalhe) {
    if (typeof linhaDeUso !== 'function') return;
    try { fila.push(linhaDeUso(evento, detalhe)); } catch (_) { return; }
    if (fila.length >= LOTE_MAXIMO) enviar();
    else if (!relogio) relogio = setTimeout(enviar, ENVIO_MS);
  }

  // keepalive: o navegador termina o envio mesmo se a pessoa fechar o app.
  function enviar() {
    clearTimeout(relogio);
    relogio = null;
    const url = window.NASA_SUPABASE_CONFIG?.url;
    const chave = window.NASA_SUPABASE_CONFIG?.anonKey;
    if (!fila.length || !url || !chave) return;
    const linhas = fila;
    fila = [];
    fetch(`${url}/rest/v1/eventos_uso`, {
      method: 'POST',
      keepalive: true,
      headers: { apikey: chave, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(linhas)
    }).then((r) => { if (!r.ok) console.warn('Toques não registrados:', r.status); })
      .catch((erro) => console.warn('Toques não registrados:', erro?.message || erro));
  }
  window.enviarToquesPendentes = enviar;

  const limpar = (texto) => String(texto || '').replace(/[^\p{L}_ -]/gu, '').replace(/[ _-]{2,}/g, '-').trim().replace(/^-|-$/g, '').slice(0, 40);

  // Aqui o texto do botão pode trazer nome de pessoa ou de jogo.
  const AREAS_PESSOAIS = '#view-carteira, #view-bolao, header, aside, form, [id*="drawer"], [id*="perfil"], [id*="auth"], [id*="cadastro"], [id*="conta"]';

  function nomeDoBotao(el) {
    if (el.dataset?.medir) return limpar(el.dataset.medir);
    if (el.dataset?.destino) return limpar(`destino-${el.dataset.destino}`);
    if (el.id) return limpar(el.id);
    const acao = /^\s*(?:window\.)?([A-Za-z_]\w*)\(\s*(?:'([A-Za-z_]{1,20})')?/.exec(el.getAttribute('onclick') || '');
    if (acao) return acao[2] ? `${acao[1]}-${acao[2]}` : acao[1];
    if (el.closest(AREAS_PESSOAIS)) {
      return limpar(`${el.tagName.toLowerCase()}-${(el.getAttribute('class') || '').split(/\s+/)[0]}`);
    }
    return limpar(el.getAttribute('aria-label') || el.innerText) || el.tagName.toLowerCase();
  }

  const telaVisivel = () => [...document.querySelectorAll('[id^="view-"]')].find((v) => v.offsetParent)?.id.replace(/^view-|-new$/g, '') || 'inicio';

  function telaDoBotao(el) {
    const janela = el.closest('[role="dialog"], [id^="modal-"]');
    if (janela) return limpar(janela.id || janela.className.split(/\s+/)[0]) || 'janela';
    return telaVisivel();
  }

  let marcouDezenaEm = null;
  function aoTocar(evento) {
    // Um botão que aperta outro por código não é toque da pessoa.
    if (!evento.isTrusted) return;
    setTimeout(conferirTela, 300);
    const el = evento.target?.closest?.('button, a, summary, select, [role="button"], [onclick], input[type="checkbox"], input[type="radio"]');
    if (!el || el.closest('#painel-dono') || el.disabled) return;
    if (el.tagName === 'SELECT' && evento.type === 'click') return;
    const tela = telaDoBotao(el);
    // Dezena do volante: registra só que a pessoa marcou à mão, uma vez por visita à tela.
    if (/^\s*\d{1,3}\s*$/.test(el.textContent || '')) {
      if (marcouDezenaEm === tela) return;
      marcouDezenaEm = tela;
      enfileirar('tocou', `${tela}:numero`);
      return;
    }
    enfileirar('tocou', `${tela}:${nomeDoBotao(el)}`);
  }

  let telaAtual = null;
  let telaDesde = Date.now();
  function fecharTempo() {
    const segundos = Math.min(600, Math.round((Date.now() - telaDesde) / 1000));
    telaDesde = Date.now();
    if (segundos >= 2) enfileirar('tempo_tela', `${telaAtual || telaVisivel()}:${segundos}`);
  }

  // A barra inferior troca de tela sem passar por mudarAba. Aqui a troca é
  // percebida pelo que está visível, e contada se ainda não foi.
  function conferirTela(jaContada = false) {
    const nova = telaVisivel();
    if (nova === telaAtual) return;
    if (telaAtual) fecharTempo();
    telaAtual = nova;
    marcouDezenaEm = null;
    if (jaContada !== true) registrarEvento('abriu_tela', nova);
  }

  const totalNaCarteira = () => (typeof carteiraJogos !== 'undefined' && Array.isArray(carteiraJogos) ? carteiraJogos.length : 0);
  let salvando = false;

  // Conta quem salvou de verdade: só depois que o jogo entrou na Carteira.
  function acompanharSalvamento(nomeFuncao, origem) {
    const original = window[nomeFuncao];
    if (typeof original !== 'function') return;
    window[nomeFuncao] = function (...args) {
      if (salvando) return original.apply(this, args);
      salvando = true;
      const antes = totalNaCarteira();
      try {
        return original.apply(this, args);
      } finally {
        salvando = false;
        const destino = window.estaPlanejandoMegaVirada?.() && origem === 'gerar' ? 'virada' : origem;
        registrarEvento(totalNaCarteira() > antes ? 'salvou_jogo' : 'salvar_sem_efeito', destino);
      }
    };
  }

  document.addEventListener('click', aoTocar, true);
  document.addEventListener('change', (evento) => { if (evento.target?.tagName === 'SELECT') aoTocar(evento); }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      fecharTempo();
      enviar();
    } else {
      telaDesde = Date.now();
    }
  });

  document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
    conferirTela(true);
    const mudar = window.mudarAba;
    if (typeof mudar === 'function') {
      window.mudarAba = function (...args) {
        const resultado = mudar.apply(this, args);
        conferirTela(true);
        return resultado;
      };
    }
    Object.entries({
      marcarComoJogadoProximoConcurso: 'gerar',
      salvarJogoAtivoNaCarteira: 'gerar',
      salvarJogoNaCarteira: 'gerar',
      salvarTodasApostasLote: 'lote',
      salvarApostaIndividualLote: 'lote',
      salvarTodosFechamento: 'fechamento',
      salvarAprovadasScannerNaCarteira: 'scanner',
      aceitarSugestaoEImportar: 'sugestao',
      salvarPalpiteExpressHome: 'inicio'
    }).forEach(([nome, origem]) => acompanharSalvamento(nome, origem));
  }, 120));
})();
