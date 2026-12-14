// ===================================================================
// MONITORAMENTO DE USO
// ===================================================================
// Registra o que acontece no app, sem dezenas. O e-mail só entra depois do
// cadastro; antes disso há apenas um identificador aleatório do aparelho.

function idDoAparelho() {
  let id = localStorage.getItem('meu_volante_aparelho');
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('meu_volante_aparelho', id);
  }
  return id;
}

// Sessões antigas guardam endereços internos, que não pertencem a ninguém.
function emailReal(email) {
  return email && !String(email).endsWith('@loteriasnasa.pro') ? email : null;
}

// Envia a mesma ação ao Google Analytics (gtag em index.html), só com o nome
// da ação, o detalhe curto e a modalidade. Nunca e-mail, telefone ou dezenas.
function enviarAoAnalytics(evento, detalhe) {
  try {
    if (typeof window.gtag !== 'function') return;
    window.gtag('event', String(evento).slice(0, 40), {
      detalhe: String(detalhe).slice(0, 80),
      modalidade: typeof modalidadeAtual !== 'undefined' ? modalidadeAtual : undefined
    });
  } catch (_) { }
}

// Um link de recuperação de senha chegou a gravar "access_token=..." como
// detalhe. Qualquer coisa com cara de token ou endereço é descartada.
function detalheSeguro(detalhe) {
  const texto = String(detalhe ?? '');
  return /token|eyJ|[=&#@]/i.test(texto) ? 'removido' : texto;
}

function linhaDeUso(evento, detalhe = '') {
  const contato = JSON.parse(localStorage.getItem('loterias_nasa_visitor_lead') || 'null');
  return {
    aparelho: idDoAparelho(),
    email: emailReal(contato?.email) || contato?.telefone?.replace(/\D/g, '') || emailReal(typeof usuarioSessao !== 'undefined' && usuarioSessao?.email) || null,
    evento: String(evento).slice(0, 40),
    detalhe: detalheSeguro(detalhe).slice(0, 80),
    modalidade: typeof modalidadeAtual !== 'undefined' ? modalidadeAtual : null
  };
}

async function registrarEvento(evento, detalhe = '') {
  detalhe = detalheSeguro(detalhe);
  window.enviarToquesPendentes?.();
  enviarAoAnalytics(evento, detalhe);
  const cliente = typeof obterClienteSupabase === 'function' ? obterClienteSupabase() : null;
  if (!cliente) {
    console.warn('Evento de uso não registrado: cliente Supabase indisponível.');
    return false;
  }

  try {
    const { error } = await cliente.from('eventos_uso').insert(linhaDeUso(evento, detalhe));
    if (error) throw error;
    return true;
  } catch (error) {
    console.warn('Falha ao registrar evento de uso:', error?.message || error);
    return false;
  }
}
window.registrarEvento = registrarEvento;
window.idDoAparelho = idDoAparelho;

function acompanhar(nomeFuncao, evento, detalhe = () => '') {
  const original = window[nomeFuncao];
  if (typeof original !== 'function') return;
  window[nomeFuncao] = function (...args) {
    registrarEvento(evento, detalhe(...args));
    return original.apply(this, args);
  };
}

document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
  registrarEvento('abriu_app', window.contextoLoja?.ativo() && document.referrer.startsWith('android-app://') ? 'android' : 'navegador');
  acompanhar('mudarAba', 'abriu_tela', (aba) => aba);
  // O jogo que nasce no fim da apresentação não foi pedido: fica marcado à parte.
  acompanhar('gerarApostaNasaComMatriz4x4', 'gerou_jogo', () => window.origemDaGeracao || '');
  // salvou_jogo é contado em js/jornada.js, depois que o jogo entra na Carteira.
  acompanhar('conferirTodosBilhetesSalvos', 'conferiu_jogos');
  // calcularRateioBolao não é acompanhado: ela roda sozinha a cada atualização
  // de tela e na Carteira, então "usou_bolao" contava quem nunca abriu o bolão.
  acompanhar('abrirCadastroVisitante', 'viu_cadastro');
  acompanhar('entrarComoVisitanteGratis', 'concluiu_cadastro');
  acompanhar('abrirOrcamento', 'abriu_limite');
}, 100));
