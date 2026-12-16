// Medição e preferências de cookies.
// Decisão do dono (15/12/2026): medir faz parte do app, sem aviso na entrada.
// Base: legítimo interesse (LGPD Art. 7º, IX), explicado na Privacidade,
// com saída fácil: window.abrirPreferenciasCookies() (botão na Privacidade).
// Decisão do dono (16/12/2026), após parecer da banca: anúncio PERSONALIZADO só para quem
// ligar na tela de preferências. Para todos os outros, anúncio não personalizado
// (a ANPD diz que legítimo interesse dificilmente serve para perfil de publicidade).
// Carregar SÍNCRONO no <head>, ANTES do snippet do Google Analytics.
(function () {
  'use strict';
  var CHAVE = 'lotolab_consentimento_v1';
  var CLARITY_ID = 'ztfqd8xv0s';

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    wait_for_update: 500
  });

  function ler() {
    try {
      var v = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      if (v && typeof v.analise === 'boolean' && typeof v.anuncios === 'boolean') return v;
    } catch (_) {}
    return null;
  }

  var clarityCarregado = false;
  function carregarClarity() {
    if (clarityCarregado) return;
    clarityCarregado = true;
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', CLARITY_ID);
    window.clarity('consent');
  }

  // escolha.anuncios = anúncios PERSONALIZADOS. Desligado: o anúncio continua, sem usar perfil.
  // Quem desliga tudo (análise e personalizados) também fica sem cookie de anúncio.
  function aplicar(escolha) {
    var recusouTudo = !escolha.analise && !escolha.anuncios;
    window.gtag('consent', 'update', {
      analytics_storage: escolha.analise ? 'granted' : 'denied',
      ad_storage: recusouTudo ? 'denied' : 'granted',
      ad_user_data: escolha.anuncios ? 'granted' : 'denied',
      ad_personalization: escolha.anuncios ? 'granted' : 'denied'
    });
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.requestNonPersonalizedAds = escolha.anuncios ? 0 : 1;
    if (escolha.analise) carregarClarity();
    else if (clarityCarregado && window.clarity) {
      try { window.clarity('consent', false); } catch (_) {}
    }
  }

  function salvar(analise, anuncios) {
    var escolha = { analise: !!analise, anuncios: !!anuncios, em: new Date().toISOString() };
    try { localStorage.setItem(CHAVE, JSON.stringify(escolha)); } catch (_) {}
    aplicar(escolha);
    fechar();
  }

  var PADRAO = { analise: true, anuncios: false };
  var salva = ler();
  aplicar(salva || PADRAO);

  var CSS =
    '.lgpd{position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;max-width:560px;margin:0 auto;' +
    'background:#0f172a;color:#f1f5f9;border:1px solid #334155;border-radius:14px;padding:16px;' +
    'font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.45)}' +
    '.lgpd p{margin:0 0 12px}.lgpd a{color:#6ee7b7}' +
    '.lgpd-acoes{display:flex;flex-wrap:wrap;gap:8px}' +
    '.lgpd button{font:inherit;font-weight:600;border-radius:10px;padding:10px 14px;cursor:pointer;min-height:44px;' +
    'border:1px solid #475569;background:transparent;color:#f1f5f9;flex:1 1 auto}' +
    '.lgpd button.lgpd-sim{background:#10b981;border-color:#10b981;color:#022c22}' +
    '.lgpd button:focus-visible{outline:3px solid #6ee7b7;outline-offset:2px}' +
    '.lgpd label{display:flex;gap:10px;align-items:flex-start;margin:0 0 10px}' +
    '.lgpd input{width:20px;height:20px;margin-top:2px;accent-color:#10b981;flex:none}';

  var caixa = null;
  function fechar() { if (caixa) { caixa.remove(); caixa = null; } }

  function abrir(detalhes) {
    fechar();
    if (!document.getElementById('lgpd-estilo')) {
      var s = document.createElement('style');
      s.id = 'lgpd-estilo'; s.textContent = CSS;
      document.head.appendChild(s);
    }
    var atual = ler() || PADRAO;
    caixa = document.createElement('div');
    caixa.className = 'lgpd';
    caixa.setAttribute('role', 'dialog');
    caixa.setAttribute('aria-label', 'Preferências de cookies');
    var privacidade = '/privacidade.html';
    if (detalhes) {
      caixa.innerHTML =
        '<p><strong>Escolha o que você aceita</strong></p>' +
        '<label><input type="checkbox" checked disabled> <span>Essenciais: fazem o app funcionar e guardam seus jogos no aparelho. Sempre ligados.</span></label>' +
        '<label><input type="checkbox" id="lgpd-analise"' + (atual.analise ? ' checked' : '') + '> <span>Análise: Google Analytics e Microsoft Clarity, para ver quais telas confundem e melhorar o app. Os campos digitados ficam ocultos.</span></label>' +
        '<label><input type="checkbox" id="lgpd-anuncios"' + (atual.anuncios ? ' checked' : '') + '> <span>Anúncios personalizados (Google). Vêm desligados: os anúncios aparecem sem usar seu perfil. Ligue só se quiser anúncios com base nos seus interesses.</span></label>' +
        '<div class="lgpd-acoes"><button type="button" class="lgpd-sim" data-a="salvar">Salvar escolha</button></div>';
    } else {
      caixa.innerHTML =
        '<p>Usamos cookies para medir o uso do app e mostrar anúncios. Você escolhe. ' +
        '<a href="' + privacidade + '">Saiba mais</a>.</p>' +
        '<div class="lgpd-acoes">' +
        '<button type="button" class="lgpd-sim" data-a="aceitar">Aceitar</button>' +
        '<button type="button" data-a="recusar">Recusar</button>' +
        '<button type="button" data-a="configurar">Configurar</button></div>';
    }
    caixa.addEventListener('click', function (e) {
      var a = e.target && e.target.getAttribute && e.target.getAttribute('data-a');
      if (a === 'aceitar') salvar(true, true);
      else if (a === 'recusar') salvar(false, false);
      else if (a === 'configurar') abrir(true);
      else if (a === 'salvar') salvar(
        document.getElementById('lgpd-analise').checked,
        document.getElementById('lgpd-anuncios').checked);
    });
    document.body.appendChild(caixa);
  }

  window.abrirPreferenciasCookies = function () { abrir(true); };

})();
