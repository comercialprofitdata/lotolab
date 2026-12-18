// Motor de fechamento para qualquer quantidade de dezenas.
// Monta jogos que garantem um mínimo de acertos SE as dezenas sorteadas estiverem
// todas no grupo escolhido, e confere a garantia testando todos os sorteios possíveis.
// Nada aqui prevê sorteio: só organiza as dezenas da pessoa.
(function (raiz) {
  'use strict';

  // sorteadas: quantas a CAIXA sorteia; aposta: dezenas por jogo simples; faixas: acertos que pagam.
  const REGRAS = {
    megasena: { sorteadas: 6, aposta: 6, faixas: [6, 5, 4], nomes: { 6: 'a sena', 5: 'a quina', 4: 'a quadra' }, min: 7, max: 20 },
    lotofacil: { sorteadas: 15, aposta: 15, faixas: [15, 14, 13, 12, 11], nomes: { 15: '15 pontos', 14: '14 pontos', 13: '13 pontos', 12: '12 pontos', 11: '11 pontos' }, min: 16, max: 21 },
    quina: { sorteadas: 5, aposta: 5, faixas: [5, 4, 3, 2], nomes: { 5: 'a quina', 4: 'a quadra', 3: 'o terno', 2: 'o duque' }, min: 6, max: 20 },
    diadesorte: { sorteadas: 7, aposta: 7, faixas: [7, 6, 5, 4], nomes: { 7: '7 acertos', 6: '6 acertos', 5: '5 acertos', 4: '4 acertos' }, min: 8, max: 20 }
  };
  const TOTAL_DEZENAS = { megasena: 60, lotofacil: 25, quina: 80, diadesorte: 31 };
  const LIMITE_JOGOS = 300;

  function combinacoes(n, k) {
    if (k < 0 || k > n) return 0;
    let r = 1;
    for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
    return Math.round(r);
  }

  function popcount(x) {
    x -= (x >>> 1) & 0x55555555;
    x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
    return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
  }

  /** Todas as máscaras com k bits entre n posições. */
  function mascaras(n, k) {
    const lista = [];
    const ir = (inicio, faltam, m) => {
      if (faltam === 0) { lista.push(m >>> 0); return; }
      for (let i = inicio; i <= n - faltam; i++) ir(i + 1, faltam - 1, m | (1 << i));
    };
    ir(0, k, 0);
    return lista;
  }

  // Gerador previsível: o mesmo grupo dá sempre o mesmo fechamento (custo estável na tela).
  function aleatorio(semente) {
    let s = semente >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  /**
   * Jogos (máscaras de k posições entre n) tais que todo sorteio dentro do grupo
   * divide pelo menos t dezenas com algum jogo. Guloso: a cada passo, entre candidatos
   * montados a partir de um sorteio ainda descoberto, fica o que cobre mais sorteios.
   */
  function cobrir(n, k, s, t, semente = 7, candidatos = 24) {
    const sorteios = mascaras(n, s);
    const descoberto = new Uint8Array(sorteios.length).fill(1);
    let faltam = sorteios.length;
    const rand = aleatorio(semente + n * 131 + t * 17);
    const jogos = [];
    const posicoes = Array.from({ length: n }, (_, i) => i);
    let cursor = 0;
    while (faltam > 0) {
      if (jogos.length >= LIMITE_JOGOS) return null;
      while (!descoberto[cursor]) cursor++;
      const base = sorteios[cursor];
      const dentro = posicoes.filter((i) => base & (1 << i));
      const fora = posicoes.filter((i) => !(base & (1 << i)));
      let melhor = 0;
      let melhorGanho = -1;
      for (let c = 0; c < candidatos; c++) {
        // Parte do sorteio descoberto, completa até k dezenas com outras do grupo.
        const a = dentro.slice().sort(() => rand() - 0.5);
        const b = fora.slice().sort(() => rand() - 0.5);
        const manter = Math.min(k, Math.max(t, Math.min(s, k) - Math.floor(rand() * (Math.min(s, k) - t + 1))));
        let m = 0;
        a.slice(0, manter).forEach((i) => { m |= 1 << i; });
        const resto = a.slice(manter).concat(b).sort(() => rand() - 0.5);
        for (let i = 0; popcount(m) < k; i++) m |= 1 << resto[i];
        let ganho = 0;
        for (let j = cursor; j < sorteios.length; j++) {
          if (descoberto[j] && popcount(sorteios[j] & m) >= t) ganho++;
        }
        if (ganho > melhorGanho) { melhorGanho = ganho; melhor = m >>> 0; }
      }
      jogos.push(melhor);
      for (let j = cursor; j < sorteios.length; j++) {
        if (descoberto[j] && popcount(sorteios[j] & melhor) >= t) { descoberto[j] = 0; faltam--; }
      }
    }
    return jogos;
  }

  /** Confere de novo, do zero: o menor "melhor acerto" entre todos os sorteios dentro do grupo. */
  function garantiaConferida(n, s, jogos) {
    let pior = Infinity;
    for (const sorteio of mascaras(n, s)) {
      let melhor = 0;
      for (const j of jogos) { const a = popcount(sorteio & j); if (a > melhor) melhor = a; }
      if (melhor < pior) pior = melhor;
      if (pior === 0) break;
    }
    return pior;
  }

  function paraDezenas(mascara, dezenas) {
    return dezenas.filter((_, i) => mascara & (1 << i)).sort((a, b) => a - b);
  }

  /** Opções para o grupo de dezenas: o jogo completo e as versões reduzidas que cabem. */
  // Tabela calculada com antecedência (scripts/gerar-tabela-fechamentos.mjs): no celular é instantâneo.
  function tabelaPronta(modalidade, n) {
    const tabela = raiz.FECHAMENTO_TABELA;
    return tabela && tabela[modalidade] && tabela[modalidade][n];
  }

  function opcoes(modalidade, dezenas) {
    const r = REGRAS[modalidade];
    if (!r) return [];
    const n = dezenas.length;
    if (n < r.min || n > r.max) return [];
    const lista = [];
    const total = combinacoes(n, r.aposta);
    if (total <= LIMITE_JOGOS) {
      lista.push({ id: 'completo', jogos: total, garante: r.sorteadas, completo: true });
    }
    const pronta = tabelaPronta(modalidade, n) || {};
    for (const t of r.faixas) {
      if (t >= r.sorteadas) continue;
      let m = pronta[t];
      if (!m) {
        if (combinacoes(n, r.sorteadas) > 20000) continue;
        m = cobrir(n, r.aposta, r.sorteadas, t);
      }
      if (!m) continue;
      if (lista.length && m.length >= lista[lista.length - 1].jogos) continue;
      lista.push({ id: `garante-${t}`, jogos: m.length, garante: t, mascaras: m });
    }
    return lista.map((o) => ({ ...o, texto: textoGarantia(modalidade, n, o.garante) }));
  }

  function textoGarantia(modalidade, n, t) {
    const r = REGRAS[modalidade];
    const umEm = chanceDoGrupo(modalidade, n).umEm.toLocaleString('pt-BR');
    return `O mais provável é não ganhar nada. Só se as ${r.sorteadas} sorteadas estiverem todas entre as suas ${n} (chance de 1 em ${umEm}) algum desses jogos acerta ${r.nomes[t]}. Não é garantia de prêmio.`;
  }

  /** Gera os jogos de uma opção e confere a garantia antes de devolver. */
  function gerar(modalidade, dezenas, opcao) {
    const r = REGRAS[modalidade];
    const ordenadas = dezenas.slice().sort((a, b) => a - b);
    const n = ordenadas.length;
    const m = opcao.completo ? mascaras(n, r.aposta) : opcao.mascaras;
    const conferida = garantiaConferida(n, r.sorteadas, m);
    if (conferida < opcao.garante) throw new Error('A conta não fechou; nada foi gerado.');
    return { jogos: m.map((x) => paraDezenas(x, ordenadas)), garantia: conferida };
  }


  /** Um jogo aleatório de k dezenas do grupo (máscara), com sorteio de verdade. */
  function mascaraAleatoria(n, k) {
    const idx = Array.from({ length: n }, (_, i) => i);
    const sorte = new Uint32Array(n);
    (raiz.crypto || globalThis.crypto).getRandomValues(sorte);
    for (let i = n - 1; i > 0; i--) { const j = sorte[i] % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    let mk = 0;
    for (let i = 0; i < k; i++) mk |= 1 << idx[i];
    return mk >>> 0;
  }

  /**
   * Escolhe qtd jogos entre as combinações das dezenas do grupo, primeiro os que passam
   * nos filtros da tela Gerar (avaliar devolve { aprovadosCount, score }). Sem repetir jogo.
   * Os filtros não mudam a chance de ganhar: todas as combinações têm a mesma chance.
   */
  function sugerir(modalidade, dezenas, qtd, avaliar) {
    const r = REGRAS[modalidade];
    const ordenadas = dezenas.slice().sort((a, b) => a - b);
    const n = ordenadas.length;
    const total = combinacoes(n, r.aposta);
    const quantos = Math.min(qtd, total);
    let candidatas;
    if (total <= 6000) candidatas = mascaras(n, r.aposta);
    else {
      const vistas = new Set();
      while (vistas.size < 6000) vistas.add(mascaraAleatoria(n, r.aposta));
      candidatas = [...vistas];
    }
    const sorte = new Uint32Array(candidatas.length);
    (raiz.crypto || globalThis.crypto).getRandomValues(sorte);
    const notas = candidatas.map((mk, i) => {
      const jogo = paraDezenas(mk, ordenadas);
      const a = avaliar ? avaliar(jogo, modalidade) || {} : {};
      return { jogo, aprovados: a.aprovadosCount ?? 0, score: a.score ?? 0, sorte: sorte[i] };
    });
    notas.sort((x, y) => y.aprovados - x.aprovados || y.score - x.score || x.sorte - y.sorte);
    return { total, jogos: notas.slice(0, quantos).map(({ jogo, aprovados, score }) => ({ jogo, aprovados, score })) };
  }

  /** Chance de as dezenas sorteadas caírem todas dentro do grupo (com o "1 em X"). */
  function chanceDoGrupo(modalidade, n) {
    const r = REGRAS[modalidade];
    const p = combinacoes(n, r.sorteadas) / combinacoes(TOTAL_DEZENAS[modalidade], r.sorteadas);
    return { p, umEm: Math.round(1 / p) };
  }

  const api = { cobrir, REGRAS, TOTAL_DEZENAS, LIMITE_JOGOS, combinacoes, opcoes, gerar, garantiaConferida, chanceDoGrupo, mascaras, textoGarantia, sugerir };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  raiz.fechamentoMotor = api;
})(typeof window !== 'undefined' ? window : globalThis);
