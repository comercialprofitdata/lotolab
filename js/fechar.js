// Tela Fechar: a pessoa marca as próprias dezenas, escolhe quantos jogos quer entre as
// combinações e o app traz primeiro os que passam nos filtros da tela Gerar, com a nota.
// O cálculo fica em js/fechamento-motor.js. Lotomania segue com o espelho antigo.
(function () {
  'use strict';

  const CHAVE = 'lotolab_fechar_grupo_v1';
  const NOMES = { megasena: 'Mega-Sena', lotofacil: 'Lotofácil', quina: 'Quina', diadesorte: 'Dia de Sorte' };
  let escolhida = null; // quantidade de jogos escolhida
  let assinaturaSalva = '';

  const motor = () => window.fechamentoMotor;
  const mod = () => (typeof modalidadeAtual !== 'undefined' ? modalidadeAtual : 'megasena');
  const reais = (v) => (typeof formatarReais === 'function' ? formatarReais(v) : `R$ ${v.toFixed(2)}`);
  const dois = (d) => String(d).padStart(2, '0');
  const preco = () => (typeof getConfigAtual === 'function' ? getConfigAtual().precoBase : 0);
  const aviso = (t, i) => typeof toast === 'function' && toast(t, i);

  function lerTodos() {
    try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; }
  }
  function grupo() {
    return (lerTodos()[mod()] || []).filter(Number.isInteger).sort((a, b) => a - b);
  }
  function gravar(lista) {
    const todos = lerTodos();
    todos[mod()] = [...new Set(lista)].sort((a, b) => a - b);
    localStorage.setItem(CHAVE, JSON.stringify(todos));
    escolhida = null;
  }

  function proibidas() { return typeof getProibidos === 'function' ? getProibidos() : []; }
  function fixas() { return typeof getFixos === 'function' ? getFixos() : []; }

  function alternar(d) {
    const r = motor().REGRAS[mod()];
    const atual = grupo();
    if (atual.includes(d)) gravar(atual.filter((x) => x !== d));
    else if (atual.length >= r.max) { aviso(`O máximo aqui é ${r.max} dezenas.`, 'ℹ️'); return; }
    else gravar([...atual, d]);
    desenhar();
  }

  /** Sorteio de verdade: aleatório, mantendo as fixas e pulando as proibidas da aba Gerar. */
  function sortear(qtd) {
    const total = motor().TOTAL_DEZENAS[mod()];
    const bloqueadas = new Set(proibidas());
    const lista = fixas().filter((d) => !bloqueadas.has(d)).slice(0, qtd);
    const livres = [];
    for (let d = 1; d <= total; d++) if (!bloqueadas.has(d) && !lista.includes(d)) livres.push(d);
    const sorte = new Uint32Array(livres.length);
    crypto.getRandomValues(sorte);
    for (let i = livres.length - 1; i > 0; i--) {
      const j = sorte[i] % (i + 1);
      [livres[i], livres[j]] = [livres[j], livres[i]];
    }
    gravar(lista.concat(livres.slice(0, qtd - lista.length)));
    desenhar();
  }

  function trazerDoGerar() {
    const jogo = typeof getJogoAtual === 'function' ? getJogoAtual() : [];
    if (!jogo.length) { aviso('Não há dezenas marcadas na aba Gerar.', 'ℹ️'); return; }
    const r = motor().REGRAS[mod()];
    gravar(jogo.slice(0, r.max));
    desenhar();
    if (jogo.length > r.max) aviso(`Vieram só as primeiras ${r.max} dezenas.`, 'ℹ️');
  }

  // Mesma divisão da tela Gerar: quadrantes na Mega, moldura e miolo na Lotofácil.
  function quadrante(d) {
    if (mod() === 'megasena') {
      const l = Math.floor((d - 1) / 10) + 1, c = ((d - 1) % 10) + 1;
      return l <= 3 ? (c <= 5 ? 'q1' : 'q2') : (c <= 5 ? 'q3' : 'q4');
    }
    if (mod() === 'lotofacil') {
      const l = Math.floor((d - 1) / 5) + 1, c = ((d - 1) % 5) + 1;
      return (l === 1 || l === 5 || c === 1 || c === 5) ? 'q4' : 'q2';
    }
    return null;
  }

  function htmlVolante(total, marcadas) {
    let h = '';
    for (let d = 1; d <= total; d++) {
      const on = marcadas.includes(d);
      const q = quadrante(d);
      const cor = on ? (mod() === 'lotofacil' ? ' volante-marcado-loto' : ' volante-marcado-mega') : (q ? ` volante-quad-${q}` : '');
      h += `<button type="button" class="fechar-dezena${on ? ' marcada' : ''}${cor}" data-dezena="${d}" aria-pressed="${on}">${dois(d)}</button>`;
    }
    return h;
  }

  function htmlLegenda(marcadas) {
    const conta = (q) => marcadas.filter((d) => quadrante(d) === q).length;
    if (mod() === 'megasena') {
      return ['q1', 'q2', 'q3', 'q4'].map((q) => `<div class="legenda-quad-box ${q}"><span class="legenda-quad-title">${q.toUpperCase()}</span><span class="legenda-quad-count">${conta(q)} no grupo</span></div>`).join('');
    }
    if (mod() === 'lotofacil') {
      return `<div class="legenda-quad-box q4"><span class="legenda-quad-title">Moldura</span><span class="legenda-quad-count">${conta('q4')} no grupo</span></div>
        <div class="legenda-quad-box q2"><span class="legenda-quad-title">Miolo</span><span class="legenda-quad-count">${conta('q2')} no grupo</span></div>`;
    }
    return '';
  }

  const QTDS = [5, 10, 20, 50, 100];
  function quantidades(total) {
    const lista = QTDS.filter((q) => q < total);
    if (total <= motor().LIMITE_JOGOS) lista.push(total);
    return lista;
  }

  function desenhar() {
    const caixa = document.getElementById('fechar-novo');
    const antigo = document.getElementById('fechar-antigo');
    if (!caixa || !motor()) return;
    const regra = motor().REGRAS[mod()];
    if (!regra) { caixa.hidden = true; if (antigo) antigo.hidden = false; return; }
    caixa.hidden = false;
    if (antigo) antigo.hidden = true;

    const marcadas = grupo();
    const n = marcadas.length;
    const total = motor().TOTAL_DEZENAS[mod()];
    const pronto = n >= regra.min;
    const todas = pronto ? motor().combinacoes(n, regra.aposta) : 0;
    const qtds = pronto ? quantidades(todas) : [];
    if (!qtds.includes(escolhida)) escolhida = qtds.includes(10) ? 10 : (qtds[0] ?? null);
    const sugestao = Math.max(regra.min, Math.min(regra.max, regra.min + 3));

    caixa.innerHTML = `
      <p class="fluxo-passo">1. Suas dezenas na ${NOMES[mod()]}</p>
      <div class="fechar-contador"><b>${n}</b> ${n === 1 ? 'escolhida' : 'escolhidas'} (de ${regra.min} a ${regra.max})</div>
      <div class="fechar-legenda">${htmlLegenda(marcadas)}</div>
      <div class="fechar-volante${mod() === 'lotofacil' ? ' cinco' : ''}">${htmlVolante(total, marcadas)}</div>
      <div class="fechar-atalhos">
        <button type="button" data-acao="sortear">Sortear ${pronto ? n : sugestao}</button>
        <button type="button" data-acao="trazer">Trazer da aba Gerar</button>
        <button type="button" data-acao="limpar" ${n ? '' : 'disabled'}>Limpar</button>
      </div>
      <p class="fluxo-passo">2. Quantos jogos?</p>
      <p class="fechar-situacao">${pronto ? `${n} dezenas formam <b>${todas.toLocaleString('pt-BR')}</b> combinações.` : `Marque pelo menos ${regra.min} dezenas. Faltam ${regra.min - n}.`}</p>
      <div class="fechar-qtds">${qtds.map((q) => `<button type="button" data-qtd="${q}" class="${q === escolhida ? 'ativa' : ''}" aria-pressed="${q === escolhida}">${q === todas ? 'Todas' : q}<small>${q} de ${todas.toLocaleString('pt-BR')} · ${reais(q * preco())}</small></button>`).join('')}</div>
      <button type="button" class="fechar-gerar" data-acao="gerar" ${escolhida ? '' : 'disabled'}>
        ${escolhida ? `Gerar ${escolhida} ${escolhida === 1 ? 'jogo' : 'jogos'} · ${reais(escolhida * preco())}` : 'Gerar jogos'}
      </button>
      <p class="fechar-explica">Todas as combinações têm a mesma chance. As notas não aumentam a chance de ganhar.</p>`;
  }

  function gerar() {
    const marcadas = grupo();
    if (!escolhida) return;
    const avaliar = typeof window.avaliarJogo === 'function' ? window.avaliarJogo : null;
    const r = motor().sugerir(mod(), marcadas, escolhida, avaliar);
    jogosFechamentoGerados = r.jogos.map((x) => x.jogo);
    assinaturaSalva = '';
    mostrarResultado(marcadas, r);
  }

  function mostrarResultado(marcadas, r) {
    const caixa = document.getElementById('resultado-fechamento-container');
    const lista = document.getElementById('lista-jogos-fechamento');
    if (!caixa || !lista) return;
    caixa.classList.remove('hidden');
    const jogos = r.jogos;
    document.getElementById('fechamento-qtd-info').textContent = `${jogos.length} ${jogos.length === 1 ? 'jogo' : 'jogos'} de ${r.total.toLocaleString('pt-BR')} · ${reais(jogos.length * preco())}`;
    document.getElementById('fechamento-dezenas-utilizadas').textContent = `Dezenas: ${marcadas.map(dois).join(' ')}`;
    lista.innerHTML = jogos.map((j, i) => `
      <div class="fechar-jogo">
        <span class="fechar-jogo-n">#${i + 1}</span>
        <span class="fechar-jogo-dezenas">${j.jogo.map((d) => `<span>${dois(d)}</span>`).join('')}</span>
        ${j.aprovados ? `<span class="fechar-jogo-nota">${j.aprovados} de 6</span>` : ''}
      </div>`).join('');
    caixa.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function aoTocar(e) {
    const dezena = e.target.closest('[data-dezena]');
    if (dezena) { alternar(Number(dezena.dataset.dezena)); return; }
    const qtd = e.target.closest('[data-qtd]');
    if (qtd) { escolhida = Number(qtd.dataset.qtd); desenhar(); return; }
    const botao = e.target.closest('[data-acao]');
    if (!botao) return;
    const acao = botao.dataset.acao;
    if (acao === 'limpar') { gravar([]); desenhar(); }
    else if (acao === 'trazer') trazerDoGerar();
    else if (acao === 'gerar') gerar();
    else if (acao === 'sortear') {
      const r = motor().REGRAS[mod()];
      const n = grupo().length;
      sortear(n >= r.min ? n : Math.max(r.min, Math.min(r.max, r.min + 3)));
    }
  }

  /** Salvar duas vezes os mesmos jogos não duplica na Carteira. */
  function protegerSalvar() {
    const original = window.salvarTodosFechamento;
    if (typeof original !== 'function') return;
    window.salvarTodosFechamento = function (...args) {
      const assinatura = `${mod()}|${JSON.stringify(jogosFechamentoGerados)}`;
      if (assinatura === assinaturaSalva) { aviso('Esses jogos já estão na Carteira.', 'ℹ️'); return; }
      const antes = Array.isArray(carteiraJogos) ? carteiraJogos.length : 0;
      const r = original.apply(this, args);
      if (Array.isArray(carteiraJogos) && carteiraJogos.length > antes) assinaturaSalva = assinatura;
      return r;
    };
  }

  function iniciar() {
    const caixa = document.getElementById('fechar-novo');
    if (!caixa) return;
    caixa.addEventListener('click', aoTocar);
    protegerSalvar();
    const carregar = window.carregarOpcoesFechamento;
    window.carregarOpcoesFechamento = function (...args) {
      if (typeof carregar === 'function') carregar.apply(this, args);
      desenhar();
    };
    const trocar = window.trocarModalidade;
    if (typeof trocar === 'function') {
      window.trocarModalidade = function (...args) {
        const r = trocar.apply(this, args);
        escolhida = null;
        desenhar();
        return r;
      };
    }
    desenhar();
  }

  window.renderizarFechar = desenhar;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
