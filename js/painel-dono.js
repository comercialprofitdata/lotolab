// ===================================================================
// PAINEL DO DONO
// ===================================================================
// Os dados só vêm do servidor, que confere o papel da conta. Sem isso, a
// função painel_dono recusa o pedido, mesmo que alguém abra esta tela.

function textoSeguro(valor) {
  const elemento = document.createElement('span');
  elemento.textContent = valor ?? '—';
  return elemento.innerHTML;
}

function dataCurta(valor) {
  return valor ? new Date(valor).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
}

function baixarContatos(contatos) {
  const celula = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const linhas = [['Nome', 'E-mail', 'Celular', 'Aceita novidades', 'Cadastro'].map(celula).join(';')];
  contatos.forEach((c) => linhas.push([c.nome, c.email, c.celular, c.novidades ? 'Sim' : 'Não', dataCurta(c.criado_em)].map(celula).join(';')));
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['﻿' + linhas.join('\n')], { type: 'text/csv;charset=utf-8' }));
  link.download = 'contatos-meu-volante.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}

async function renderizarVips(area) {
  const { data, error } = await obterClienteSupabase().rpc('listar_codigos_vip');
  if (error) {
    area.innerHTML = '<p class="gastos-nota">Rode o script RODAR-VIP.sql para ativar os códigos.</p>';
    return;
  }
  area.innerHTML = `
    <form id="vip-novo" class="vip-form">
      <input id="vip-nome" required maxlength="120" placeholder="Nome do testador ou da campanha" aria-label="Nome do testador ou da campanha" />
      <input id="vip-codigo" maxlength="32" pattern="[A-Za-z0-9][A-Za-z0-9-]{2,31}" placeholder="Código personalizado (opcional)" aria-label="Código personalizado (opcional)" title="Use de 3 a 32 letras, números ou hífens." />
      <input id="vip-usos" type="number" min="1" max="1000" value="1" aria-label="Quantidade de acessos" title="Quantidade de acessos" />
      <select id="vip-dias" aria-label="Validade">
        <option value="30">1 mês</option>
        <option value="60">2 meses</option>
        <option value="90">90 dias</option>
        <option value="365">1 ano</option>
        <option value="">Vitalício</option>
      </select>
      <button type="submit" class="ritual-ver">Criar código</button>
    </form>
    <div class="dono-rolagem"><table class="gastos-tabela">
      <thead><tr><th>Campanha / pessoa</th><th>Código</th><th>Validade</th><th>Usado</th><th></th></tr></thead>
      <tbody>${data.map((v) => `<tr>
        <td>${textoSeguro(v.nome)}</td><td>${textoSeguro(v.codigo)}</td>
        <td>${v.dias ? `${v.dias} dias` : 'Vitalício'}</td><td>${v.usos}/${v.usos_max}</td>
        <td class="vip-acoes">
          <button type="button" class="fluxo-link" data-copiar="${textoSeguro(v.codigo)}">Copiar link</button>
          <button type="button" class="fluxo-link" data-enviar="${textoSeguro(v.codigo)}" data-nome="${textoSeguro(v.nome)}">WhatsApp</button>
          <button type="button" class="fluxo-link" data-alterar="${textoSeguro(v.codigo)}" data-ativo="${!v.ativo}">${v.ativo ? 'Desativar' : 'Reativar'}</button>
        </td></tr>`).join('') || '<tr><td colspan="5">Nenhum código criado.</td></tr>'}</tbody>
    </table></div>`;

  area.querySelector('#vip-novo').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const nome = area.querySelector('#vip-nome').value.trim();
    const codigo = area.querySelector('#vip-codigo').value.trim().toUpperCase();
    const usos = Number(area.querySelector('#vip-usos').value);
    const dias = area.querySelector('#vip-dias').value;
    if (!nome || !Number.isInteger(usos) || usos < 1 || usos > 1000) {
      toast('Informe o nome da campanha e uma quantidade entre 1 e 1.000.', '⚠️');
      return;
    }

    const cliente = obterClienteSupabase();
    const resultado = codigo
      ? await cliente.rpc('criar_codigo_vip_personalizado', {
        p_codigo: codigo,
        p_nome: nome,
        p_dias: dias ? Number(dias) : null,
        p_usos: usos
      })
      : await cliente.rpc('criar_codigo_vip', {
        p_nome: nome,
        p_dias: dias ? Number(dias) : null,
        p_usos: usos
      });
    if (resultado.error) {
      const mensagem = resultado.error.code === '23505'
        ? 'Este código já existe. Escolha outro.'
        : resultado.error.code === '42883'
          ? 'Atualize o recurso de cupons no Supabase para criar códigos personalizados.'
          : 'Não foi possível criar o código VIP.';
      toast(mensagem, '⚠️');
      return;
    }
    if (typeof resultado.data !== 'string' || !resultado.data) {
      toast('O servidor não confirmou a criação do código. Atualize a lista antes de tentar novamente.', '⚠️');
      return;
    }
    toast(`Código ${resultado.data} criado. Copie o link para enviar pelo Direct.`, '✅');
    await renderizarVips(area);
  });
  area.querySelectorAll('[data-copiar]').forEach((botao) => botao.addEventListener('click', async () => {
    const link = `${window.location.origin}${window.location.pathname}?vip=${encodeURIComponent(botao.dataset.copiar)}`;
    try {
      await navigator.clipboard.writeText(link);
      toast('Link VIP copiado. Você já pode enviar pelo Direct.', '✅');
    } catch {
      toast('Não foi possível copiar o link. Verifique a permissão de área de transferência do navegador.', '⚠️');
    }
  }));
  area.querySelectorAll('[data-enviar]').forEach((botao) => botao.addEventListener('click', () => {
    const link = `${window.location.origin}/?vip=${encodeURIComponent(botao.dataset.enviar)}`;
    const texto = `Seu acesso VIP ao LotoLab: ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
  }));
  area.querySelectorAll('[data-alterar]').forEach((botao) => botao.addEventListener('click', async () => {
    const { error: erro } = await obterClienteSupabase().rpc('alterar_codigo_vip', {
      p_codigo: botao.dataset.alterar,
      p_ativo: botao.dataset.ativo === 'true'
    });
    if (erro) {
      toast('Não foi possível alterar o status do código VIP.', '⚠️');
      return;
    }
    renderizarVips(area);
  }));
}

function htmlPainel(d) {
  const numero = (rotulo, valor) => `<div class="dono-numero"><strong>${textoSeguro(valor)}</strong><span>${rotulo}</span></div>`;
  const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(d.receita);
  return `
    <div class="dono-grade">
      ${numero('Cadastros', d.cadastros)}
      ${numero('Aparelhos', d.aparelhos)}
      ${numero('Ativos em 7 dias', d.ativos_7d)}
      ${numero('Jogos gerados', d.jogos_gerados)}
      ${numero('Jogos salvos', d.jogos_salvos)}
      ${numero('Pagamentos', d.pagamentos)}
      ${numero('Receita confirmada', moeda)}
      ${numero('Exclusões pendentes', d.exclusoes)}
    </div>

    <h3>Quem está usando</h3>
    <div class="dono-rolagem"><table class="gastos-tabela">
      <thead><tr><th>Pessoa</th><th>Gerados</th><th>Salvos</th><th>Último uso</th></tr></thead>
      <tbody>${d.uso.map((u) => `<tr><td>${textoSeguro(u.pessoa)}</td><td>${u.jogos_gerados}</td><td>${u.jogos_salvos}</td><td>${dataCurta(u.ultimo_uso)}</td></tr>`).join('') || '<tr><td colspan="4">Sem registros ainda.</td></tr>'}</tbody>
    </table></div>

    <h3>Contatos</h3>
    <button type="button" class="gastos-editar" id="dono-exportar">Baixar contatos (CSV)</button>
    <div class="dono-rolagem"><table class="gastos-tabela">
      <thead><tr><th>Nome</th><th>E-mail</th><th>Celular</th><th>Novidades</th></tr></thead>
      <tbody>${d.contatos.map((c) => `<tr><td>${textoSeguro(c.nome)}</td><td>${textoSeguro(c.email)}</td><td>${textoSeguro(c.celular)}</td><td>${c.novidades ? 'Sim' : 'Não'}</td></tr>`).join('') || '<tr><td colspan="4">Sem contatos ainda.</td></tr>'}</tbody>
    </table></div>

    <h3>Pedidos de exclusão</h3>
    <div class="dono-rolagem"><table class="gastos-tabela">
      <thead><tr><th>Contato</th><th>Origem</th><th>Pedido em</th></tr></thead>
      <tbody>${d.fila_exclusao.map((f) => `<tr><td>${textoSeguro(f.contato)}</td><td>${textoSeguro(f.origem)}</td><td>${dataCurta(f.solicitado_em)}</td></tr>`).join('') || '<tr><td colspan="3">Nenhum pedido pendente.</td></tr>'}</tbody>
    </table></div>`;
}

// Gestão: semana contra semana, funil, tendência de 30 dias, retenção e alertas.
function variacao(atual, anterior) {
  if (!anterior) return atual ? "<em class=\"dono-sobe\">novo</em>" : "";
  const pct = Math.round(((atual - anterior) / anterior) * 100);
  if (pct === 0) return "<em>= semana passada</em>";
  return pct > 0 ? `<em class="dono-sobe">↑ ${pct}%</em>` : `<em class="dono-desce">↓ ${Math.abs(pct)}%</em>`;
}

function percentual(parte, todo) {
  return todo ? Math.round((parte / todo) * 100) + "%" : "—";
}

function htmlGestao(g) {
  const s = g.semana || {};
  const c = g.cadastros || {};
  const r = g.retencao || {};
  const cartao = (rotulo, atual, anterior) => `<div class="dono-numero"><strong>${atual ?? 0}</strong><span>${rotulo}</span>${variacao(atual || 0, anterior || 0)}</div>`;

  const alertas = [];
  if (s.ativos_ant && s.ativos < s.ativos_ant * 0.7) alertas.push("Pessoas ativas caíram mais de 30% na semana.");
  if (c.anterior && c.atual < c.anterior * 0.6) alertas.push("Cadastros caíram mais de 40% na semana.");
  if (s.geraram && s.salvaram / s.geraram < 0.1) alertas.push("Menos de 10% de quem gera jogo está salvando.");
  const ultimoDia = (g.dias || []).slice(-1)[0];
  if (ultimoDia && new Date().getHours() >= 18 && !ultimoDia.salvaram) alertas.push("Ninguém salvou jogo hoje.");
  const falhas = (g.falhas_cadastro || []).reduce((t, f) => t + f.vezes, 0);
  if (falhas >= 5) alertas.push(`${falhas} cadastros falharam em 30 dias. Veja os motivos abaixo.`);

  const dias = g.dias || [];
  const maximo = Math.max(1, ...dias.map((d) => d.ativos));
  const barras = dias.map((d) => {
    const data = new Date(d.dia + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    const texto = `${data}: ${d.ativos} ativos, ${d.salvaram} salvaram`;
    return `<div class="dono-barra" title="${texto}" aria-label="${texto}" tabindex="0"><i style="height:${Math.max(2, (d.ativos / maximo) * 100)}%"></i></div>`;
  }).join("");

  const etapa = (rotulo, valor, base) => `<div class="dono-etapa"><span>${rotulo}</span><div class="dono-etapa-trilho"><i style="width:${base ? Math.max(2, (valor / base) * 100) : 0}%"></i></div><strong>${valor ?? 0} · ${percentual(valor, base)}</strong></div>`;

  return `
    <h3>Alertas</h3>
    ${alertas.length ? `<ul class="dono-alertas">${alertas.map((a) => `<li>⚠️ ${a}</li>`).join("")}</ul>` : "<p class=\"gastos-nota\">✅ Nada fora do normal nesta semana.</p>"}

    <h3>Últimos 7 dias (contra os 7 anteriores)</h3>
    <div class="dono-grade">
      ${cartao("Pessoas ativas", s.ativos, s.ativos_ant)}
      ${cartao("Geraram jogo", s.geraram, s.geraram_ant)}
      ${cartao("Salvaram jogo", s.salvaram, s.salvaram_ant)}
      ${cartao("Conferiram jogos", s.conferiram, s.conferiram_ant)}
      ${cartao("Cadastros", c.atual, c.anterior)}
      <div class="dono-numero"><strong>${g.avisos ?? 0}</strong><span>Com aviso de resultado ligado</span></div>
    </div>

    <h3>Funil da semana</h3>
    <div class="dono-funil">
      ${etapa("Abriram o app", s.ativos, s.ativos)}
      ${etapa("Geraram jogo", s.geraram, s.ativos)}
      ${etapa("Salvaram jogo", s.salvaram, s.ativos)}
      ${etapa("Conferiram", s.conferiram, s.ativos)}
    </div>

    <h3>Pessoas ativas por dia (30 dias)</h3>
    <div class="dono-grafico" role="img" aria-label="Pessoas ativas por dia nos últimos 30 dias">${barras || "<p class=\"gastos-nota\">Sem dados.</p>"}</div>
    <p class="gastos-nota" id="dono-dia-info">Toque numa barra para ver o dia. Maior dia: ${maximo} pessoas.</p>

    <h3>Retenção</h3>
    <p class="gastos-nota">De <strong>${r.novos ?? 0}</strong> pessoas que chegaram na semana retrasada, <strong>${r.voltaram ?? 0}</strong> voltaram nesta semana (${percentual(r.voltaram, r.novos)}).</p>

    <h3>Por que o cadastro falhou (30 dias)</h3>
    <div class="dono-rolagem"><table class="gastos-tabela">
      <thead><tr><th>Motivo</th><th>Vezes</th></tr></thead>
      <tbody>${(g.falhas_cadastro || []).map((f) => `<tr><td>${textoSeguro(f.motivo)}</td><td>${f.vezes}</td></tr>`).join("") || "<tr><td colspan=\"2\">Nenhuma falha.</td></tr>"}</tbody>
    </table></div>
    <h3>Totais desde o início</h3>`;
}

async function abrirPainelDono() {
  const tela = document.createElement('div');
  tela.id = 'painel-dono';
  tela.className = 'folha-fundo ritual-tela';
  tela.setAttribute('role', 'dialog');
  tela.setAttribute('aria-modal', 'true');
  tela.innerHTML = `
    <div class="dono-conteudo">
      <div class="dono-topo"><h2>Painel do dono</h2><button type="button" class="gastos-editar" id="dono-fechar">Fechar</button></div>
      <div id="dono-corpo"><p class="gastos-nota">Carregando...</p></div>
    </div>`;
  document.body.appendChild(tela);
  tela.querySelector('#dono-fechar').addEventListener('click', () => tela.remove());

  const corpo = tela.querySelector('#dono-corpo');
  const { data, error } = await obterClienteSupabase().rpc('painel_dono');
  if (error) {
    corpo.innerHTML = '<p class="gastos-nota">Acesso negado. Entre com a conta do dono.</p>';
    return;
  }
  const gestao = await obterClienteSupabase().rpc('painel_gestao');
  corpo.innerHTML = `
    <div class="dono-periodos" role="group" aria-label="Partes do painel">
      <button type="button" data-parte="jornada" aria-pressed="true">Jornada</button>
      <button type="button" data-parte="resumo" aria-pressed="false">Resumo e pessoas</button>
    </div>
    <div id="dono-jornada"></div>
    <div id="dono-resumo" hidden>${(gestao.error ? '' : htmlGestao(gestao.data)) + htmlPainel(data)}</div>`;
  corpo.querySelectorAll('[data-parte]').forEach((botao) => botao.addEventListener('click', () => {
    corpo.querySelectorAll('[data-parte]').forEach((b) => b.setAttribute('aria-pressed', String(b === botao)));
    corpo.querySelector('#dono-jornada').hidden = botao.dataset.parte !== 'jornada';
    corpo.querySelector('#dono-resumo').hidden = botao.dataset.parte !== 'resumo';
  }));
  window.carregarJornada?.(corpo.querySelector('#dono-jornada'));
  corpo.querySelectorAll('.dono-barra').forEach((barra) => {
    const mostrar = () => { corpo.querySelector('#dono-dia-info').textContent = barra.getAttribute('aria-label'); };
    barra.addEventListener('click', mostrar);
    barra.addEventListener('focus', mostrar);
    barra.addEventListener('mouseenter', mostrar);
  });
  corpo.querySelector('#dono-exportar').addEventListener('click', () => baixarContatos(data.contatos));
}
window.abrirPainelDono = abrirPainelDono;

document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
  // O painel antigo trazia dados locais e de exemplo: toda entrada leva ao novo.
  const mudar = window.mudarAba;
  window.mudarAba = function (aba, ...resto) {
    if (aba === 'admin') {
      abrirPainelDono();
      return undefined;
    }
    return mudar.call(this, aba, ...resto);
  };

  // Quem já tem conta entra sem passar pelo cadastro novo.
  const formulario = document.querySelector('#modal-cadastro-visitante form');
  if (formulario && !document.getElementById('cadastro-ja-tenho-conta')) {
    const entrar = document.createElement('button');
    entrar.type = 'button';
    entrar.id = 'cadastro-ja-tenho-conta';
    entrar.className = 'fluxo-link';
    entrar.textContent = 'Já tenho conta com senha';
    entrar.addEventListener('click', () => {
      const modal = document.getElementById('modal-cadastro-visitante');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      document.getElementById('modal-auth-saas')?.classList.remove('hidden');
    });
    formulario.after(entrar);
  }
}, 300));
