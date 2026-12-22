// Landing: resultados oficiais ao vivo e conferência de um jogo sem instalar nada.
// Dados da CAIXA; se ela não responder, o espelho público dos mesmos resultados.
(function () {
  'use strict';

  const LOTERIAS = {
    megasena: { nome: 'Mega-Sena', inicio: 1, fim: 60, min: 6, max: 20 },
    lotofacil: { nome: 'Lotofácil', inicio: 1, fim: 25, min: 15, max: 20 },
    quina: { nome: 'Quina', inicio: 1, fim: 80, min: 5, max: 15 },
    lotomania: { nome: 'Lotomania', inicio: 0, fim: 99, min: 50, max: 50 },
    diadesorte: { nome: 'Dia de Sorte', inicio: 1, fim: 31, min: 7, max: 15 }
  };
  // Página nova: já vem com o último resultado gravado na geração; a CAIXA atualiza por cima.
  const dados = Object.assign({}, window.LOTOLAB_INICIAL || {});
  let atual = 'megasena';
  const marcadas = new Set();

  const dois = (n) => String(n).padStart(2, '0');
  const reais = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  const centavos = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function normalizarCaixa(d) {
    return {
      numero: d.numero,
      data: d.dataApuracao,
      dezenas: (d.listaDezenas || []).map(Number),
      acumulou: Boolean(d.acumulado),
      proximo: d.numeroConcursoProximo,
      dataProximo: d.dataProximoConcurso,
      estimativa: Number(d.valorEstimadoProximoConcurso || 0),
      faixas: (d.listaRateioPremio || []).map((f) => ({ nome: f.descricaoFaixa, ganhadores: f.numeroDeGanhadores, valor: Number(f.valorPremio || 0) }))
    };
  }
  function normalizarEspelho(d) {
    return {
      numero: d.concurso,
      data: d.data,
      dezenas: (d.dezenas || []).map(Number),
      acumulou: Boolean(d.acumulou),
      proximo: d.proximoConcurso,
      dataProximo: d.dataProximoConcurso,
      estimativa: Number(d.valorEstimadoProximoConcurso || 0),
      faixas: (d.premiacoes || []).map((f) => ({ nome: f.descricao, ganhadores: f.ganhadores, valor: Number(f.valorPremio || 0) }))
    };
  }

  async function buscar(id) {
    try {
      const r = await fetch(`https://servicebus2.caixa.gov.br/portaldeloterias/api/${id}`, { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(r.status);
      return normalizarCaixa(await r.json());
    } catch {
      const r = await fetch(`https://loteriascaixa-api.herokuapp.com/api/${id}/latest`);
      if (!r.ok) throw new Error(r.status);
      return normalizarEspelho(await r.json());
    }
  }

  function cartao(id) {
    const d = dados[id];
    const l = LOTERIAS[id];
    if (!d) return `<article class="res res--${id}"><h3>${l.nome}</h3><p class="res-falha">Resultado indisponível agora. Veja em loterias.caixa.gov.br.</p></article>`;
    const slug = { megasena: 'mega-sena', lotofacil: 'lotofacil', quina: 'quina', lotomania: 'lotomania', diadesorte: 'dia-de-sorte' }[id];
    const temPagina = (window.LOTOLAB_PAGINAS || []).includes(slug);
    return `<article class="res res--${id}">
      <h3>${temPagina ? `<a href="../${slug}/${esc(d.numero)}/">${l.nome}</a>` : l.nome}</h3>
      <p class="res-meta">Concurso ${esc(d.numero)}, ${esc(d.data)}</p>
      <div class="bolas">${d.dezenas.map((n) => `<span>${dois(n)}</span>`).join('')}</div>
      <p class="res-prox">${d.acumulou ? '<b>Acumulou.</b> ' : ''}${d.estimativa > 0 ? `Próximo, ${esc(d.dataProximo || '')}: estimativa de <b>${reais(d.estimativa)}</b>.` : ''}</p>
      <div class="res-acoes"><button type="button" class="btn btn--secondary btn--peq" data-conferir="${id}">Conferir meu jogo</button><button type="button" class="btn btn--secondary btn--peq" data-compartilhar="${id}" aria-label="Compartilhar o resultado da ${l.nome}">Compartilhar</button></div>
    </article>`;
  }

  function desenharResultados() {
    const caixa = document.getElementById('resultados');
    caixa.innerHTML = Object.keys(LOTERIAS).map(cartao).join('');
  }

  function desenharVolante() {
    const l = LOTERIAS[atual];
    document.querySelectorAll('[data-loteria]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.loteria === atual)));
    let h = '';
    for (let n = l.inicio; n <= l.fim; n++) {
      h += `<button type="button" class="dz${marcadas.has(n) ? ' on' : ''}" data-dz="${n}" aria-pressed="${marcadas.has(n)}">${dois(n)}</button>`;
    }
    document.getElementById('volante').innerHTML = h;
    const faltam = l.min - marcadas.size;
    document.getElementById('contador').textContent = faltam > 0
      ? `Marque ${faltam} ${faltam === 1 ? 'número' : 'números'} (${l.min === l.max ? l.min : `de ${l.min} a ${l.max}`} na ${l.nome}).`
      : `${marcadas.size} números marcados.`;
    const pronto = marcadas.size >= l.min;
    const botao = document.getElementById('btn-conferir');
    botao.disabled = !pronto;
    if (!pronto) document.getElementById('veredito').innerHTML = '';
  }

  function conferir() {
    const l = LOTERIAS[atual];
    const d = dados[atual];
    const caixa = document.getElementById('veredito');
    if (!d) { caixa.innerHTML = '<p>Não consegui buscar o resultado agora. Tente de novo em instantes.</p>'; return; }
    const acertos = d.dezenas.filter((n) => marcadas.has(n)).length;
    const faixa = d.faixas.find((f) => new RegExp(`^${acertos}\\s+(acertos|pontos|números)`, 'i').test(f.nome || ''));
    let frase;
    if (faixa && faixa.valor > 0) frase = `Você fez <b>${acertos} acertos</b>, faixa premiada. Prêmio por aposta simples nesta faixa: <b>${centavos(faixa.valor)}</b>. Confirme na CAIXA.`;
    else if (faixa) frase = `Você fez <b>${acertos} acertos</b>, faixa premiada. Confira o valor na CAIXA.`;
    else frase = `Você fez <b>${acertos} ${acertos === 1 ? 'acerto' : 'acertos'}</b> no concurso ${esc(d.numero)}. Não foi desta vez.`;
    caixa.innerHTML = `<p class="veredito-frase">${frase}</p>
      <div class="bolas bolas--conf">${d.dezenas.map((n) => `<span class="${marcadas.has(n) ? 'acerto' : ''}">${dois(n)}</span>`).join('')}</div>
      <div class="gancho">
        <p><b>Não quer conferir na mão toda vez?</b> Guarde o jogo no LotoLab: ele confere sozinho e avisa no celular quando sai o resultado. Grátis.</p>
        <div class="acoes"><a class="btn btn--primary" href="../">Guardar e ser avisado</a><a class="btn btn--secondary" href="https://play.google.com/store/apps/details?id=br.dev.pd.meuvolante">Baixar no Android</a></div>
      </div>`;
    if (typeof gtag === 'function') gtag('event', 'landing_conferiu', { loteria: atual, acertos });
  }

  function trocar(id) {
    atual = id;
    marcadas.clear();
    desenharVolante();
  }

  function iniciar() {
    document.addEventListener('click', (e) => {
      const dz = e.target.closest('[data-dz]');
      if (dz) {
        const n = Number(dz.dataset.dz);
        const l = LOTERIAS[atual];
        if (marcadas.has(n)) marcadas.delete(n);
        else if (marcadas.size < l.max) marcadas.add(n);
        desenharVolante();
        return;
      }
      const lot = e.target.closest('[data-loteria]');
      if (lot) { trocar(lot.dataset.loteria); return; }
      const ir = e.target.closest('[data-conferir]');
      if (ir) {
        trocar(ir.dataset.conferir);
        document.getElementById('conferir').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const comp = e.target.closest('[data-compartilhar]');
      if (comp && window.lotolabCompartilhar && dados[comp.dataset.compartilhar]) {
        const id = comp.dataset.compartilhar, d = dados[id];
        const g = d.faixas[0] ? Number(d.faixas[0].ganhadores) || 0 : 0;
        window.lotolabCompartilhar({
          loteria: LOTERIAS[id].nome, concurso: d.numero, data: d.data, dezenas: d.dezenas,
          status: d.acumulou ? `Acumulou!${d.estimativa > 0 ? ' Próximo: ' + reais(d.estimativa) : ''}` : `${g} ${g === 1 ? 'aposta acertou' : 'apostas acertaram'} a faixa principal`,
          cor: getComputedStyle(document.documentElement).getPropertyValue('--cor-' + id).trim(),
          url: location.origin + '/app-de-loterias/'
        });
        return;
      }
      if (e.target.closest('#btn-conferir')) conferir();
      if (e.target.closest('#btn-limpar')) { marcadas.clear(); desenharVolante(); }
    });
    desenharVolante();
    Object.keys(LOTERIAS).forEach((id) => {
      // O espelho às vezes vem atrasado: nunca troca um concurso por um mais antigo.
      buscar(id).then((d) => { if (!dados[id] || Number(d.numero) >= Number(dados[id].numero)) dados[id] = d; }).catch(() => {}).finally(() => {
        desenharResultados();
        if (id === atual && marcadas.size) desenharVolante();
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
