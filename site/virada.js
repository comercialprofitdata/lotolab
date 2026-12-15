// Página da Mega da Virada: contagem, estimativa da CAIXA, conferidor e histórico.
// Datas conferidas na CAIXA Notícias (03/11/2026): apostas até 22h de 31/12/2026,
// sorteio 01/01/2027 às 11h (Brasília). Concurso 3100.
(function () {
  'use strict';
  var CONCURSO = 3100;
  var FIM_APOSTAS = new Date('2026-12-31T22:00:00-03:00');
  var SORTEIO = new Date('2027-01-01T11:00:00-03:00');
  var API = 'https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena/';
  var ESPELHO = 'https://loteriascaixa-api.herokuapp.com/api/megasena/';
  var CHAVE = 'lotolab_virada_jogo_v1';
  var VIRADAS = window.VIRADAS || [];

  var $ = function (id) { return document.getElementById(id); };
  var dois = function (n) { return String(n).padStart(2, '0'); };
  var reais = function (v) { return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  var milhoes = function (v) {
    var m = Number(v) / 1e6;
    return m >= 1000 ? 'R$ ' + (m / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' bilhão'
      : 'R$ ' + m.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' milhões';
  };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  function buscar(sufixo) {
    return fetch(API + sufixo, { headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () {
        return fetch(ESPELHO + (sufixo || 'latest')).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
          .then(function (d) {
            return {
              numero: d.concurso, dataApuracao: d.data, listaDezenas: d.dezenas || [],
              numeroConcursoProximo: d.proximoConcurso, valorEstimadoProximoConcurso: d.valorEstimadoProximoConcurso,
              listaRateioPremio: (d.premiacoes || []).map(function (p) { return { faixa: p.faixa, descricaoFaixa: p.descricao, numeroDeGanhadores: p.ganhadores, valorPremio: p.valorPremio }; }),
              listaMunicipioUFGanhadores: (d.localGanhadores || []).map(function (l) { return { municipio: l.municipio, uf: l.uf, ganhadores: l.ganhadores }; })
            };
          });
      });
  }

  // ---------- Contagem ----------
  function contar() {
    var agora = new Date();
    var alvo, rotulo;
    if (agora < FIM_APOSTAS) { alvo = FIM_APOSTAS; rotulo = 'para o fim das apostas (31/12, 22h)'; }
    else if (agora < SORTEIO) { alvo = SORTEIO; rotulo = 'para o sorteio (01/01, 11h)'; }
    else { $('contagem').innerHTML = '<span class="figura">Sorteado</span><span class="rotulo">veja o resultado abaixo</span>'; return; }
    var s = Math.max(0, Math.floor((alvo - agora) / 1000));
    var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    var txt = d > 0 ? d + 'd ' + h + 'h' : h + 'h ' + dois(m) + 'min';
    $('contagem').innerHTML = '<span class="figura">' + txt + '</span><span class="rotulo">' + rotulo + '</span>';
  }

  // ---------- Volante ----------
  var marcadas = new Set();
  try { (JSON.parse(localStorage.getItem(CHAVE) || '[]') || []).forEach(function (n) { if (n >= 1 && n <= 60) marcadas.add(n); }); } catch (_) {}
  var resultado = null; // dezenas do 3100, quando sair

  function desenhar() {
    var h = '';
    for (var n = 1; n <= 60; n++) {
      var on = marcadas.has(n);
      h += '<button type="button" class="dz' + (on ? ' on' : '') + '" data-dz="' + n + '" aria-pressed="' + on + '">' + dois(n) + '</button>';
    }
    $('volante').innerHTML = h;
    var q = marcadas.size;
    $('contador').textContent = q < 6 ? 'Marque de 6 a 20 números. Marcados: ' + q + '.' : q + ' números marcados.';
    $('btn-conferir').disabled = q < 6;
    try { localStorage.setItem(CHAVE, JSON.stringify(Array.from(marcadas))); } catch (_) {}
  }

  function combinacoes(n, k) { var r = 1; for (var i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); }

  function conferir() {
    var jogo = Array.from(marcadas).sort(function (a, b) { return a - b; });
    var q = jogo.length;
    var preco = combinacoes(q, 6) * 6;
    var h = '';
    if (resultado) {
      var acertos = jogo.filter(function (n) { return resultado.indexOf(n) >= 0; }).length;
      h += '<p class="veredito-frase">Na Virada 2026 você acertou <strong>' + acertos + '</strong> de 6.</p>';
    } else {
      h += '<p class="veredito-frase">O resultado sai em 01/01, às 11h. Seus números ficam guardados neste aparelho.</p>';
    }
    // Teste honesto com o passado: mesmos números nas Viradas de 2009 a 2025.
    var melhor = 0, anoMelhor = null, cont = { 4: 0, 5: 0, 6: 0 };
    VIRADAS.forEach(function (v) {
      var a = jogo.filter(function (n) { return v.dz.indexOf(n) >= 0; }).length;
      if (a > melhor) { melhor = a; anoMelhor = v.ano; }
      if (a >= 4) cont[Math.min(a, 6)]++;
    });
    h += '<p>Se esses números tivessem sido jogados nas ' + VIRADAS.length + ' Viradas de 2009 a 2025, o melhor resultado seria <strong>' + melhor + ' acerto' + (melhor === 1 ? '' : 's') + '</strong>' + (anoMelhor ? ' (' + anoMelhor + ')' : '') + '.';
    if (cont[4] + cont[5] + cont[6] === 0) h += ' Nenhuma quadra.';
    h += ' Isso não muda a chance deste ano: cada sorteio é independente.</p>';
    h += '<p class="nota">Esta aposta de ' + q + ' números custa ' + reais(preco) + ' na CAIXA.</p>';
    h += '<div class="acoes"><a class="btn btn--primary" href="../">Guardar e ser avisado</a></div>';
    $('veredito').innerHTML = h;
  }

  // ---------- Histórico ----------
  function historico() {
    if (!VIRADAS.length) return;
    var linhas = VIRADAS.map(function (v) {
      var cid = v.c.map(function (c) { return c[1] === '--' || !c[1] ? 'internet' : (c[0] ? esc(c[0].toLowerCase().replace(/(^|\s)\S/g, function (l) { return l.toUpperCase(); })) + '/' : '') + c[1]; });
      var unicas = cid.filter(function (x, i) { return cid.indexOf(x) === i; });
      return '<tr><td class="num">' + v.ano + '</td><td class="num">' + v.dz.map(dois).join(' ') + '</td><td class="num">' + v.g + '</td><td class="num">' + milhoes(v.p) + '</td><td class="so-largo">' + (unicas.join(', ') || 'não informado') + '</td></tr>';
    }).join('');
    $('historico').innerHTML = '<div class="rolagem"><table class="folha"><thead><tr><th scope="col">Ano</th><th scope="col">Dezenas</th><th scope="col">Ganhadores</th><th scope="col">Cada um levou</th><th scope="col" class="so-largo">Onde</th></tr></thead><tbody>' + linhas + '</tbody></table></div>';

    var uf = {};
    VIRADAS.forEach(function (v) { v.c.forEach(function (c) { var k = c[1] && c[1] !== '--' ? c[1] : 'Internet'; uf[k] = (uf[k] || 0) + (c[2] || 1); }); });
    var top = Object.keys(uf).sort(function (a, b) { return uf[b] - uf[a]; }).slice(0, 8);
    $('estados').innerHTML = '<ol class="ranking">' + top.map(function (k) { return '<li><strong>' + k + '</strong> ' + uf[k] + ' aposta' + (uf[k] > 1 ? 's' : '') + ' premiada' + (uf[k] > 1 ? 's' : '') + '</li>'; }).join('') + '</ol>';
  }

  // ---------- Estimativa e resultado ----------
  function mostrarResultado(d) {
    var linhas = (d.listaRateioPremio || []).map(function (f) {
      var valor = Number(f.valorPremio) > 0 ? reais(f.valorPremio) : 'valor ainda não publicado';
      return '<tr><td>' + esc(f.descricaoFaixa) + '</td><td class="num">' + Number(f.numeroDeGanhadores || 0).toLocaleString('pt-BR') + '</td><td class="num">' + valor + '</td></tr>';
    }).join('');
    var locais = (d.listaMunicipioUFGanhadores || []).map(function (c) { return c.uf === '--' ? 'internet' : esc(c.municipio) + '/' + esc(c.uf); });
    $('virada-resultado').innerHTML = '<p class="estado">Sorteado em ' + esc(d.dataApuracao) + '. Dezenas:</p>' +
      '<div class="dezenas">' + d.listaDezenas.map(function (n) { return '<span>' + esc(n) + '</span>'; }).join('') + '</div>' +
      (linhas ? '<div class="rolagem"><table class="folha"><thead><tr><th scope="col">Faixa</th><th scope="col">Ganhadores</th><th scope="col">Prêmio</th></tr></thead><tbody>' + linhas + '</tbody></table></div>' : '') +
      (locais.length ? '<p>Sena: ' + locais.join(', ') + '.</p>' : '') + '<p class="fonte">Fonte: CAIXA.</p>';
  }

  function carregarCaixa() {
    buscar(String(CONCURSO)).then(function (d) {
      if (d && Array.isArray(d.listaDezenas) && d.listaDezenas.length && Number(d.numero) === CONCURSO) {
        resultado = d.listaDezenas.map(Number);
        mostrarResultado(d);
        if (marcadas.size >= 6) conferir();
      }
    }).catch(function () {});
    buscar('').then(function (d) {
      if (d && Number(d.numeroConcursoProximo) === CONCURSO && Number(d.valorEstimadoProximoConcurso) > 0) {
        $('estimativa').innerHTML = '<span class="figura">' + milhoes(d.valorEstimadoProximoConcurso) + '</span><span class="rotulo">prêmio estimado pela CAIXA</span>';
      }
    }).catch(function () {});
  }

  document.addEventListener('DOMContentLoaded', function () {
    contar(); setInterval(contar, 30000);
    desenhar(); historico(); carregarCaixa();
    $('volante').addEventListener('click', function (e) {
      var b = e.target.closest('[data-dz]'); if (!b) return;
      var n = Number(b.getAttribute('data-dz'));
      if (marcadas.has(n)) marcadas.delete(n); else if (marcadas.size < 20) marcadas.add(n);
      desenhar(); $('veredito').innerHTML = '';
    });
    $('btn-conferir').addEventListener('click', function () {
      conferir();
      if (window.gtag) window.gtag('event', 'virada_conferiu', { dezenas: marcadas.size });
    });
    $('btn-limpar').addEventListener('click', function () { marcadas.clear(); desenhar(); $('veredito').innerHTML = ''; });
    if (marcadas.size >= 6) conferir();
  });
})();
