export const MAX_PUSHES_PER_WEEK = 7;

const MODALIDADES_SUPORTADAS = new Set(["megasena", "lotofacil", "quina", "lotomania", "diadesorte"]);

const PREFERENCIAS_PADRAO = Object.freeze({
  resultados: false,
  acumulados: false,
  conteudo: false,
  modalidades: ["megasena"]
});

function jogosSalvos(jogos) {
  const lista = (valor) => (Array.isArray(valor) ? valor.map(Number).filter(Number.isInteger) : []);
  return {
    megasena: lista(jogos?.megasena),
    lotofacil: lista(jogos?.lotofacil),
    quina: lista(jogos?.quina),
    lotomania: lista(jogos?.lotomania),
    diadesorte: lista(jogos?.diadesorte),
    virada: jogos?.virada === true
  };
}

export function temJogoNoConcurso(preferencias, modalidade, resultado) {
  const jogos = jogosSalvos(preferencias?.jogos);
  if ((jogos[modalidade] || []).includes(Number(resultado?.concurso))) return true;
  return modalidade === "megasena" && jogos.virada && resultado?.especial === true;
}

export function normalizarPreferenciasPush(preferencias) {
  const modalidades = Array.isArray(preferencias?.modalidades)
    ? [...new Set(preferencias.modalidades.filter((modalidade) => MODALIDADES_SUPORTADAS.has(modalidade)))]
    : [...PREFERENCIAS_PADRAO.modalidades];
  return {
    resultados: preferencias?.resultados === true,
    acumulados: preferencias?.acumulados === true,
    conteudo: preferencias?.conteudo === true,
    modalidades,
    jogos: jogosSalvos(preferencias?.jogos)
  };
}

function ehResultado(tipo) {
  return tipo === "resultado" || tipo === "resultado_diario" || tipo === "resultado_agendado";
}

function resultadosSelecionados(preferencias, payload) {
  const resultados = payload?.resultadosPorModalidade;
  if (!resultados || typeof resultados !== "object") return [];
  return Object.entries(resultados).filter(([modalidade]) =>
    preferencias.modalidades.includes(modalidade)
  );
}

export function resultadoDisponivelNaData(dados, data) {
  return dados?.dataApuracao === data
    && Boolean(dados?.numero)
    && Array.isArray(dados?.listaDezenas)
    && dados.listaDezenas.length > 0;
}

/**
 * O aviso segue o sorteio. De manhã (9h) vão os da noite anterior; das 11h às 19h59,
 * os que já saíram no próprio dia (domingo, Virada, véspera de Natal). Fora disso, silêncio.
 */
export function planoDoHorario(agora = new Date()) {
  const partes = (data) => Object.fromEntries(new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(data).map((p) => [p.type, p.value]));
  const dia = (p) => `${p.day}/${p.month}/${p.year}`;
  const hoje = partes(agora);
  const hora = Number(hoje.hour);
  if (hora === 9) {
    const ontem = partes(new Date(agora.getTime() - 24 * 60 * 60 * 1000));
    return { quando: "ontem", data: dia(ontem), esperar: Number(hoje.minute) < 30 };
  }
  if (hora >= 11 && hora < 20) {
    // Espera as duas loterias para mandar um aviso só; depois do limite, manda a que saiu.
    return { quando: "hoje", data: dia(hoje), esperar: hora < 13 || hora === 17 || hora === 18 };
  }
  return null;
}

/** respostas: [{ id, dados }], com dados nulo se a consulta falhou. avisados: Set de "id:concurso". */
export function resultadosParaAvisar(respostas, plano, avisados = new Set()) {
  const prontos = respostas.filter(({ dados }) => resultadoDisponivelNaData(dados, plano.data));
  const jaFoi = ({ id, dados }) => avisados.has(`${id}:${Number(dados.numero)}`);
  // Um aviso de resultado por dia: se já foi um hoje, o que atrasou vai às 9h de amanhã.
  if (plano.quando === "hoje" && prontos.some(jaFoi)) return [];
  const faltando = respostas.some(({ dados }) => !dados || dados.dataProximoConcurso === plano.data);
  if (faltando && plano.esperar) return [];
  return prontos.filter((r) => !jaFoi(r));
}

