// Cartão de resultado para compartilhar (WhatsApp e outros).
// Desenha uma imagem quadrada no próprio aparelho e abre o "Compartilhar" do celular.
// Sem suporte a arquivo, manda só o texto com o link pelo WhatsApp. Nada sai sem o toque da pessoa.
(function () {
  'use strict';
  const css = (nome, reserva) => (getComputedStyle(document.documentElement).getPropertyValue(nome) || '').trim() || reserva;
  const dois = (n) => String(n).padStart(2, '0');

  function desenhar(c) {
    const T = 1080, tela = document.createElement('canvas');
    tela.width = T; tela.height = T;
    const g = tela.getContext('2d');
    const papel = css('--color-paper', '#060b1a'), papel2 = css('--color-paper-2', '#0d1526'), tinta = css('--color-ink', '#f4f6fb');
    const suave = css('--color-ink-2', '#b9c2d6'), cor = c.cor || (c.corVar && css(c.corVar, '')) || css('--color-accent', '#10c48a');
    g.fillStyle = papel; g.fillRect(0, 0, T, T);
    g.fillStyle = cor; g.fillRect(0, 0, T, 18);
    g.fillStyle = tinta; g.font = '800 96px "Saira Condensed", Impact, sans-serif'; g.textBaseline = 'top';
    g.fillText(c.loteria.toUpperCase(), 72, 90);
    g.fillStyle = suave; g.font = '500 42px "Albert Sans", system-ui, sans-serif';
    g.fillText(`Concurso ${c.concurso} · ${c.data}`, 72, 200);
    // bolas
    const n = c.dezenas.length, porLinha = n <= 6 ? n : n <= 15 ? 5 : 5;
    const r = n <= 7 ? 62 : n <= 15 ? 52 : 40, passo = r * 2 + 22;
    const linhas = Math.ceil(n / porLinha), y0 = 300 + (n > 15 ? 0 : 20);
    c.dezenas.forEach((d, i) => {
      const lin = Math.floor(i / porLinha), col = i % porLinha;
      const naLinha = Math.min(porLinha, n - lin * porLinha);
      const x = T / 2 - (naLinha * passo - 22) / 2 + col * passo + r, y = y0 + lin * passo + r;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = cor; g.fill();
      g.fillStyle = papel; g.font = `700 ${Math.round(r * 0.9)}px "JetBrains Mono", ui-monospace, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(dois(d), x, y + 2);
    });
    g.textAlign = 'left'; g.textBaseline = 'top';
    const yInfo = y0 + linhas * passo + 30;
    g.fillStyle = papel2; g.fillRect(72, yInfo, T - 144, 130);
    g.fillStyle = tinta; g.font = '600 44px "Albert Sans", system-ui, sans-serif';
    g.fillText(c.status || '', 104, yInfo + 40, T - 208);
    g.fillStyle = cor; g.font = '800 64px "Saira Condensed", Impact, sans-serif';
    g.fillText('LotoLab', 72, T - 150);
    g.fillStyle = suave; g.font = '500 34px "Albert Sans", system-ui, sans-serif';
    g.fillText('Confira seu jogo: loterias.pd.dev.br', 72, T - 76);
    return tela;
  }

  async function compartilhar(c) {
    const texto = `${c.loteria} ${c.concurso} (${c.data}): ${c.dezenas.map(dois).join(' ')}. ${c.status || ''}\nConfira seu jogo: ${c.url}`;
    try {
      const blob = await new Promise((ok) => desenhar(c).toBlob(ok, 'image/png'));
      const arquivo = new File([blob], `resultado-${c.concurso}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo], text: texto });
        registrar(c, 'imagem');
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return; // a pessoa desistiu
    }
    window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
    registrar(c, 'texto');
  }
  function registrar(c, modo) { if (typeof gtag === 'function') gtag('event', 'compartilhou_resultado', { loteria: c.loteria, modo }); }

  window.lotolabCompartilhar = compartilhar;
  window.lotolabDesenharCartao = desenhar;
  // Botões estáticos (páginas de concurso): data-compartilhar-json com os dados.
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-compartilhar-json]');
    if (!b) return;
    try { compartilhar(JSON.parse(b.getAttribute('data-compartilhar-json'))); } catch (_) {}
  });
})();
