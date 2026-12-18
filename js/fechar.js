// Tela Fechar: a pessoa marca as próprias dezenas aqui mesmo, vê quanto custa cada
// opção e a cobertura real dela (conferida contra todos os sorteios possíveis), sem prometer prêmio.
// O cálculo fica em js/fechamento-motor.js. Lotomania segue com o espelho antigo.
(function () {
  'use strict';

  const CHAVE = 'lotolab_fechar_grupo_v1';
  const NOMES = { megasena: 'Mega-Sena', lotofacil: 'Lotofácil', quina: 'Quina', diadesorte: 'Dia de Sorte' };
  let escolhida = null; // id da opção marcada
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

  function htmlVolante(total, marcadas) {
    let h = '';
    for (let d = 1; d <= total; d++) {
      const on = marcadas.includes(d);
      h += `<button type="button" class="fechar-dezena${on ? ' marcada' : ''}" data-dezena="${d}" aria-pressed="${on}">${dois(d)}</button>`;
    }
    return h;
  }

  function htmlOpcoes(lista) {
    return lista.map((o) => `
      <label class="fechar-opcao${o.id === escolhida ? ' ativa' : ''}">
        <input type="radio" name="fechar-opcao" value="${o.id}" ${o.id === escolhida ? 'checked' : ''}>
        <span class="fechar-opcao-topo"><b>${o.completo ? 'Todas as combinações' : `Versão para ${motor().REGRAS[mod()].nomes[o.garante]}`}</b><span>${o.jogos} ${o.jogos === 1 ? 'jogo' : 'jogos'} · ${reais(o.jogos * preco())}</span></span>
        <span class="fechar-opcao-texto">${o.texto}</span>
      </label>`).join('');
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
    const lista = motor().opcoes(mod(), marcadas);
    if (!lista.some((o) => o.id === escolhida)) escolhida = lista.length ? lista[lista.length > 1 ? 1 : 0].id : null;
    const opcao = lista.find((o) => o.id === escolhida);
    const chance = n >= regra.min ? motor().chanceDoGrupo(mod(), n) : null;
    const sugestao = Math.max(regra.min, Math.min(regra.max, regra.min + 3));

    let situacao;
    if (n < regra.min) situacao = `Marque pelo menos ${regra.min} dezenas. Faltam ${regra.min - n}.`;
    else if (!lista.length) situacao = 'Com essa quantidade não há fechamento que caiba aqui. Tire algumas dezenas.';
    else situacao = `Chance de as ${regra.sorteadas} sorteadas caírem todas no seu grupo: 1 em ${chance.umEm.toLocaleString('pt-BR')}. Na grande maioria dos sorteios isso não acontece. Jogar mais jogos aumenta o gasto e não dá certeza de nada.`;
    const todas = n >= regra.min ? motor().combinacoes(n, regra.aposta) : 0;
    if (lista.length && !lista.some((o) => o.completo)) situacao += ` Todas as combinações seriam ${todas.toLocaleString('pt-BR')} jogos (${reais(todas * preco())}).`;

    caixa.innerHTML = `
      <p class="fechar-explica">Marque as suas dezenas. O app combina essas dezenas em vários jogos e mostra quanto custa cada opção. Nenhuma opção garante prêmio nem prevê sorteio.</p>
      <p class="fluxo-passo">1. Suas dezenas na ${NOMES[mod()]}</p>
      <div class="fechar-contador"><b>${n}</b> ${n === 1 ? 'escolhida' : 'escolhidas'} (de ${regra.min} a ${regra.max})</div>
      <div class="fechar-volante">${htmlVolante(total, marcadas)}</div>
      <div class="fechar-atalhos">
        <button type="button" data-acao="sortear">Sortear ${n >= regra.min ? n : sugestao}</button>
        <button type="button" data-acao="trazer">Trazer da aba Gerar</button>
        <button type="button" data-acao="limpar" ${n ? '' : 'disabled'}>Limpar</button>
      </div>
      <p class="fluxo-passo">2. Escolha quantos jogos</p>
      <p class="fechar-situacao">${situacao}</p>
      <div class="fechar-opcoes">${htmlOpcoes(lista)}</div>
      <button type="button" class="fechar-gerar" data-acao="gerar" ${opcao ? '' : 'disabled'}>
        ${opcao ? `Gerar ${opcao.jogos} ${opcao.jogos === 1 ? 'jogo' : 'jogos'} · ${reais(opcao.jogos * preco())}` : 'Gerar jogos'}
      </button>`;
  }

  function gerar() {
    const marcadas = grupo();
    const opcao = motor().opcoes(mod(), marcadas).find((o) => o.id === escolhida);
    if (!opcao) return;
    let resultado;
    try { resultado = motor().gerar(mod(), marcadas, opcao); } catch (e) { aviso(e.message, '⚠️'); return; }
    jogosFechamentoGerados = resultado.jogos;
    assinaturaSalva = '';
    mostrarResultado(marcadas, opcao);
  }

  function mostrarResultado(marcadas, opcao) {
    const caixa = document.getElementById('resultado-fechamento-container');
    const lista = document.getElementById('lista-jogos-fechamento');
    if (!caixa || !lista) return;
    caixa.classList.remove('hidden');
    const jogos = jogosFechamentoGerados;
    document.getElementById('fechamento-qtd-info').textContent = `${jogos.length} ${jogos.length === 1 ? 'jogo' : 'jogos'} · ${reais(jogos.length * preco())}`;
    document.getElementById('fechamento-dezenas-utilizadas').textContent = `${opcao.texto} Dezenas: ${marcadas.map(dois).join(' ')}`;
    lista.innerHTML = jogos.map((j, i) => `
      <div class="fechar-jogo">
        <span class="fechar-jogo-n">#${i + 1}</span>
        <span class="fechar-jogo-dezenas">${j.map((d) => `<span>${dois(d)}</span>`).join('')}</span>
      </div>`).join('');
    caixa.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function aoTocar(e) {
    const dezena = e.target.closest('[data-dezena]');
    if (dezena) { alternar(Number(dezena.dataset.dezena)); return; }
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

  function aoEscolher(e) {
    if (e.target.name !== 'fechar-opcao') return;
    escolhida = e.target.value;
    desenhar();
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
    caixa.addEventListener('change', aoEscolher);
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