export function deveEnviarPush(preferencias, tipo, payload = {}) {
  const prefs = normalizarPreferenciasPush(preferencias || PREFERENCIAS_PADRAO);
  if (ehResultado(tipo) || tipo === "acumulado") {
    const selecionados = resultadosSelecionados(prefs, payload);
    if (payload.resultadosPorModalidade) {
      if (tipo === "acumulado") {
        return prefs.acumulados
          && selecionados.some(([, resultado]) => resultado?.acumulado === true);
      }
      return selecionados.some(([, resultado]) =>
        (prefs.resultados && resultado?.disponivel === true)
        || (prefs.acumulados && resultado?.acumulado === true)
      );
    }
    if (tipo === "acumulado") return prefs.acumulados;
    return prefs.resultados || (payload.acumulado === true && prefs.acumulados);
  }
  return prefs.conteudo;
}

export function categoriaPush(tipo) {
  if (ehResultado(tipo)) return "resultado";
  if (tipo === "acumulado") return "acumulado";
  return "conteudo";
}

export function personalizarPayloadPush(preferencias, tipo, payload) {
  const prefs = normalizarPreferenciasPush(preferencias || PREFERENCIAS_PADRAO);
  if ((ehResultado(tipo) || tipo === "acumulado") && payload.resultadosPorModalidade) {
    let selecionados = resultadosSelecionados(prefs, payload);
    if (!prefs.resultados || tipo === "acumulado") {
      selecionados = selecionados.filter(([, resultado]) => resultado?.acumulado === true);
    }
    if (selecionados.length === 0) return null;

    const comJogo = prefs.resultados && tipo !== "acumulado"
      && selecionados.some(([modalidade, resultado]) => temJogoNoConcurso(prefs, modalidade, resultado));
    const linhas = selecionados.map(([modalidade, resultado]) => {
      if (!prefs.resultados) {
        const estimativa = resultado.estimativa > 0
          ? ` Próximo prêmio estimado: ${resultado.estimativaFormatada}.`
          : "";
        return `${resultado.nome} acumulou.${estimativa}`;
      }

      const acumulado = prefs.acumulados && resultado.acumulado
        ? ` Acumulou${resultado.estimativa > 0 ? `; próximo prêmio estimado em ${resultado.estimativaFormatada}` : ""}.`
        : "";
      const seu = temJogoNoConcurso(prefs, modalidade, resultado) ? " (você tem jogo)" : "";
      return `${resultado.nome} #${resultado.concurso}${seu}: ${resultado.dezenas}.${acumulado}`;
    });
    const quando = payload.quando === "hoje" ? "hoje" : "ontem";
    const somenteAcumulados = !prefs.resultados || tipo === "acumulado";
    return {
      title: somenteAcumulados
        ? (selecionados.length === 1 ? `${selecionados[0][1].nome} acumulou` : "Prêmios acumulados")
        : (comJogo ? `🎯 Saiu o resultado do seu jogo de ${quando}` : `🎯 Resultados de ${quando}`),
      body: `${linhas.join(" | ")} ${comJogo ? "Toque para conferir seu jogo." : "Toque para conferir seus jogos salvos."}`,
      url: payload.url
    };
  }

  if (tipo !== "resultado" || payload.acumulado !== true) return payload;
  if (prefs.resultados && prefs.acumulados) return payload;
  if (prefs.acumulados) {
    return {
      ...payload,
      title: payload.acumuladoTitle,
      body: payload.acumuladoBody
    };
  }
  return {
    ...payload,
    body: payload.resultadoBody
  };
}
