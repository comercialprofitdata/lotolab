// ===================================================================
// MEGA DA VIRADA 2026: número, data e hora num lugar só
// ===================================================================
// Fonte: CAIXA Notícias, 03/11/2026 (conferido em 14/12/2026): concurso 3100,
// sorteio em 01/01/2027 às 11h, apostas até as 22h de 31/12/2026. Depois do
// concurso 3099 não há outro sorteio regular antes dela.
// Se a CAIXA informar outra data para o 3100, vale a da CAIXA.

(function () {
  'use strict';

  const CONCURSO = 3100;
  const NOME = 'Mega da Virada 2026';
  const DATA = '01/01/2027';
  const HORA = 11;

  const numeroDe = (texto) => Number(String(texto ?? '').replace(/\D/g, '')) || 0;
  const ehDestino = (texto) => {
    const t = String(texto ?? '').trim();
    return t.toLowerCase() === NOME.toLowerCase() || (/^#?\d+$/.test(t) && numeroDe(t) === CONCURSO);
  };
  const ehBilhete = (b) => (b?.modalidade || 'megasena') === 'megasena' && ehDestino(b?.concursoAlvo || b?.concurso);

  function informadoPelaCaixa() {
    const item = typeof obterSorteiosSalvos === 'function' ? obterSorteiosSalvos()?.megasena : null;
    return item?.dataOficial === true ? item : null;
  }

  const baseMega = () => window.baseConcursosMega || [];

  function info() {
    const caixa = informadoPelaCaixa();
    const sorteado = baseMega().find((c) => Number(c.concurso) === CONCURSO);
    const daCaixa = sorteado?.data || (Number(caixa?.concurso) === CONCURSO ? caixa.dataBR : null);
    const data = /^\d{2}\/\d{2}\/\d{4}$/.test(String(daCaixa || '')) ? daCaixa : DATA;
    const [dia, mes, ano] = data.split('/').map(Number);
    const semana = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][new Date(ano, mes - 1, dia).getDay()];
    // A hora só vale para a data anunciada; com outra data, não se adivinha.
    const hora = data === DATA ? `às ${HORA}h` : '';
    return {
      concurso: CONCURSO,
      data,
      hora,
      rotulo: [`${semana}, ${data}`, hora].filter(Boolean).join(', '),
      quando: new Date(ano, mes - 1, dia, data === DATA ? HORA : 20)
    };
  }

  function realizada() {
    return baseMega().some((c) => Number(c.concurso) >= CONCURSO) || Date.now() >= info().quando.getTime();
  }

  /** O próximo sorteio da Mega-Sena é a própria Virada. */
  function ehProxima() {
    if (realizada()) return false;
    if (Number(informadoPelaCaixa()?.concurso) === CONCURSO) return true;
    return Math.max(0, ...baseMega().map((c) => Number(c.concurso) || 0)) === CONCURSO - 1;
  }

  /** Número do concurso de um jogo. "Mega da Virada 2026" é o 3100, e não o 2026. */
  const numeroDoBilhete = (b) => (ehBilhete(b) ? CONCURSO : numeroDe(b?.concursoAlvo));

  window.megaVirada = { CONCURSO, NOME, info, realizada, ehProxima, ehDestino, ehBilhete, numeroDoBilhete };
})();
