// ===================================================================
// PAINEL DO DONO: aba Jornada
// ===================================================================
// Os números vêm da função painel_jornada, que só responde à conta do dono
// e já desconta os aparelhos dele.

(function () {
  const TELAS = { inicio: 'Início', volante: 'Gerar', fechamentos: 'Fechar', calor: 'Análise', carteira: 'Carteira', bolao: 'Bolão' };
  const JOGOS = { megasena: 'Mega-Sena', lotofacil: 'Lotofácil', quina: 'Quina', lotomania: 'Lotomania', diadesorte: 'Dia de Sorte' };
  const PASSOS = {
    gerou_jogo: 'Gerou um jogo e saiu', tocou_salvar: 'Tocou em Salvar e não terminou', conferiu_jogos: 'Conferiu jogos',
    salvar_sem_efeito: 'Tentou salvar e não salvou', abriu_limite: 'Abriu o limite de gastos', viu_cadastro: 'Viu o cadastro'
  };
  const FOLHA = { abriu: 'Viu "Para qual sorteio?" e saiu', cancelou: 'Cancelou em "Para qual sorteio?"' };
  const pct = (parte, todo) => (todo ? `${Math.round((parte / todo) * 100)}%` : '—');
  const nomeTela = (t) => TELAS[t] || (t === 'folha-fundo' ? 'Janela: escolher sorteio' : '') || String(t || '').replace(/^modal-?/, 'Janela: ').replace(/-/g, ' ');

  // O nome gravado é técnico. O texto vem do próprio botão, quando ele existe na página.
  function nomeBotao(nome) {
    if (nome === 'destino-proximo') return 'Próximo concurso';
    if (nome === 'destino-virada') return 'Mega da Virada';
    if (nome === 'numero') return 'Marcou número à mão';
    const [funcao, opcao] = String(nome).split('-');
    if (funcao === 'mudarAba') return `Ir para ${nomeTela(opcao)}`;
    const porId = document.getElementById(nome);
    const alvo = porId || (/^\w+$/.test(funcao) ? document.querySelector(`[onclick*="${funcao}("]`) : null);
    const texto = (alvo?.getAttribute('aria-label') || alvo?.textContent || '').replace(/\s+/g, ' ').trim();
    return texto && texto.length <= 40 && !(alvo.tagName === 'SELECT') ? texto : String(nome).replace(/^(btn|tab|fluxo)-/, '').replace(/[-_]/g, ' ');
  }

  function nomePasso(p) {
    if (p.evento === 'folha_destino') return FOLHA[p.detalhe] || 'Escolheu o sorteio e não salvou';
    if (p.evento === 'abriu_tela') return `Foi para ${nomeTela(p.detalhe)}`;
    if (p.evento === 'tocou') {
      const [tela, botao] = p.detalhe.split(':');
      return `Tocou em "${nomeBotao(botao)}" (${nomeTela(tela)})`;
    }
    return PASSOS[p.evento] || p.evento.replace(/_/g, ' ');
  }

  const tabela = (titulos, linhas, vazio) => `<div class="dono-rolagem"><table class="gastos-tabela">
    <thead><tr>${titulos.map((t) => `<th>${t}</th>`).join('')}</tr></thead>
    <tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${textoSeguro(c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${titulos.length}">${vazio}</td></tr>`}</tbody></table></div>`;

  function htmlJornada(j) {
    const f = j.funil || {};
    const folha = j.folha || {};
    const e = j.efeito_salvar || {};
    const semToques = !j.medindo_desde;
    const aguardando = 'Ainda sem dados. Começa a encher conforme as pessoas usam a versão nova.';
    const etapa = (rotulo, valor, base) => `<div class="dono-etapa"><span>${rotulo}</span><div class="dono-etapa-trilho"><i style="width:${base ? Math.min(100, Math.max(2, (valor / base) * 100)) : 0}%"></i></div><strong>${valor ?? 0} · ${pct(valor, base)}</strong></div>`;
    const usados = new Set((j.toques || []).map((t) => t.tela));

    return `
      <p class="gastos-nota">${j.visitas ?? 0} visitas no período. Os seus aparelhos não entram na conta.
      ${semToques ? 'Os toques nos botões ainda não começaram a chegar.' : `Toques medidos desde ${dataCurta(j.medindo_desde)}.`}</p>

      <h3>Até onde as pessoas chegam</h3>
      <div class="dono-funil">
        ${etapa('Abriram o app', f.abriram, f.abriram)}
        ${etapa('Geraram jogo', f.geraram, f.abriram)}
        ${semToques ? '' : etapa('Tocaram em Salvar', f.tocaram_salvar, f.abriram)}
        ${etapa('Salvaram', f.salvaram, f.abriram)}
        ${etapa('Conferiram', f.conferiram, f.abriram)}
      </div>
      <p class="gastos-nota">De cada 100 pessoas que geram jogo, <strong>${f.geraram ? Math.round((f.salvaram / f.geraram) * 100) : 0}</strong> salvam.</p>

      <h3>Geraram e não salvaram: última coisa que fizeram</h3>
      ${tabela(['Último passo', 'Visitas'], (j.parou || []).map((p) => [nomePasso(p), p.vezes]), 'Nada a mostrar.')}

      <h3>Mega-Sena: tela "Salvar para qual sorteio?"</h3>
      ${tabela(['Abriram', 'Próximo concurso', 'Mega da Virada', 'Cancelaram'], folha.abriu ? [[folha.abriu, folha.proximo, folha.virada, `${folha.cancelou} (${pct(folha.cancelou, folha.abriu)})`]] : [], aguardando)}
      ${j.salvar_sem_efeito ? `<p class="gastos-nota">⚠️ ${j.salvar_sem_efeito} vez(es) alguém tentou salvar e o jogo não entrou na Carteira.</p>` : ''}

      <h3>Por loteria</h3>
      ${tabela(['Loteria', 'Geraram', 'Salvaram', '%'], (j.modalidades || []).map((m) => [JOGOS[m.modalidade] || m.modalidade, m.geraram, m.salvaram, pct(m.salvaram, m.geraram)]), 'Sem dados.')}

      <h3>Tempo em cada tela</h3>
      ${tabela(['Tela', 'Pessoas', 'Entradas', 'Tempo típico'], (j.telas || []).map((t) => [nomeTela(t.tela), t.pessoas, t.vezes, `${t.segundos}s`]), aguardando)}

      <h3>Botões mais tocados</h3>
      <select id="jornada-tela" class="dono-filtro" aria-label="Escolher a tela"><option value="">Todas as telas</option>${[...usados].map((t) => `<option value="${textoSeguro(t)}">${textoSeguro(nomeTela(t))}</option>`).join('')}</select>
      <div id="jornada-toques"></div>

      <h3>Quem volta, por semana de chegada</h3>
      ${tabela(['Semana de', 'Novas pessoas', 'Voltaram no dia seguinte', 'Voltaram em 7 dias'], (j.semanas || []).map((s) => [
        new Date(`${s.semana}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + (s.completa ? '' : ' (em andamento)'),
        s.novos, `${s.dia_seguinte} (${pct(s.dia_seguinte, s.novos)})`, `${s.em_7_dias} (${pct(s.em_7_dias, s.novos)})`]), 'Sem dados.')}

      <h3>Quem salva no primeiro dia volta mais?</h3>
      <p class="gastos-nota">Salvaram no primeiro dia: ${e.salvou_voltou ?? 0} de ${e.salvou ?? 0} voltaram em 7 dias (${pct(e.salvou_voltou, e.salvou)}).
      Não salvaram: ${e.nao_voltou ?? 0} de ${e.nao ?? 0} (${pct(e.nao_voltou, e.nao)}). Isso mostra que andam juntos, não que um causa o outro.</p>`;
  }

  async function carregarJornada(area, dias = 7) {
    area.innerHTML = `
      <div class="dono-periodos" role="group" aria-label="Período">${[[1, '24 horas'], [7, '7 dias'], [30, '30 dias']].map(([d, r]) => `<button type="button" data-dias="${d}" aria-pressed="${d === dias}">${r}</button>`).join('')}</div>
      <div class="jornada-corpo"><p class="gastos-nota">Carregando...</p></div>`;
    area.querySelectorAll('[data-dias]').forEach((b) => b.addEventListener('click', () => carregarJornada(area, Number(b.dataset.dias))));
    const corpo = area.querySelector('.jornada-corpo');
    const { data, error } = await obterClienteSupabase().rpc('painel_jornada', { p_dias: dias });
    if (error || !data) {
      corpo.innerHTML = '<p class="gastos-nota">Não foi possível carregar a jornada agora.</p>';
      return;
    }
    corpo.innerHTML = htmlJornada(data);
    const filtro = corpo.querySelector('#jornada-tela');
    const listar = () => {
      const linhas = (data.toques || []).filter((t) => !filtro.value || t.tela === filtro.value).slice(0, 40);
      corpo.querySelector('#jornada-toques').innerHTML = tabela(['Botão', 'Tela', 'Pessoas', 'Toques'], linhas.map((t) => [nomeBotao(t.botao), nomeTela(t.tela), t.pessoas, t.vezes]), 'Ainda sem dados.');
    };
    filtro.addEventListener('change', listar);
    listar();
  }
  window.carregarJornada = carregarJornada;
})();
