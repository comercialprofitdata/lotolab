// Plataforma LotoLab: transforma o histórico oficial da CAIXA em páginas estáticas.
//
//   node scripts/gerar-plataforma.mjs derivar          brutos (dados/brutos) -> dados/<loteria>.json
//   node scripts/gerar-plataforma.mjs atualizar [--so-caixa] [--resumo <arquivo>]  CAIXA (e, sem --so-caixa, o espelho) -> dados/<loteria>.json
//   node scripts/gerar-plataforma.mjs paginas <saida>  dados/<loteria>.json -> <saida>/<slug>/...
//
// Páginas: /<slug>/ (loteria), /<slug>/ano/<ano>/ (concursos do ano; fora da raiz porque /mega-sena/2024/ é o concurso 2024), /<slug>/<n>/ (concurso),
// e /sitemap-<slug>.xml. Nada aqui inventa número: tudo sai do JSON oficial e cita a fonte.
import fs from 'fs';
import path from 'path';

export const LOTERIAS = {
  megasena: { slug: 'mega-sena', nome: 'Mega-Sena', faixaPrincipal: '6 acertos' },
  lotofacil: { slug: 'lotofacil', nome: 'Lotofácil', faixaPrincipal: '15 acertos' },
  quina: { slug: 'quina', nome: 'Quina', faixaPrincipal: 'quina' },
  lotomania: { slug: 'lotomania', nome: 'Lotomania', faixaPrincipal: '20 acertos' },
  diadesorte: { slug: 'dia-de-sorte', nome: 'Dia de Sorte', faixaPrincipal: '7 acertos' }
};
const SITE = 'https://loterias.pd.dev.br';
const API = 'https://servicebus2.caixa.gov.br/portaldeloterias/api/';

// ---------------------------------------------------------------- derivar
const limparCidade = (s) => String(s || '').trim().replace(/\s+/g, ' ');

export function derivarConcurso(d) {
  return {
    n: Number(d.numero),
    d: d.dataApuracao,
    dz: (d.listaDezenas || []).map(Number),
    o: (d.dezenasSorteadasOrdemSorteio || []).map(Number),
    f: (d.listaRateioPremio || []).map((r) => [r.descricaoFaixa, Number(r.numeroDeGanhadores) || 0, Number(r.valorPremio) || 0]),
    c: (d.listaMunicipioUFGanhadores || []).map((c) => [limparCidade(c.municipio), String(c.uf || '').trim(), Number(c.ganhadores) || 1]),
    a: Number(d.valorArrecadado) || 0,
    ac: d.acumulado === true,
    e: Number(d.valorEstimadoProximoConcurso) || 0,
    x: d.indicadorConcursoEspecial === 2 ? 1 : 0,
    // A CAIXA manda o campo cheio de caracteres nulos nas loterias sem time/mês; o Dia de Sorte às vezes vem com o número do mês.
    tm: textoTime(d.nomeTimeCoracaoMesSorte),
    // es=1: veio do espelho público, não da CAIXA. A página diz isso com todas as letras.
    ...(d._espelho ? { es: 1 } : {})
  };
}

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export function textoTime(v) {
  const t = String(v || '').replace(/[\u0000-\u001f]/g, '').trim();
  return /^\d{1,2}$/.test(t) && +t >= 1 && +t <= 12 ? MESES[+t - 1] : t;
}

function derivar() {
  for (const lot of Object.keys(LOTERIAS)) {
    const dir = path.join('dados', 'brutos', lot);
    if (!fs.existsSync(dir)) continue;
    const lista = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f))
      .map((f) => derivarConcurso(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))))
      .sort((a, b) => a.n - b.n);
    const saida = { loteria: lot, fonte: API + lot + '/<concurso>', coletadoEm: new Date().toISOString().slice(0, 10), concursos: lista };
    fs.writeFileSync(path.join('dados', lot + '.json'), JSON.stringify(saida));
    console.log(lot, lista.length, 'concursos');
  }
}

const ESPELHO = 'https://loteriascaixa-api.herokuapp.com/api/';
// Converte o formato do espelho para o formato da CAIXA.
export function doEspelho(d) {
  if (!d || !d.concurso) return null;
  return {
    numero: d.concurso, dataApuracao: d.data, listaDezenas: d.dezenas || [],
    dezenasSorteadasOrdemSorteio: d.dezenasOrdemSorteio || [],
    listaRateioPremio: (d.premiacoes || []).map((p) => ({ descricaoFaixa: p.descricao, numeroDeGanhadores: p.ganhadores, valorPremio: p.valorPremio })),
    listaMunicipioUFGanhadores: (d.localGanhadores || []).map((l) => ({ municipio: l.municipio, uf: l.uf, ganhadores: l.ganhadores })),
    valorArrecadado: d.valorArrecadado, acumulado: d.acumulou === true,
    valorEstimadoProximoConcurso: d.valorEstimadoProximoConcurso,
    indicadorConcursoEspecial: d.concursoEspecial ? 2 : 1,
    nomeTimeCoracaoMesSorte: d.timeCoracao || d.mesSorte || '',
    numeroConcursoProximo: d.proximoConcurso, dataProximoConcurso: d.dataProximoConcurso,
    _espelho: true
  };
}

// Busca na CAIXA os concursos novos e re-baixa os 3 últimos (a CAIXA às vezes corrige o rateio).
// Se a CAIXA não responder, mantém o que já está guardado.
// soCaixa: o robô do PC (scripts/robo-resultados.mjs) só grava o que veio da CAIXA, nunca o espelho.
// Devolve um resumo por loteria, que o robô usa na mensagem do commit.
async function atualizar({ soCaixa = false } = {}) {
  const pegar = async (lot, n) => {
    for (let t = 0; t < 3; t++) {
      try {
        const r = await fetch(API + lot + (n ? '/' + n : ''), { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (LotoLab)' }, signal: AbortSignal.timeout(20000) });
        if (r.ok) { const d = await r.json(); if (d && d.numero) return d; }
      } catch (_) {}
      await new Promise((ok) => setTimeout(ok, 2000 * (t + 1)));
    }
    if (soCaixa) return null;
    // A CAIXA recusa servidores na nuvem (GitHub, Supabase). Reserva: espelho público dos mesmos resultados.
    try {
      const r = await fetch(ESPELHO + lot + '/' + (n || 'latest'), { signal: AbortSignal.timeout(20000) });
      if (r.ok) return doEspelho(await r.json());
    } catch (_) {}
    return null;
  };
  const resumo = [];
  for (const lot of Object.keys(LOTERIAS)) {
    const arq = path.join('dados', lot + '.json');
    if (!fs.existsSync(arq)) continue;
    const dados = JSON.parse(fs.readFileSync(arq, 'utf8'));
    const ult = await pegar(lot, 0);
    if (!ult) {
      console.log(lot, soCaixa ? 'CAIXA sem resposta; mantido' : 'CAIXA e espelho sem resposta; mantido');
      resumo.push({ loteria: lot, ok: false, novos: [], corrigidos: [] });
      continue;
    }
    const mapa = new Map(dados.concursos.map((c) => [c.n, c]));
    const ultimoGuardado = dados.concursos.length ? dados.concursos[dados.concursos.length - 1].n : 0;
    const novos = [];
    const corrigidos = [];
    for (let n = Math.max(1, ultimoGuardado - 2); n <= ult.numero; n++) {
      const d = n === ult.numero ? ult : await pegar(lot, n);
      // Concurso sem dezenas ainda não foi sorteado.
      const valido = d && Number(d.numero) === n && Array.isArray(d.listaDezenas) && d.listaDezenas.length > 0;
      if (!valido) {
        // Um concurso novo que falhou abriria um buraco na sequência: para aqui e tenta na próxima vez.
        if (n > ultimoGuardado) break;
        continue;
      }
      const antes = mapa.get(n);
      if (antes && !antes.es && d._espelho) continue; // já temos o da CAIXA: o espelho não substitui
      const novo = derivarConcurso(d);
      if (!antes) novos.push(n);
      else if (JSON.stringify(antes) !== JSON.stringify(novo)) corrigidos.push(n);
      mapa.set(n, novo);
      await new Promise((ok) => setTimeout(ok, 800));
    }
    // Próximo sorteio, como a CAIXA anuncia: o vigia (scripts/vigia-resultados.mjs) usa para saber se o robô atrasou.
    const proximo = Number(ult.numero) >= ultimoGuardado && ult.numeroConcursoProximo && ult.dataProximoConcurso
      ? { n: Number(ult.numeroConcursoProximo), d: String(ult.dataProximoConcurso) } : null;
    const mudouProximo = proximo && JSON.stringify(proximo) !== JSON.stringify(dados.proximo || null);
    // Só regrava o arquivo quando algo mudou: o robô do PC não faz commit vazio.
    if (novos.length || corrigidos.length || mudouProximo) {
      if (proximo) dados.proximo = proximo;
      dados.concursos = [...mapa.values()].sort((a, b) => a.n - b.n);
      dados.coletadoEm = new Date().toISOString().slice(0, 10);
      fs.writeFileSync(arq, JSON.stringify(dados));
    }
    const fonte = ult._espelho ? 'ESPELHO (não oficial)' : 'CAIXA';
    console.log(lot, 'novos', novos.length, 'corrigidos', corrigidos.length, 'último', ult.numero, 'fonte do último:', fonte);
    resumo.push({ loteria: lot, ok: true, ultimo: Number(ult.numero), fonte: ult._espelho ? 'espelho' : 'caixa', novos, corrigidos, proximo });
  }
  return resumo;
}

// A sequência de concursos tem de ir de 1 até o último, sem buraco. Se não for, a publicação para:
// é melhor o site ficar na versão anterior do que sair com páginas faltando.
export function conferirSequencia(lot, lista) {
  if (!lista.length) throw new Error(`${lot}: nenhum concurso no arquivo`);
  for (let i = 0; i < lista.length; i++) {
    if (lista[i].n !== i + 1) throw new Error(`${lot}: sequência quebrada perto do concurso ${i + 1} (veio ${lista[i].n})`);
    if (!Array.isArray(lista[i].dz) || !lista[i].dz.length) throw new Error(`${lot}: concurso ${lista[i].n} sem dezenas`);
  }
}

// ---------------------------------------------------------------- utilidades de página
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dois = (n) => String(n).padStart(2, '0');
const paraData = (s) => { const [d, m, a] = s.split('/'); return new Date(Date.UTC(+a, +m - 1, +d)); };
const ano = (s) => Number(s.split('/')[2]);
// Antes de 01/07/1994 os valores estão em moedas antigas: não exibir como real.
const emReal = (dataStr) => paraData(dataStr) >= new Date(Date.UTC(1994, 6, 1));
const moeda = (v, dataStr) => {
  if (!emReal(dataStr)) return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' (moeda da época)';
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
};
const titulo = (s) => s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Da|Do|Das|Dos|E)\b/g, (w) => w.toLowerCase());
const lugar = ([mun, uf]) => (!uf || uf === '--' || /CANAL ELETR/i.test(mun)) ? 'internet (canal eletrônico)' : (mun ? titulo(mun) + '/' + uf : uf + ' (cidade não informada)');

// Loterias que já têm páginas (o rodapé só aponta para elas).
export let DISPONIVEIS = new Set();

export function casca({ titulo: t, descricao, canonical, profundidade, corpo, jsonld, robots, classe, scripts }) {
  const raiz = '../'.repeat(profundidade);
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(t)}</title>
  <meta name="description" content="${esc(descricao)}">
  ${robots ? `<meta name="robots" content="${robots}">` : ''}
  <link rel="canonical" href="${SITE}${canonical}">
  <meta property="og:title" content="${esc(t)}">
  <meta property="og:description" content="${esc(descricao)}">
  <meta property="og:url" content="${SITE}${canonical}">
  <meta name="theme-color" content="#020617">
  <link rel="icon" href="${raiz}favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="${raiz}site/site.css?v=11">
  <script src="${raiz}js/consentimento.js?v=3"></script>
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8085841865398374" crossorigin="anonymous"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-C94M7NSS32"></script>
  <script>window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', 'G-C94M7NSS32');</script>
  ${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}
</head>
<body${classe ? ` class="${classe}"` : ''}>
  <header class="nav">
    <div class="container nav-in">
    <a class="marca" href="${raiz}app-de-loterias/"><img src="${raiz}favicon.svg" width="34" height="34" alt=""><span>Loto<em>Lab</em></span></a>
    <nav class="menu" aria-label="Seções">
      <a href="${raiz}app-de-loterias/">Resultados</a>
      <a href="${raiz}mapa/">Mapa</a>
      <a href="${raiz}curiosidades/">Curiosidades</a>
      <a href="${raiz}quiz/">Quiz</a>
      <a href="${raiz}mundo/">Mundo</a>
      <a href="${raiz}mega-da-virada/" class="menu-virada">Virada</a>
    </nav>
    <a class="btn btn--primary btn--peq" href="${raiz}">Abrir o app</a>
    </div>
  </header>
  <main>
${corpo}
  </main>
  <footer class="container rodape">
    <a class="marca" href="${raiz}app-de-loterias/"><img src="${raiz}favicon.svg" width="34" height="34" alt=""><span>Loto<em>Lab</em></span></a>
    <p class="rodape-lema">Seus jogos organizados, seu gasto sob controle.</p>
    <nav aria-label="Loterias">
      ${Object.values(LOTERIAS).filter((l) => DISPONIVEIS.has(l.slug)).map((l) => `<a href="${raiz}${l.slug}/">${l.nome}</a>`).join('\n      ')}
      <a href="${raiz}mega-da-virada/">Mega da Virada</a>
      <a href="${raiz}mapa/">Mapa dos prêmios</a>
      <a href="${raiz}curiosidades/">Curiosidades</a>
      <a href="${raiz}quiz/">Quiz</a>
      <a href="${raiz}privacidade.html">Privacidade</a>
    </nav>
    <p>Página independente, sem vínculo com a CAIXA. Dados copiados da API oficial de resultados da CAIXA; em caso de diferença, vale o que a CAIXA publicar. Loteria é proibida para menores de 18 anos. Joga demais? <a href="https://jogadoresanonimos.com.br" rel="noopener">Jogadores Anônimos</a>.</p>
  </footer>
  <script src="${raiz}site/compartilhar.js?v=1" defer></script>
  <script>document.querySelectorAll('table.folha').forEach(function (t) { var h = t.querySelectorAll('thead th'); t.querySelectorAll('tbody tr').forEach(function (r) { Array.prototype.forEach.call(r.cells, function (c, i) { if (h[i]) c.setAttribute('data-l', h[i].textContent); }); }); });</script>
${scripts || ''}
</body>
</html>
`;
}

const bolas = (dz, max) => `<div class="dezenas">${dz.map((n) => `<span>${max >= 100 ? dois(n % 100) : dois(n)}</span>`).join('')}</div>`;

const chamadaApp = (raiz) => `
    <section class="faixa" aria-label="LotoLab no celular">
      <div class="container">
        <div>
          <h2>Guarde seu jogo e receba o resultado</h2>
          <p>O LotoLab confere seus jogos sozinho e avisa no celular quantos números você acertou. Grátis.</p>
        </div>
        <div class="acoes"><a class="btn btn--primary" href="${raiz}">Abrir o app</a><a class="btn btn--secondary" href="${raiz}app-de-loterias/#conferir">Conferir um jogo agora</a></div>
      </div>
    </section>`;

// "SAO PAULO" e "SÃO PAULO" são a mesma cidade: a CAIXA muda a grafia entre os anos.
const semAcento = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();

// ---------------------------------------------------------------- fatos de um concurso (só contas sobre dados oficiais)
export function fatosDoConcurso(lista, i, cfg) {
  const c = lista[i];
  const ant = lista[i - 1];
  const fatos = [];
  if (ant && ant.n === c.n - 1) {
    const rep = c.dz.filter((n) => ant.dz.includes(n));
    fatos.push(rep.length === 0 ? `Nenhuma dezena repetiu do concurso ${ant.n}.` : `${rep.length === 1 ? '1 dezena repetiu' : rep.length + ' dezenas repetiram'} do concurso ${ant.n}: ${rep.map(dois).join(', ')}.`);
  }
  const ganhadores = c.f[0] ? c.f[0][1] : 0;
  // sequência de acumulação que terminou (ou continua) neste concurso
  let seq = 0;
  for (let j = i - 1; j >= 0 && lista[j].ac && lista[j].n === lista[j + 1].n - 1; j--) seq++;
  if (ganhadores > 0 && seq > 0) fatos.push(`A faixa principal saiu depois de ${seq} ${seq === 1 ? 'concurso acumulado' : 'concursos acumulados seguidos'}.`);
  if (ganhadores === 0 && c.ac) fatos.push(`Acumulou${seq > 0 ? ` pela ${seq + 1}ª vez seguida` : ''}.`);
  const pares = c.dz.filter((n) => n % 2 === 0).length;
  fatos.push(`${pares} ${pares === 1 ? 'dezena par' : 'dezenas pares'} e ${c.dz.length - pares} ${c.dz.length - pares === 1 ? 'ímpar' : 'ímpares'}.`);
  // primeira vez da cidade na faixa principal (só entre concursos que publicam cidade)
  for (const cid of c.c) {
    if (!cid[1] || cid[1] === '--' || !cid[0]) continue;
    const antes = lista.slice(0, i).some((x) => x.c.some((y) => semAcento(y[0]) === semAcento(cid[0]) && y[1] === cid[1]));
    if (!antes) fatos.push(`Primeira aposta de ${lugar(cid)} na faixa principal da ${cfg.nome} entre os concursos que a CAIXA publica com cidade.`);
  }
  return fatos;
}

// ---------------------------------------------------------------- páginas
function paginaConcurso(lot, cfg, lista, i, coletadoEm) {
  const c = lista[i];
  const max = lot === 'lotomania' ? 100 : 0;
  const ant = lista[i - 1], prox = lista[i + 1];
  const fatos = fatosDoConcurso(lista, i, cfg);
  const g1 = c.f[0] ? c.f[0][1] : 0;
  const linhas = c.f.map(([desc, g, v]) => `<tr><td>${esc(desc)}</td><td class="num">${g.toLocaleString('pt-BR')}</td><td class="num">${g > 0 ? moeda(v, c.d) : '—'}</td></tr>`).join('');
  const locais = c.c.map((x) => `<li>${esc(lugar(x))}${x[2] > 1 ? ` (${x[2]} apostas)` : ''}</li>`).join('');
  const t = `Resultado ${cfg.nome} ${c.n} (${c.d}): dezenas, prêmios e ganhadores`;
  const desc = `${cfg.nome} concurso ${c.n}, sorteado em ${c.d}: ${c.dz.map(dois).join(' ')}. ${g1 > 0 ? g1 + ' aposta(s) na faixa principal' : 'Acumulou'}. Prêmios e cidades, direto da CAIXA.`;
  const corpo = `
    <section class="container secao">
      <p class="nota"><a href="../">${cfg.nome}</a> · <a href="../ano/${ano(c.d)}/">${ano(c.d)}</a></p>
      <h1>${cfg.nome} ${c.n}</h1>
      <p class="lead">Sorteio de ${c.d}.${c.x ? ' Concurso especial.' : ''}${c.tm ? ' ' + (lot === 'diadesorte' ? 'Mês de sorte' : 'Time do coração') + ': ' + esc(c.tm) + '.' : ''}</p>
      ${bolas(c.dz, max)}
      ${c.o.length && c.o.join() !== c.dz.join() ? `<p class="nota">Ordem do sorteio: ${c.o.map(dois).join(' ')}</p>` : ''}
      <div class="acoes"><button type="button" class="btn btn--primary" data-compartilhar-json="${esc(JSON.stringify({ loteria: cfg.nome, concurso: c.n, data: c.d, dezenas: max ? c.dz.map((n) => n % 100) : c.dz, status: g1 > 0 ? `${g1} ${g1 === 1 ? 'aposta acertou' : 'apostas acertaram'} a faixa principal` : 'Acumulou!', corVar: '--cor-' + lot, url: `${SITE}/${cfg.slug}/${c.n}/` }))}">Compartilhar no WhatsApp</button><a class="btn btn--secondary" href="../../app-de-loterias/#conferir">Conferir meu jogo</a></div>
    </section>
    <section class="container secao" aria-labelledby="t-premios">
      <h2 id="t-premios">Prêmios</h2>
      <div class="rolagem"><table class="folha"><thead><tr><th scope="col">Faixa</th><th scope="col">Ganhadores</th><th scope="col">Prêmio por aposta</th></tr></thead><tbody>${linhas}</tbody></table></div>
      ${c.a > 0 ? `<p class="nota">Arrecadação: ${moeda(c.a, c.d)}.</p>` : ''}
      ${locais ? `<h3>Onde saiu a faixa principal</h3><ul class="lista">${locais}</ul>` : (g1 > 0 ? '<p class="nota">A CAIXA não publica a cidade dos ganhadores deste concurso.</p>' : '')}
    </section>
    <section class="container secao" aria-labelledby="t-fatos">
      <h2 id="t-fatos">Sobre este sorteio</h2>
      <ul class="lista">${fatos.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <p class="nota">Cada sorteio é independente: nada disso muda a chance do próximo.</p>
    </section>
    <nav class="container secao paginacao" aria-label="Outros concursos">
      ${ant ? `<a class="btn btn--secondary" href="../${ant.n}/">Concurso ${ant.n}</a>` : '<span></span>'}
      ${prox ? `<a class="btn btn--secondary" href="../${prox.n}/">Concurso ${prox.n}</a>` : ''}
    </nav>
    <p class="container fonte">${c.es
      ? `Fonte: espelho público e não oficial dos resultados (${ESPELHO}${lot}/${c.n}), coletado em ${coletadoEm.split('-').reverse().join('/')}. Ainda não conferido com a CAIXA: em caso de diferença, vale o que a <a href="https://loterias.caixa.gov.br/" rel="noopener">CAIXA</a> publicar.`
      : `Fonte: API de resultados da CAIXA (${API}${lot}/${c.n}), coletado em ${coletadoEm.split('-').reverse().join('/')}.`}</p>
${chamadaApp('../../')}`;
  return casca({
    titulo: t, descricao: desc, canonical: `/${cfg.slug}/${c.n}/`, profundidade: 2, corpo,
    jsonld: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: cfg.nome, item: `${SITE}/${cfg.slug}/` },
      { '@type': 'ListItem', position: 2, name: String(ano(c.d)), item: `${SITE}/${cfg.slug}/ano/${ano(c.d)}/` },
      { '@type': 'ListItem', position: 3, name: `Concurso ${c.n}` }] }
  });
}

function tabelaConcursos(lista, max, prefixo) {
  return `<div class="rolagem"><table class="folha"><thead><tr><th scope="col">Concurso</th><th scope="col">Data</th><th scope="col">Dezenas</th><th scope="col">Faixa principal</th></tr></thead><tbody>${
    lista.map((c) => `<tr><td class="num"><a href="${prefixo}${c.n}/">${c.n}</a></td><td class="num">${c.d}</td><td class="num">${c.dz.map((n) => dois(max ? n % 100 : n)).join(' ')}</td><td>${c.f[0] && c.f[0][1] > 0 ? c.f[0][1] + ' ganhador' + (c.f[0][1] > 1 ? 'es' : '') : 'acumulou'}</td></tr>`).join('')
  }</tbody></table></div>`;
}

function paginaAno(lot, cfg, lista, a, anos) {
  const max = lot === 'lotomania' ? 100 : 0;
  const doAno = lista.filter((c) => ano(c.d) === a).reverse();
  const corpo = `
    <section class="container secao">
      <p class="nota"><a href="../../">${cfg.nome}</a></p>
      <h1>${cfg.nome}: resultados de ${a}</h1>
      <p class="lead">${doAno.length} concursos, do ${doAno[doAno.length - 1].n} ao ${doAno[0].n}.</p>
      ${tabelaConcursos(doAno, max, '../../')}
      <p class="nota">Outros anos: ${anos.map((x) => x === a ? `<strong>${x}</strong>` : `<a href="../${x}/">${x}</a>`).join(' ')}</p>
    </section>
${chamadaApp('../../../')}`;
  return casca({ titulo: `Resultados da ${cfg.nome} em ${a}: todos os concursos`, descricao: `Todos os ${doAno.length} concursos da ${cfg.nome} em ${a}, com dezenas e ganhadores. Dados da CAIXA.`, canonical: `/${cfg.slug}/ano/${a}/`, profundidade: 3, corpo });
}

// ================================================================ GRÁFICOS (SVG puro, uma série, cor única)
// Barras finas com 2px de folga, topo arredondado, grade discreta, dica ao passar o dedo/mouse
// (<title>) e a mesma informação numa tabela logo abaixo (acessível e para quem quer o número exato).
export function graficoBarras(pontos, { altura = 220, rotuloCada = 1, fmt = (v) => v.toLocaleString('pt-BR'), titulo: tt = '' } = {}) {
  const L = 720, H = altura, esq = 44, base = H - 24, topo = 8;
  const max = Math.max(...pontos.map((p) => p.v), 1);
  const passo = (L - esq) / pontos.length, larg = Math.max(2, passo - 2);
  const escala = (v) => (base - topo) * v / max;
  const grade = [0, 0.5, 1].map((t) => { const y = base - (base - topo) * t; return `<line x1="${esq}" x2="${L}" y1="${y}" y2="${y}" class="g-grade"/><text x="${esq - 6}" y="${y + 4}" class="g-eixo" text-anchor="end">${esc(fmt(max * t))}</text>`; }).join('');
  const barras = pontos.map((p, i) => {
    const h = escala(p.v), x = esq + i * passo + 1, y = base - h;
    const r = Math.min(4, larg / 2, h);
    const caminho = h <= 0 ? '' : `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + larg - r}Q${x + larg},${y} ${x + larg},${y + r}V${base}Z`;
    const rot = i % rotuloCada === 0 ? `<text x="${x + larg / 2}" y="${H - 6}" class="g-eixo" text-anchor="middle">${esc(p.rotulo)}</text>` : '';
    return `<g class="g-barra"><rect x="${x - 1}" y="${topo}" width="${passo}" height="${base - topo}" class="g-alvo"/><path d="${caminho}"/><title>${esc(p.dica || p.rotulo + ': ' + fmt(p.v))}</title></g>${rot}`;
  }).join('');
  return `<svg class="grafico" viewBox="0 0 ${L} ${H}" role="img" aria-label="${esc(tt)}">${grade}${barras}</svg>`;
}

function estatisticasLoteria(lot, cfg, lista) {
  const max = lot === 'lotomania' ? 100 : 0;
  // 1) frequência de cada dezena
  const f = {}; for (const c of lista) for (const n of c.dz) f[n] = (f[n] || 0) + 1;
  const nums = Object.keys(f).map(Number).sort((a, b) => a - b);
  const pf = nums.map((n) => ({ rotulo: dois(max ? n % 100 : n), v: f[n], dica: `Dezena ${dois(max ? n % 100 : n)}: saiu ${f[n]} vezes` }));
  // 2) por ano: % de concursos que acumularam
  const anos = {};
  for (const c of lista) { const a = ano(c.d); (anos[a] ||= { n: 0, ac: 0, arr: 0, comArr: 0 }); anos[a].n++; if (c.ac) anos[a].ac++; if (c.a > 0 && emReal(c.d)) { anos[a].arr += c.a; anos[a].comArr++; } }
  // Só anos em que a CAIXA publicou a arrecadação de todos os concursos (somar ano incompleto engana).
  for (const a of Object.keys(anos)) anos[a].temArr = anos[a].comArr === anos[a].n;
  const lAnos = Object.keys(anos).map(Number).sort((a, b) => a - b);
  const pa = lAnos.map((a) => ({ rotulo: String(a).slice(2), v: Math.round(anos[a].ac / anos[a].n * 100), dica: `${a}: ${anos[a].ac} de ${anos[a].n} concursos acumularam (${Math.round(anos[a].ac / anos[a].n * 100)}%)` }));
  // 3) arrecadação por ano (só anos com o dado publicado, em real)
  const anosArr = lAnos.filter((a) => anos[a].temArr);
  const bi = (v) => (v / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' bi';
  const pr = anosArr.map((a) => ({ rotulo: String(a).slice(2), v: anos[a].arr, dica: `${a}: ${Number(anos[a].arr).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })} arrecadados` }));
  const cada = (n) => Math.max(1, Math.ceil(n / 14));
  const tabela = (cab, linhas) => `<details class="tabela-graf"><summary>Ver em tabela</summary><div class="rolagem"><table class="folha"><thead><tr>${cab.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${linhas}</tbody></table></div></details>`;
  return `
    <section class="container secao" aria-labelledby="t-est">
      <h2 id="t-est">Estatísticas da ${cfg.nome}</h2>
      <div class="graficos">
        <figure class="painel">
          <figcaption><strong>Quantas vezes cada dezena saiu</strong><span>Em ${lista.length.toLocaleString('pt-BR')} concursos. Passe o dedo ou o mouse nas barras.</span></figcaption>
          ${graficoBarras(pf, { rotuloCada: cada(pf.length) * (pf.length > 40 ? 1 : 1), titulo: 'Frequência de cada dezena' })}
          <p class="nota">Cada sorteio é independente: a dezena que saiu mais não tem mais chance no próximo.</p>
          ${tabela(['Dezena', 'Vezes'], pf.map((p) => `<tr><td class="num">${p.rotulo}</td><td class="num">${p.v}</td></tr>`).join(''))}
        </figure>
        <figure class="painel">
          <figcaption><strong>Quanto acumulou, ano a ano</strong><span>Porcentagem dos concursos sem ganhador na faixa principal.</span></figcaption>
          ${graficoBarras(pa, { rotuloCada: cada(pa.length), fmt: (v) => Math.round(v) + '%', titulo: 'Porcentagem de concursos acumulados por ano' })}
          ${tabela(['Ano', 'Concursos', 'Acumularam'], lAnos.map((a) => `<tr><td class="num">${a}</td><td class="num">${anos[a].n}</td><td class="num">${anos[a].ac}</td></tr>`).join(''))}
        </figure>
        ${pr.length > 2 ? `<figure class="painel">
          <figcaption><strong>Quanto foi apostado por ano</strong><span>Arrecadação somada, nos anos em que a CAIXA publica o valor. Sem correção pela inflação.</span></figcaption>
          ${graficoBarras(pr, { rotuloCada: cada(pr.length), fmt: bi, titulo: 'Arrecadação por ano' })}
          ${tabela(['Ano', 'Arrecadação'], anosArr.map((a) => `<tr><td class="num">${a}</td><td class="num">${Number(anos[a].arr).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}</td></tr>`).join(''))}
        </figure>` : ''}
      </div>
    </section>`;
}

function paginaLoteria(lot, cfg, lista, anos, coletadoEm) {
  const max = lot === 'lotomania' ? 100 : 0;
  const u = lista[lista.length - 1];
  const comPremio = lista.filter((c) => c.f[0] && c.f[0][1] > 0);
  const acumulados = lista.length - comPremio.length;
  let maior = null;
  for (const c of comPremio) if (emReal(c.d) && (!maior || c.f[0][2] > maior.f[0][2])) maior = c;
  let seq = 0, maxSeq = 0, fimSeq = null;
  for (const c of lista) { if (c.ac) { seq++; if (seq > maxSeq) { maxSeq = seq; fimSeq = c; } } else seq = 0; }
  const uf = {};
  for (const c of lista) for (const x of c.c) { const k = !x[1] || x[1] === '--' ? 'Internet' : x[1]; uf[k] = (uf[k] || 0) + (x[2] || 1); }
  const topUf = Object.entries(uf).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const corpo = `
    <section class="container secao">
      <h1>${cfg.nome}: resultados e histórico</h1>
      <p class="lead">Último concurso: ${u.n}, de ${u.d}. Todos os ${lista.length.toLocaleString('pt-BR')} concursos desde ${lista[0].d}.</p>
      ${bolas(u.dz, max)}
      <div class="acoes"><a class="btn btn--primary" href="./${u.n}/">Ver o concurso ${u.n}</a><a class="btn btn--secondary" href="../app-de-loterias/#conferir">Conferir meu jogo</a></div>
    </section>
    <section class="container secao" aria-labelledby="t-numeros">
      <h2 id="t-numeros">A ${cfg.nome} em números</h2>
      <div class="numeros">
        <div><span class="figura">${lista.length.toLocaleString('pt-BR')}</span><span class="rotulo">concursos</span></div>
        <div><span class="figura">${Math.round(acumulados / lista.length * 100)}%</span><span class="rotulo">acumularam</span></div>
        <div><span class="figura">${maxSeq}</span><span class="rotulo">maior sequência acumulada${fimSeq ? `, até o <a href="./${fimSeq.n}/">${fimSeq.n}</a>` : ''}</span></div>
        ${maior ? `<div><span class="figura">${(maior.f[0][2] / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi</span><span class="rotulo">maior prêmio por aposta, <a href="./${maior.n}/">concurso ${maior.n}</a></span></div>` : ''}
      </div>
      <p class="nota">Valores sem correção pela inflação.</p>
    </section>
    ${topUf.length ? `<section class="container secao" aria-labelledby="t-estados">
      <h2 id="t-estados">Estados com mais apostas premiadas na faixa principal</h2>
      <ol class="ranking">${topUf.map(([k, v]) => `<li><strong>${k}</strong> ${v.toLocaleString('pt-BR')}</li>`).join('')}</ol>
      <p class="nota">Mostra onde se aposta mais, não onde há mais sorte. Conta só os concursos em que a CAIXA publica a cidade.</p>
    </section>` : ''}
${estatisticasLoteria(lot, cfg, lista)}
    <section class="container secao" aria-labelledby="t-ultimos">
      <h2 id="t-ultimos">Últimos concursos</h2>
      ${tabelaConcursos(lista.slice(-20).reverse(), max, './')}
      <p class="nota">Por ano: ${anos.map((a) => `<a href="./ano/${a}/">${a}</a>`).join(' ')}</p>
    </section>
    <p class="container fonte">Fonte: API de resultados da CAIXA, coletado em ${coletadoEm.split('-').reverse().join('/')}.${lista.some((c) => c.es) ? ` Os concursos mais recentes vieram de um espelho público e não oficial e ainda serão conferidos com a CAIXA: em caso de diferença, vale o que a CAIXA publicar.` : ''}</p>
${chamadaApp('../')}`;
  return casca({ titulo: `${cfg.nome}: resultado de hoje, histórico e estatísticas | LotoLab`, descricao: `Resultado da ${cfg.nome} concurso ${u.n} e todos os ${lista.length} concursos desde ${lista[0].d}, com prêmios e cidades. Dados da CAIXA.`, canonical: `/${cfg.slug}/`, profundidade: 1, corpo });
}

function paginas(saida) {
  const sitemaps = [];
  const carregadas = {};
  for (const [lot, cfg] of Object.entries(LOTERIAS)) {
    const arq = path.join('dados', lot + '.json');
    if (!fs.existsSync(arq)) continue;
    const d = JSON.parse(fs.readFileSync(arq, 'utf8'));
    conferirSequencia(lot, d.concursos);
    carregadas[lot] = d; DISPONIVEIS.add(cfg.slug);
  }
  for (const [lot, cfg] of Object.entries(LOTERIAS)) {
    const arq = path.join('dados', lot + '.json');
    if (!fs.existsSync(arq)) continue;
    const { concursos: lista, coletadoEm } = JSON.parse(fs.readFileSync(arq, 'utf8'));
    if (!lista.length) continue;
    const base = path.join(saida, cfg.slug);
    const urls = [`/${cfg.slug}/`];
    const anos = [...new Set(lista.map((c) => ano(c.d)))].sort((a, b) => b - a);
    const gravar = (rel, html) => { fs.mkdirSync(path.join(base, rel), { recursive: true }); fs.writeFileSync(path.join(base, rel, 'index.html'), html); };
    gravar('', paginaLoteria(lot, cfg, lista, anos, coletadoEm));
    for (const a of anos) { gravar(path.join('ano', String(a)), paginaAno(lot, cfg, lista, a, anos)); urls.push(`/${cfg.slug}/ano/${a}/`); }
    lista.forEach((c, i) => { gravar(String(c.n), paginaConcurso(lot, cfg, lista, i, coletadoEm)); urls.push(`/${cfg.slug}/${c.n}/`); });
    const nome = `sitemap-${cfg.slug}.xml`;
    fs.writeFileSync(path.join(saida, nome), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
    sitemaps.push(nome);
    console.log(cfg.slug, urls.length, 'páginas');
  }
  if (Object.keys(carregadas).length) {
    const urls = gerarCentro(saida, carregadas);
    fs.writeFileSync(path.join(saida, 'sitemap-centro.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
    sitemaps.push('sitemap-centro.xml');
  }
  return sitemaps;
}

// ================================================================ CENTRO DE DADOS
// Mapa, curiosidades e quiz. Tudo calculado dos JSON oficiais; nada escrito à mão.
const GRADE_UF = { RR: [2, 0], AP: [4, 0], AM: [1, 1], PA: [3, 1], MA: [5, 1], CE: [6, 1], RN: [7, 1], AC: [0, 2], RO: [1, 2], MT: [2, 2], TO: [3, 2], PI: [5, 2], PE: [6, 2], PB: [7, 2], MS: [2, 3], GO: [3, 3], DF: [4, 3], BA: [5, 3], SE: [6, 3], AL: [7, 3], PR: [2, 4], SP: [3, 4], MG: [4, 4], ES: [5, 4], SC: [2, 5], RJ: [4, 5], RS: [2, 6] };
const ehInternet = (x) => !x[1] || x[1] === '--' || /CANAL ELETR/i.test(x[0]);

export function agregarGanhadores(lista) {
  const uf = {}; let internet = 0; let concursosComCidade = 0; let primeiroComCidade = null;
  for (const c of lista) {
    if (c.c.some((x) => x[0] && !ehInternet(x))) { concursosComCidade++; if (!primeiroComCidade) primeiroComCidade = c; }
    for (const x of c.c) {
      if (ehInternet(x)) { internet += x[2] || 1; continue; }
      const u = (uf[x[1]] ||= { total: 0, cidades: {} });
      u.total += x[2] || 1;
      const k = semAcento(x[0]) || '(cidade não informada)';
      const cid = (u.cidades[k] ||= { nome: x[0] ? titulo(x[0]) : 'Cidade não informada', total: 0, concursos: [] });
      cid.total += x[2] || 1;
      cid.concursos.push(c.n);
    }
  }
  return { uf, internet, concursosComCidade, primeiroComCidade };
}

function paginaMapa(carregadas, ibge) {
  const dados = {};
  for (const [lot, d] of Object.entries(carregadas)) {
    const ag = agregarGanhadores(d.concursos);
    dados[lot] = {
      nome: LOTERIAS[lot].nome, slug: LOTERIAS[lot].slug, internet: ag.internet, desde: ag.primeiroComCidade ? ag.primeiroComCidade.d : null,
      uf: Object.fromEntries(Object.entries(ag.uf).map(([u, v]) => [u, { t: v.total, c: Object.values(v.cidades).sort((a, b) => b.total - a.total).slice(0, 40).map((x) => [x.nome, x.total, x.concursos.slice(-8).reverse()]) }]))
    };
  }
  const pop = Object.fromEntries(Object.entries(ibge.uf).map(([u, v]) => [u, v.pop]));
  const nomes = Object.fromEntries(Object.entries(ibge.uf).map(([u, v]) => [u, v.nome]));
  const opcoes = Object.entries(dados).map(([k, v], i) => `<button type="button" data-lot="${k}" aria-pressed="${i === 0}">${v.nome}</button>`).join('');
  const tiles = Object.entries(GRADE_UF).map(([u, [x, y]]) => `<button type="button" class="uf" data-uf="${u}" style="grid-column:${x + 1};grid-row:${y + 1}"><span class="uf-sigla">${u}</span><span class="uf-valor" data-v="${u}"></span></button>`).join('');
  const corpo = `
    <section class="container secao">
      <h1>Onde saíram os prêmios</h1>
      <p class="lead">Apostas que acertaram a faixa principal, por estado e cidade. Toque num estado.</p>
      <div class="abas" role="group" aria-label="Loteria">${opcoes}</div>
      <div class="abas" role="group" aria-label="Medida">
        <button type="button" data-medida="total" aria-pressed="true">Total de apostas</button>
        <button type="button" data-medida="pop" aria-pressed="false">Por milhão de habitantes</button>
      </div>
      <div class="mapa-area">
        <div class="mapa" role="group" aria-label="Estados do Brasil">${tiles}</div>
        <div id="mapa-detalhe" class="mapa-detalhe" aria-live="polite"><p class="nota">Escolha um estado para ver as cidades.</p></div>
      </div>
      <p class="nota" id="mapa-nota"></p>
      <p class="nota">Isso mostra onde se aposta mais, não onde há mais sorte. Estados com mais gente e mais apostas aparecem mais; "por milhão de habitantes" ajuda a comparar, mas também não mede chance. Bolões contam como uma aposta.</p>
      <p class="fonte">Fontes: API de resultados da CAIXA (cidades dos ganhadores) e ${esc(ibge.fonte)}, população de ${ibge.ano}.</p>
    </section>
${chamadaApp('../')}
  <script>
  (function () {
    var D = ${JSON.stringify(dados)}, POP = ${JSON.stringify(pop)}, NOME = ${JSON.stringify(nomes)};
    var lot = Object.keys(D)[0], medida = 'total', ufSel = null;
    function valor(u) { var x = D[lot].uf[u]; if (!x) return 0; return medida === 'total' ? x.t : x.t / (POP[u] / 1e6); }
    function fmt(v) { return medida === 'total' ? Math.round(v).toLocaleString('pt-BR') : v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }); }
    function pintar() {
      var max = 0; Object.keys(POP).forEach(function (u) { max = Math.max(max, valor(u)); });
      document.querySelectorAll('.uf').forEach(function (b) {
        var u = b.getAttribute('data-uf'), v = valor(u), r = max ? v / max : 0;
        b.style.setProperty('--forca', (r * 100).toFixed(0) + '%');
        b.classList.toggle('uf-forte', r > 0.55);
        b.querySelector('.uf-valor').textContent = fmt(v);
        b.setAttribute('aria-label', NOME[u] + ': ' + fmt(v) + (medida === 'total' ? ' apostas premiadas' : ' por milhão de habitantes'));
        b.setAttribute('aria-pressed', String(u === ufSel));
      });
      var d = D[lot];
      document.getElementById('mapa-nota').textContent = (d.desde ? 'Nos concursos antigos a CAIXA informa só o estado ("cidade não informada"); o primeiro ganhador da ' + d.nome + ' com cidade registrada é de ' + d.desde + '. ' : '') + 'Apostas pela internet (sem estado): ' + d.internet.toLocaleString('pt-BR') + '.';
      detalhe();
    }
    function detalhe() {
      var caixa = document.getElementById('mapa-detalhe');
      if (!ufSel) return;
      var x = D[lot].uf[ufSel], slug = D[lot].slug;
      if (!x) { caixa.innerHTML = '<h2>' + NOME[ufSel] + '</h2><p>Nenhuma aposta da faixa principal da ' + D[lot].nome + ' registrada com cidade.</p>'; return; }
      caixa.innerHTML = '<h2>' + NOME[ufSel] + '</h2><p>' + x.t.toLocaleString('pt-BR') + ' apostas premiadas na faixa principal da ' + D[lot].nome + '.</p><ol class="lista">' +
        x.c.map(function (c) { return '<li><strong>' + c[0] + '</strong>: ' + c[1] + ' · ' + c[2].map(function (n) { return '<a href="../' + slug + '/' + n + '/">' + n + '</a>'; }).join(' ') + '</li>'; }).join('') + '</ol>';
    }
    document.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.lot) { lot = b.dataset.lot; document.querySelectorAll('[data-lot]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); }); pintar(); }
      else if (b.dataset.medida) { medida = b.dataset.medida; document.querySelectorAll('[data-medida]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); }); pintar(); }
      else if (b.dataset.uf) { ufSel = b.dataset.uf; pintar(); document.getElementById('mapa-detalhe').scrollIntoView({ block: 'nearest' }); }
    });
    pintar();
  })();
  </script>`;
  return casca({ titulo: 'Mapa dos prêmios das loterias por estado e cidade | LotoLab', descricao: 'Mapa interativo: onde saíram os prêmios principais da Mega-Sena e de outras loterias, por estado e cidade, com dados oficiais da CAIXA e população do IBGE.', canonical: '/mapa/', profundidade: 1, corpo });
}

export function calcularCuriosidades(carregadas) {
  const todos = [];
  for (const [lot, d] of Object.entries(carregadas)) for (const c of d.concursos) todos.push({ lot, c });
  const valor = ({ c }) => (c.f[0] ? c.f[0][2] : 0);
  const emRealOk = ({ c }) => emReal(c.d) && c.f[0] && c.f[0][1] > 0;
  const maiores = todos.filter(emRealOk).sort((a, b) => valor(b) - valor(a)).slice(0, 10);
  const divididos = todos.filter(({ c }) => c.f[0] && c.f[0][1] > 0).sort((a, b) => b.c.f[0][1] - a.c.f[0][1]).slice(0, 10);
  const arrecadacao = todos.filter(({ c }) => c.a > 0 && emReal(c.d)).sort((a, b) => b.c.a - a.c.a).slice(0, 5);
  const seqs = [];
  for (const [lot, d] of Object.entries(carregadas)) {
    let ini = null, n = 0;
    d.concursos.forEach((c, i) => {
      if (c.ac) { if (!n) ini = c; n++; }
      if ((!c.ac || i === d.concursos.length - 1) && n) { seqs.push({ lot, n, ini, fim: c.ac ? c : d.concursos[i - 1], saiu: c.ac ? null : c }); n = 0; }
    });
  }
  seqs.sort((a, b) => b.n - a.n);
  const cidades = {};
  for (const { lot, c } of todos) for (const x of c.c) { if (ehInternet(x) || !x[0]) continue; const k = semAcento(x[0]) + '/' + x[1]; (cidades[k] ||= { nome: titulo(x[0]) + '/' + x[1], t: 0 }).t += x[2] || 1; }
  const topCidades = Object.values(cidades).sort((a, b) => b.t - a.t).slice(0, 10);
  const freq = {};
  for (const [lot, d] of Object.entries(carregadas)) {
    const f = {}; for (const c of d.concursos) for (const n of c.dz) f[n] = (f[n] || 0) + 1;
    freq[lot] = Object.entries(f).map(([n, t]) => [Number(n), t]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  }
  return { maiores, divididos, arrecadacao, seqs: seqs.slice(0, 10), topCidades, freq };
}

function paginaCuriosidades(carregadas) {
  const k = calcularCuriosidades(carregadas);
  const link = (lot, c, txt) => `<a href="../${LOTERIAS[lot].slug}/${c.n}/">${txt || LOTERIAS[lot].nome + ' ' + c.n}</a>`;
  const reais = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const tabela = (cab, linhas) => `<div class="rolagem"><table class="folha"><thead><tr>${cab.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${linhas.join('')}</tbody></table></div>`;
  const blocoFreq = Object.entries(k.freq).map(([lot, f]) => `<h3>${LOTERIAS[lot].nome}</h3><p>Mais sorteadas: ${f.slice(0, 5).map(([n, t]) => `<strong>${dois(n)}</strong> (${t}x)`).join(', ')}. Menos sorteadas: ${f.slice(-5).reverse().map(([n, t]) => `<strong>${dois(n)}</strong> (${t}x)`).join(', ')}.</p>`).join('');
  const corpo = `
    <section class="container secao">
      <h1>Curiosidades das loterias</h1>
      <p class="lead">Recordes e números da história, calculados a partir de todos os concursos publicados pela CAIXA.</p>
    </section>
    <section class="container secao" aria-labelledby="c1"><h2 id="c1">Os maiores prêmios por aposta</h2>
      ${tabela(['Concurso', 'Data', 'Ganhadores', 'Cada um levou'], k.maiores.map(({ lot, c }) => `<tr><td>${link(lot, c)}</td><td class="num">${c.d}</td><td class="num">${c.f[0][1]}</td><td class="num">${reais(c.f[0][2])}</td></tr>`))}
      <p class="nota">Valores da época, sem correção pela inflação.</p></section>
    <section class="container secao" aria-labelledby="c2"><h2 id="c2">As maiores sequências de acúmulo</h2>
      ${tabela(['Loteria', 'Concursos seguidos', 'De', 'Até'], k.seqs.map((s) => `<tr><td>${LOTERIAS[s.lot].nome}</td><td class="num">${s.n}</td><td>${link(s.lot, s.ini, s.ini.n)}</td><td>${s.saiu ? 'saiu no ' + link(s.lot, s.saiu, s.saiu.n) : 'ainda acumulado'}</td></tr>`))}</section>
    <section class="container secao" aria-labelledby="c3"><h2 id="c3">Os prêmios mais divididos</h2>
      ${tabela(['Concurso', 'Data', 'Apostas na faixa principal', 'Cada uma levou'], k.divididos.map(({ lot, c }) => `<tr><td>${link(lot, c)}</td><td class="num">${c.d}</td><td class="num">${c.f[0][1].toLocaleString('pt-BR')}</td><td class="num">${moeda(c.f[0][2], c.d)}</td></tr>`))}
      <p class="nota">Quando muita gente aposta nos mesmos números (sequências, datas), o prêmio se divide entre mais pessoas.</p></section>
    <section class="container secao" aria-labelledby="c4"><h2 id="c4">Cidades com mais apostas premiadas</h2>
      <ol class="ranking">${k.topCidades.map((c) => `<li><strong>${esc(c.nome)}</strong> ${c.t}</li>`).join('')}</ol>
      <p class="nota">Cidades grandes aparecem mais porque fazem mais apostas. Veja estado por estado no <a href="../mapa/">mapa dos prêmios</a>.</p></section>
    ${k.arrecadacao.length ? `<section class="container secao" aria-labelledby="c5"><h2 id="c5">Os concursos que mais arrecadaram</h2>
      ${tabela(['Concurso', 'Data', 'Arrecadação'], k.arrecadacao.map(({ lot, c }) => `<tr><td>${link(lot, c)}</td><td class="num">${c.d}</td><td class="num">${reais(c.a)}</td></tr>`))}</section>` : ''}
    <section class="container secao" aria-labelledby="c6"><h2 id="c6">Dezenas que mais e menos saíram</h2>
      ${blocoFreq}
      <p class="nota">Cada sorteio é independente: uma dezena que saiu muito não tem mais chance de sair de novo, e uma que saiu pouco não está "atrasada".</p></section>
    <p class="container fonte">Fonte: API de resultados da CAIXA. Teste seus conhecimentos no <a href="../quiz/">quiz</a>.</p>
${chamadaApp('../')}`;
  return casca({ titulo: 'Curiosidades e recordes das loterias: maiores prêmios, acúmulos e cidades | LotoLab', descricao: 'Os maiores prêmios, as maiores sequências de acúmulo, os prêmios mais divididos e as cidades com mais ganhadores, com dados oficiais da CAIXA.', canonical: '/curiosidades/', profundidade: 1, corpo });
}

// Perguntas geradas dos dados. As alternativas erradas são valores reais de outros itens ou contas simples.
export function gerarQuiz(carregadas) {
  const q = [];
  const k = calcularCuriosidades(carregadas);
  const embaralhar = (arr, semente) => arr.map((v, i) => [v, (i * 7919 + semente * 104729) % 97]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  const add = (pergunta, certa, erradas, explica, link) => {
    const ops = [...new Set([certa, ...erradas])].slice(0, 4);
    if (ops.length < 3) return;
    q.push({ p: pergunta, o: embaralhar(ops, q.length + 1), r: certa, e: explica, l: link });
  };
  for (const [lot, d] of Object.entries(carregadas)) {
    const cfg = LOTERIAS[lot], L = d.concursos, slug = cfg.slug;
    add(`Em que ano foi o primeiro concurso da ${cfg.nome}?`, String(ano(L[0].d)), [String(ano(L[0].d) - 2), String(ano(L[0].d) + 3), String(ano(L[0].d) + 6)], `O concurso 1 foi em ${L[0].d}.`, `/${slug}/1/`);
    const acum = Math.round(L.filter((c) => c.ac).length / L.length * 100);
    add(`Em quantos por cento dos concursos a ${cfg.nome} acumulou?`, acum + '%', [Math.max(5, acum - 30) + '%', Math.min(95, acum + 15) + '%', Math.max(5, acum - 50) + '%'], `${L.filter((c) => c.ac).length} de ${L.length} concursos acumularam.`, `/${slug}/`);
    const ag = agregarGanhadores(L);
    const ufs = Object.entries(ag.uf).sort((a, b) => b[1].total - a[1].total);
    if (ufs.length >= 4) add(`Qual estado tem mais apostas premiadas na faixa principal da ${cfg.nome}?`, ufs[0][0], [ufs[3][0], ufs[6]?.[0] || ufs[2][0], ufs[9]?.[0] || ufs[1][0]], `${ufs[0][0]} tem ${ufs[0][1].total} apostas premiadas, entre os concursos com cidade publicada. Mostra onde se aposta mais, não sorte.`, '/mapa/');
    let seq = 0, max = 0; for (const c of L) { seq = c.ac ? seq + 1 : 0; max = Math.max(max, seq); }
    add(`Qual foi a maior sequência de concursos acumulados da ${cfg.nome}?`, String(max), [max - 5, max + 6, max - 9, max + 3, max + 12].filter((v) => v >= 1 && v !== max).slice(0, 3).map(String), `Foram ${max} concursos seguidos sem ganhador na faixa principal.`, '/curiosidades/');
    const f = k.freq[lot];
    add(`Qual dezena saiu mais vezes na ${cfg.nome}?`, dois(f[0][0]), [dois(f[f.length - 1][0]), dois(f[Math.floor(f.length / 2)][0]), dois(f[f.length - 2][0])], `A ${dois(f[0][0])} saiu ${f[0][1]} vezes. Isso não aumenta a chance dela sair de novo.`, '/curiosidades/');
    add(`Quantos concursos a ${cfg.nome} já teve?`, L.length.toLocaleString('pt-BR'), [Math.round(L.length * 0.6).toLocaleString('pt-BR'), Math.round(L.length * 1.4).toLocaleString('pt-BR'), Math.round(L.length * 0.8).toLocaleString('pt-BR')], `Até o concurso ${L[L.length - 1].n}, de ${L[L.length - 1].d}.`, `/${slug}/`);
  }
  if (k.maiores.length) {
    const m = k.maiores[0];
    add('Qual foi o maior prêmio pago a uma única aposta?', (m.c.f[0][2] / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' milhões', [100, 180, 250].map((x) => x + ' milhões'), `${LOTERIAS[m.lot].nome} ${m.c.n}, em ${m.c.d}. Valor da época, sem correção.`, `/${LOTERIAS[m.lot].slug}/${m.c.n}/`);
  }
  if (carregadas.megasena) add('Qual é a chance de acertar as 6 dezenas com uma aposta simples da Mega-Sena?', '1 em 50.063.860', ['1 em 5.006.386', '1 em 500.000', '1 em 1.000.000'], 'São 50.063.860 combinações possíveis de 6 números entre 60.', '/mega-da-virada/');
  return q;
}

function paginaQuiz(carregadas) {
  const perguntas = gerarQuiz(carregadas);
  const corpo = `
    <section class="container secao">
      <h1>Quiz das loterias</h1>
      <p class="lead">${perguntas.length} perguntas com respostas tiradas dos resultados oficiais. Cada resposta tem o link para conferir.</p>
      <ol id="quiz" class="quiz"></ol>
      <p id="quiz-placar" class="veredito-frase" aria-live="polite"></p>
      <div class="acoes"><button type="button" class="btn btn--secondary" id="quiz-recomecar">Recomeçar</button></div>
    </section>
${chamadaApp('../')}
  <script>
  (function () {
    var Q = ${JSON.stringify(perguntas)}, certas = 0, respondidas = 0;
    var lista = document.getElementById('quiz');
    function montar() {
      certas = 0; respondidas = 0; document.getElementById('quiz-placar').textContent = '';
      lista.innerHTML = Q.map(function (q, i) {
        return '<li class="quiz-item"><p><strong>' + q.p + '</strong></p><div class="abas" role="group">' +
          q.o.map(function (o) { return '<button type="button" data-q="' + i + '" data-o="' + o.replace(/"/g, '&quot;') + '">' + o + '</button>'; }).join('') +
          '</div><p class="quiz-resp" id="r' + i + '"></p></li>';
      }).join('');
    }
    lista.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-q]'); if (!b) return;
      var i = +b.dataset.q, q = Q[i], ok = b.dataset.o === q.r;
      b.parentNode.querySelectorAll('button').forEach(function (x) { x.disabled = true; x.setAttribute('aria-pressed', String(x.dataset.o === q.r)); });
      document.getElementById('r' + i).innerHTML = (ok ? 'Acertou. ' : 'A resposta é ' + q.r + '. ') + q.e + ' <a href="..' + q.l + '">Conferir</a>';
      respondidas++; if (ok) certas++;
      if (respondidas === Q.length) {
        document.getElementById('quiz-placar').textContent = 'Você acertou ' + certas + ' de ' + Q.length + '.';
        if (window.gtag) window.gtag('event', 'quiz_terminou', { acertos: certas, total: Q.length });
      }
    });
    document.getElementById('quiz-recomecar').addEventListener('click', montar);
    montar();
  })();
  </script>`;
  return casca({ titulo: 'Quiz das loterias: quanto você sabe da Mega-Sena? | LotoLab', descricao: 'Perguntas sobre a história da Mega-Sena e de outras loterias, com respostas tiradas dos resultados oficiais da CAIXA.', canonical: '/quiz/', profundidade: 1, corpo });
}

// ================================================================ PORTA DE ENTRADA (portal)
// Fatos curtos com link, calculados dos dados. Um por dia na "curiosidade do dia".
export function fatosDoPortal(carregadas) {
  const k = calcularCuriosidades(carregadas);
  const f = [];
  const nomeL = (lot) => LOTERIAS[lot].nome;
  const url = (lot, c) => `/${LOTERIAS[lot].slug}/${c.n}/`;
  if (k.maiores[0]) { const m = k.maiores[0]; f.push([`O maior prêmio já pago a uma única aposta foi de ${(m.c.f[0][2] / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} milhões, na ${nomeL(m.lot)} ${m.c.n} (${m.c.d}).`, url(m.lot, m.c)]); }
  if (k.seqs[0]) { const s = k.seqs[0]; f.push([`A ${nomeL(s.lot)} já ficou ${s.n} concursos seguidos sem ganhador na faixa principal, a partir do concurso ${s.ini.n}.`, url(s.lot, s.ini)]); }
  if (k.divididos[0]) { const d = k.divididos[0]; f.push([`O prêmio principal mais dividido foi na ${nomeL(d.lot)} ${d.c.n}: ${d.c.f[0][1].toLocaleString('pt-BR')} apostas acertaram.`, url(d.lot, d.c)]); }
  if (k.topCidades[0]) f.push([`${k.topCidades[0].nome} é a cidade com mais apostas premiadas na faixa principal: ${k.topCidades[0].t}. É onde mais se aposta, não sorte.`, '/mapa/']);
  for (const [lot, fr] of Object.entries(k.freq)) {
    f.push([`Na ${nomeL(lot)}, a dezena que mais saiu é a ${dois(fr[0][0])} (${fr[0][1]} vezes) e a que menos saiu é a ${dois(fr[fr.length - 1][0])}. O passado não muda a chance do próximo sorteio.`, '/curiosidades/']);
    const L = carregadas[lot].concursos;
    f.push([`${Math.round(L.filter((c) => c.ac).length / L.length * 100)}% dos concursos da ${nomeL(lot)} acumularam.`, `/${LOTERIAS[lot].slug}/`]);
    f.push([`A ${nomeL(lot)} começou em ${L[0].d} e já teve ${L.length.toLocaleString('pt-BR')} concursos.`, `/${LOTERIAS[lot].slug}/1/`]);
  }
  if (carregadas.megasena) f.push(['Uma aposta simples da Mega-Sena tem 1 chance em 50.063.860 de acertar as 6 dezenas.', '/mega-da-virada/']);
  if (k.arrecadacao[0]) { const a = k.arrecadacao[0]; f.push([`O concurso que mais arrecadou foi a ${nomeL(a.lot)} ${a.c.n}: ${Number(a.c.a).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}.`, url(a.lot, a.c)]); }
  return f;
}

function paginaInicio(carregadas) {
  const k = calcularCuriosidades(carregadas);
  const fatos = fatosDoPortal(carregadas);
  const quiz = gerarQuiz(carregadas);
  const ag = carregadas.megasena ? agregarGanhadores(carregadas.megasena.concursos) : null;
  const topUf = ag ? Object.entries(ag.uf).sort((a, b) => b[1].total - a[1].total).slice(0, 5) : [];
  const maxUf = topUf.length ? topUf[0][1].total : 1;
  const m = k.maiores[0], s = k.seqs[0];
  const total = Object.values(carregadas).reduce((t, d) => t + d.concursos.length, 0);
  const paginas = Object.values(LOTERIAS).filter((l) => DISPONIVEIS.has(l.slug)).map((l) => l.slug);
  const corpo = `
    <div class="container portal">
      <a class="virada-faixa" href="../mega-da-virada/">
        <strong>Mega da Virada</strong>
        <span id="virada-conta">apostas até 31/12, 22h</span>
        <span class="virada-ir">Saiba tudo</span>
      </a>

      <section aria-labelledby="t-hoje">
        <div class="portal-cabeca">
          <h1 id="t-hoje">Resultados das loterias</h1>
          <p>Último sorteio de cada uma, direto da CAIXA.</p>
        </div>
        <div id="resultados" class="resultados" aria-live="polite"><p class="res-falha">Buscando os resultados na CAIXA…</p></div>
      </section>

      <div class="portal-meio">
        <section id="conferir" class="painel" aria-labelledby="t-conferir">
          <h2 id="t-conferir">Confira seu jogo</h2>
          <div class="abas" role="group" aria-label="Loteria">
            <button type="button" data-loteria="megasena" aria-pressed="true">Mega-Sena</button>
            <button type="button" data-loteria="lotofacil" aria-pressed="false">Lotofácil</button>
            <button type="button" data-loteria="quina" aria-pressed="false">Quina</button>
            <button type="button" data-loteria="lotomania" aria-pressed="false">Lotomania</button>
            <button type="button" data-loteria="diadesorte" aria-pressed="false">Dia de Sorte</button>
          </div>
          <p id="contador" class="contador"></p>
          <div id="volante" class="volante"></div>
          <div class="acoes"><button type="button" id="btn-conferir" class="btn btn--primary" disabled>Conferir</button><button type="button" id="btn-limpar" class="btn btn--secondary">Limpar</button></div>
          <div id="veredito" class="veredito" aria-live="polite"></div>
        </section>

        <div class="portal-lado">
          <section class="painel" aria-labelledby="t-dia">
            <h2 id="t-dia">Curiosidade do dia</h2>
            <p id="fato" class="fato"></p>
            <p><a id="fato-link" href="../curiosidades/">Ver mais curiosidades</a></p>
          </section>
          <section class="painel" aria-labelledby="t-quiz">
            <h2 id="t-quiz">Você sabe?</h2>
            <p id="q-pergunta"></p>
            <div id="q-opcoes" class="abas" role="group" aria-label="Respostas"></div>
            <p id="q-resp" class="nota" aria-live="polite"></p>
            <p><a href="../quiz/">Fazer o quiz completo</a></p>
          </section>
          ${topUf.length ? `<section class="painel" aria-labelledby="t-mapa">
            <h2 id="t-mapa">Onde a Mega mais premiou</h2>
            <ol class="barras">${topUf.map(([u, v]) => `<li><span>${u}</span><span class="barra" style="--p:${Math.round(v.total / maxUf * 100)}%"></span><span class="num">${v.total}</span></li>`).join('')}</ol>
            <p class="nota">Apostas premiadas na faixa principal. Onde mais se aposta, não sorte.</p>
            <p><a href="../mapa/">Abrir o mapa interativo</a></p>
          </section>` : ''}
        </div>
      </div>

      <section aria-labelledby="t-explore">
        <h2 id="t-explore">Explore</h2>
        <div class="explore">
          <a href="../mapa/"><strong>Mapa dos prêmios</strong><span>Estado por estado, cidade por cidade${ag ? `: ${Object.keys(ag.uf).length} estados com prêmio na Mega` : ''}.</span></a>
          <a href="../curiosidades/"><strong>Curiosidades</strong><span>Recordes, acúmulos e prêmios divididos.</span></a>
          <a href="../quiz/"><strong>Quiz</strong><span>${quiz.length} perguntas com respostas oficiais.</span></a>
          <a href="../mundo/"><strong>Loterias do mundo</strong><span>Como funcionam as grandes loterias de outros países e a chance de cada uma.</span></a>
          ${paginas.map((sl) => { const l = Object.values(LOTERIAS).find((x) => x.slug === sl); const n = Object.entries(LOTERIAS).find(([, x]) => x.slug === sl)[0]; return `<a href="../${sl}/" class="res--${n}"><strong>Mundo da ${l.nome}</strong><span>${carregadas[n].concursos.length.toLocaleString('pt-BR')} concursos, gráficos e estatísticas.</span></a>`; }).join('')}
        </div>
      </section>

      <section aria-labelledby="t-recordes">
        <h2 id="t-recordes">Recordes</h2>
        <div class="recordes">
          ${m ? `<a href="../${LOTERIAS[m.lot].slug}/${m.c.n}/"><span class="figura">${(m.c.f[0][2] / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi</span><span class="rotulo">maior prêmio para uma aposta (${LOTERIAS[m.lot].nome} ${m.c.n})</span></a>` : ''}
          ${s ? `<a href="../curiosidades/"><span class="figura">${s.n}</span><span class="rotulo">concursos seguidos acumulados (${LOTERIAS[s.lot].nome})</span></a>` : ''}
          <a href="../curiosidades/"><span class="figura">${total.toLocaleString('pt-BR')}</span><span class="rotulo">concursos no nosso histórico</span></a>
          <a href="../mega-da-virada/"><span class="figura">50 mi</span><span class="rotulo">combinações na Mega: 1 chance em 50.063.860</span></a>
        </div>
      </section>

      <section class="app-faixa" aria-labelledby="t-app">
        <div>
          <h2 id="t-app">Seus jogos, conferidos sozinhos</h2>
          <p>Guarde seus jogos no LotoLab. Ele confere cada sorteio, avisa no celular e mostra quanto você gastou no mês. Grátis.</p>
          <div class="acoes"><a class="btn btn--primary" href="../">Abrir o app</a><a class="btn btn--secondary" href="https://play.google.com/store/apps/details?id=br.dev.pd.meuvolante">Baixar no Android</a></div>
        </div>
        <img src="../site/telas/carteira.jpg" alt="Tela da carteira do LotoLab com jogos guardados e gasto do mês" width="360" height="760" loading="lazy">
      </section>

      <p class="nota">O LotoLab não vende apostas, não prevê sorteios e não promete prêmio. Aposte só nas lotéricas e nos canais oficiais da CAIXA.</p>
    </div>`;
  const scripts = `  <script>
  window.LOTOLAB_PAGINAS = ${JSON.stringify(paginas)};
  (function () {
    var F = ${JSON.stringify(fatos)}, Q = ${JSON.stringify(quiz)};
    var dia = Math.floor(Date.now() / 864e5);
    var f = F[dia % F.length];
    document.getElementById('fato').textContent = f[0];
    document.getElementById('fato-link').setAttribute('href', '..' + f[1]);
    var q = Q[dia % Q.length];
    document.getElementById('q-pergunta').textContent = q.p;
    var ops = document.getElementById('q-opcoes');
    ops.innerHTML = q.o.map(function (o) { return '<button type="button" aria-pressed="false">' + o + '</button>'; }).join('');
    ops.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      ops.querySelectorAll('button').forEach(function (x) { x.disabled = true; x.setAttribute('aria-pressed', String(x.textContent === q.r)); });
      document.getElementById('q-resp').innerHTML = (b.textContent === q.r ? 'Acertou. ' : 'A resposta é ' + q.r + '. ') + q.e;
    });
    var fim = new Date('2026-12-31T22:00:00-03:00'), sorteio = new Date('2027-01-01T11:00:00-03:00');
    function conta() {
      var agora = new Date(), alvo = agora < fim ? fim : sorteio, el = document.getElementById('virada-conta');
      if (agora >= sorteio) { el.textContent = 'resultado do concurso 3100'; return; }
      var s = Math.floor((alvo - agora) / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600);
      el.textContent = (d ? d + 'd ' : '') + h + 'h ' + (agora < fim ? 'para o fim das apostas' : 'para o sorteio');
    }
    conta(); setInterval(conta, 60000);
  })();
  </script>
  <script src="../site/landing.js?v=4" defer></script>`;
  return casca({ titulo: 'Resultados das loterias de hoje, curiosidades e mapa dos prêmios | LotoLab', descricao: 'Resultado de hoje da Mega-Sena, Lotofácil, Quina, Lotomania e Dia de Sorte, confira seu jogo, curiosidades, recordes e o mapa dos prêmios. Dados oficiais da CAIXA.', canonical: '/app-de-loterias/', profundidade: 1, corpo, classe: 'portal-pagina', scripts });
}

// ================================================================ LOTERIAS DO MUNDO
// Decisão do dono (16/12/2026), após parecer da banca jurídica: NÃO mostrar resultados nem listas de
// sorteios de loterias estrangeiras. A Lei das Contravenções Penais (DL 3.688/1941, arts. 54 e 57) e o
// DL 6.259/1944 (art. 55) punem quem exibe ou divulga essas listas; conferido no Planalto em 16/12/2026.
// Aqui fica só informação: como funciona, dias de sorteio e a chance, com a fonte oficial de cada dado.
// Para voltar a mostrar resultados, só com parecer de advogado.
const MEGA_SENA_CHANCE = 50063860; // C(60,6)
export const FICHAS_MUNDO = [
  { id: 'powerball', nome: 'Powerball', pais: 'Estados Unidos', lat: 39.8, lon: -98.6,
    como: '5 números de 1 a 69 e mais 1 bola, a Powerball, de 1 a 26.', dias: 'Segunda, quarta e sábado.',
    chance: 292201338, oficial: 'https://www.powerball.com/',
    fontes: ['https://www.powerball.com/powerball-prize-chart', 'https://floridalottery.com/games/draw-games/powerball'] },
  { id: 'megamillions', nome: 'Mega Millions', pais: 'Estados Unidos', lat: 39.8, lon: -98.6,
    como: '5 números de 1 a 70 e mais 1 bola, a Mega Ball, de 1 a 24.', dias: 'Terça e sexta.',
    chance: 290472336, oficial: 'https://www.megamillions.com/',
    fontes: ['https://floridalottery.com/games/draw-games/mega-millions'] },
  { id: 'euromillions', nome: 'EuroMillions', pais: 'Europa', lat: 48.8, lon: 2.3,
    como: '5 números de 1 a 50 e mais 2 estrelas de 1 a 12.', dias: 'Terça e sexta.',
    chance: 139838160, oficial: 'https://www.fdj.fr/',
    fontes: ['https://www.fdj.fr/jeux-de-tirage/euromillions-my-million/statistiques'] },
  { id: 'eurojackpot', nome: 'Eurojackpot', pais: 'Europa', lat: 60.2, lon: 24.9,
    como: '5 números de 1 a 50 e mais 2 de 1 a 12. O sorteio é em Helsinque, na Finlândia.', dias: 'Terça e sexta.',
    chance: 139838160, oficial: 'https://www.lotto.de/eurojackpot',
    fontes: ['https://www.lotto.de/eurojackpot/spielregeln'] },
  { id: 'melate', nome: 'Melate', pais: 'México', lat: 23.6, lon: -102.5,
    como: '6 números de 1 a 56.', dias: 'Quarta, sexta e domingo.',
    chance: 32468436, oficial: 'https://www.loterianacional.gob.mx/',
    fontes: ['https://www.loterianacional.gob.mx/Melate/Melate'] }
];

export function comparaMegaSena(chance) {
  const r = chance / MEGA_SENA_CHANCE;
  const fmt = (x) => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  if (r >= 1.05) return `cerca de ${fmt(r)} vezes mais difícil que a Mega-Sena`;
  if (r <= 0.95) return `cerca de ${fmt(1 / r)} vezes mais fácil que a Mega-Sena`;
  return 'parecida com a da Mega-Sena';
}

function paginaMundo(carregadas) {
  const ficha = (f) => `
      <article class="painel" id="${f.id}">
        <h2>${f.nome} <span class="pais">${esc(f.pais)}</span></h2>
        <p><strong>Como funciona:</strong> ${esc(f.como)}</p>
        <p><strong>Sorteios:</strong> ${esc(f.dias)}</p>
        <p><strong>Chance do prêmio máximo com uma aposta simples:</strong> 1 em ${f.chance.toLocaleString('pt-BR')}, ${comparaMegaSena(f.chance)} (1 em ${MEGA_SENA_CHANCE.toLocaleString('pt-BR')}).</p>
        <p class="fonte">Fontes: ${f.fontes.map((u) => `<a href="${u}" rel="nofollow noopener">${esc(new URL(u).hostname)}</a>`).join(', ')}. Site oficial: <a href="${f.oficial}" rel="nofollow noopener">${esc(new URL(f.oficial).hostname)}</a>.</p>
      </article>`;
  const brasil = Object.keys(carregadas).map((l) => LOTERIAS[l].nome);
  const paises = [];
  for (const f of FICHAS_MUNDO) { const p = paises.find((x) => x.nome === f.pais); if (p) p.itens.push(f.nome); else paises.push({ nome: f.pais, lat: f.lat, lon: f.lon, itens: [f.nome], url: '#' + f.id }); }
  const pontos = [{ nome: 'Brasil', lat: -14.2, lon: -51.9, itens: brasil, url: '../app-de-loterias/' }].concat(paises);
  const corpo = `
    <section class="container secao">
      <h1>Loterias do mundo</h1>
      <p class="lead">Como funcionam as grandes loterias de outros países e qual a chance de cada uma, comparada com a Mega-Sena.</p>
      <div class="mundo-topo">
        <div class="globo-caixa"><svg id="globo" viewBox="0 0 400 400" role="img" aria-label="Globo com os países citados nesta página. A mesma lista está ao lado, em texto."></svg></div>
        <div class="painel">
          <h2>Nesta página</h2>
          <ul class="lista">${pontos.map((p) => `<li><a href="${p.url}"><strong>${esc(p.nome)}</strong></a>: ${p.itens.map(esc).join(', ')}</li>`).join('')}</ul>
          <p class="nota"><strong>Só informação.</strong> O LotoLab não mostra resultados de loterias estrangeiras, não vende bilhetes e não indica quem venda. A lei brasileira proíbe introduzir ou fazer circular no Brasil bilhetes de loterias estrangeiras (Decreto-Lei 6.259/1944, arts. 46 e 47).</p>
        </div>
      </div>
    </section>
    <section class="container secao" aria-label="Fichas das loterias">
      <div class="graficos">${FICHAS_MUNDO.map(ficha).join('')}
      </div>
      <p class="nota">A chance é calculada pelas regras de cada jogo, publicadas pelos operadores. Regras mudam: confira sempre no site oficial. Cada sorteio é independente e nenhum método prevê resultado.</p>
    </section>
${chamadaApp('../')}`;
  const scripts = `  <script src="https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js"></script>
  <script>
  (function () {
    var P = ${JSON.stringify(pontos.map(({ nome, lat, lon }) => ({ nome, lat, lon })))};
    var svg = document.getElementById('globo');
    if (!window.d3 || !window.topojson) { svg.parentNode.innerHTML = '<p class="nota">O globo não carregou. A lista ao lado tem tudo.</p>'; return; }
    var s = d3.select(svg), proj = d3.geoOrthographic().scale(190).translate([200, 200]).clipAngle(90).rotate([60, -10]), caminho = d3.geoPath(proj);
    s.append('path').datum({ type: 'Sphere' }).attr('class', 'globo-mar').attr('d', caminho);
    s.append('path').datum(d3.geoGraticule10()).attr('class', 'globo-grade').attr('d', caminho);
    var terra = s.append('path').attr('class', 'globo-terra');
    var pts = s.selectAll('circle').data(P).enter().append('circle').attr('r', 7).attr('class', 'globo-ponto');
    pts.append('title').text(function (d) { return d.nome; });
    function desenhar() {
      s.selectAll('.globo-mar,.globo-grade').attr('d', caminho); terra.attr('d', caminho);
      pts.each(function (d) { var c = proj([d.lon, d.lat]), r = proj.rotate(), vis = d3.geoDistance([d.lon, d.lat], [-r[0], -r[1]]) < Math.PI / 2; d3.select(this).attr('cx', c[0]).attr('cy', c[1]).attr('display', vis ? null : 'none'); });
    }
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json').then(function (r) { return r.json(); }).then(function (t) { terra.datum(topojson.feature(t, t.objects.land)); desenhar(); }).catch(desenhar);
    // Parado por padrão (nada se mexe sozinho). Arrastar só com mouse: no celular o dedo rola a página.
    if (matchMedia('(pointer: fine)').matches) s.call(d3.drag().on('drag', function (e) { var r = proj.rotate(); proj.rotate([r[0] + e.dx * 0.4, Math.max(-60, Math.min(60, r[1] - e.dy * 0.4))]); desenhar(); }));
    desenhar();
  })();
  </script>`;
  return casca({ titulo: 'Loterias do mundo: como funcionam e a chance de cada uma | LotoLab', descricao: 'Powerball, Mega Millions, EuroMillions, Eurojackpot e Melate: como funcionam, dias de sorteio e a chance comparada com a Mega-Sena. Só informação, com fontes oficiais.', canonical: '/mundo/', profundidade: 1, corpo, scripts });
}

// ================================================================ PORTAL NOVO (prévia em /novo/, 22/12/2026)
// Segue o brandbook (marketing/brand/BRANDBOOK.md): fundo #0B1220, esmeralda, Inter 900, bolas coloridas.
// Tudo que aparece com número sai dos dados oficiais. Nada de "ganhar", "garantia" ou chance maior.
// Fica fora do sitemap e com noindex até o dono aprovar e ela trocar a /app-de-loterias/.
const VIRADA = { concurso: 3100, fimApostas: '2026-12-31T22:00:00-03:00', sorteio: '2027-01-01T11:00:00-03:00' };
const ID_LOT = { 'mega-sena': 'megasena', lotofacil: 'lotofacil', quina: 'quina', lotomania: 'lotomania', 'dia-de-sorte': 'diadesorte' };

export function valorPorExtenso(v) {
  if (v >= 1e9) { const b = v / 1e9; return `R$ ${b.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${b < 2 ? 'bilhão' : 'bilhões'}`; }
  if (v >= 1e6) { const m = v / 1e6; return `R$ ${m.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${m < 2 ? 'milhão' : 'milhões'}`; }
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

// Mesmo formato de site/landing.js (normalizarCaixa), para o script continuar de onde a página parou.
function inicialDoConcurso(c) {
  return { numero: c.n, data: c.d, dezenas: c.dz, acumulou: c.ac, proximo: c.n + 1, dataProximo: '', estimativa: c.e,
    faixas: c.f.map(([nome, ganhadores, valor]) => ({ nome, ganhadores, valor })), espelho: Boolean(c.es) };
}

// Mesmo HTML do cartao() de site/landing.js.
function cartaoResultado(lot, c) {
  const cfg = LOTERIAS[lot];
  const nomeCurto = { megasena: 'Mega-Sena', lotofacil: 'Lotofácil', quina: 'Quina', lotomania: 'Lotomania', diadesorte: 'Dia de Sorte' }[lot];
  return `<article class="res res--${lot}">
      <h3><a href="../${cfg.slug}/${c.n}/">${nomeCurto}</a></h3>
      <p class="res-meta">Concurso ${c.n}, ${esc(c.d)}</p>
      <div class="bolas">${c.dz.map((n) => `<span>${dois(n)}</span>`).join('')}</div>
      <p class="res-prox">${c.ac ? '<b>Acumulou.</b> ' : ''}${c.e > 0 ? `Próximo: estimativa de <b>${Number(c.e).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}</b>.` : ''}</p>
      <div class="res-acoes"><button type="button" class="btn btn--secondary btn--peq" data-conferir="${lot}">Conferir meu jogo</button><button type="button" class="btn btn--secondary btn--peq" data-compartilhar="${lot}" aria-label="Compartilhar o resultado da ${nomeCurto}">Compartilhar</button></div>
    </article>`;
}

const ICONE = {
  check: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  mapa: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 21s-6.5-6.1-6.5-11.2a6.5 6.5 0 0113 0C18.5 14.9 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="9.8" r="2.4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  luz: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0012 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  quiz: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9.6 9.3a2.5 2.5 0 114 2c-.9.6-1.6 1.1-1.6 2.2M12 17h.01" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  mundo: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 12h18M12 3c2.6 2.5 3.9 5.5 3.9 9s-1.3 6.5-3.9 9c-2.6-2.5-3.9-5.5-3.9-9S9.4 5.5 12 3z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4.5 3.2v17.6c0 .5.6.8 1 .5l15-8.8c.4-.3.4-.8 0-1.1l-15-8.7c-.4-.3-1 0-1 .5z" fill="currentColor"/></svg>'
};

export function paginaPortalNovo(carregadas) {
  const k = calcularCuriosidades(carregadas);
  const fatos = fatosDoPortal(carregadas);
  const quiz = gerarQuiz(carregadas);
  const ag = carregadas.megasena ? agregarGanhadores(carregadas.megasena.concursos) : null;
  const topUf = ag ? Object.entries(ag.uf).sort((a, b) => b[1].total - a[1].total).slice(0, 5) : [];
  const maxUf = topUf.length ? topUf[0][1].total : 1;
  const m = k.maiores[0], s = k.seqs[0];
  const total = Object.values(carregadas).reduce((t, d) => t + d.concursos.length, 0);
  const paginas = Object.values(LOTERIAS).filter((l) => DISPONIVEIS.has(l.slug)).map((l) => l.slug);
  const ultimo = (lot) => carregadas[lot] && carregadas[lot].concursos[carregadas[lot].concursos.length - 1];
  const mega = ultimo('megasena');
  const inicial = {};
  for (const lot of Object.keys(LOTERIAS)) { const c = ultimo(lot); if (c) inicial[lot] = inicialDoConcurso(c); }
  const cartoes = Object.keys(LOTERIAS).filter((lot) => ultimo(lot)).map((lot) => cartaoResultado(lot, ultimo(lot))).join('\n      ');
  // A faixa da Virada some sozinha quando o concurso seguinte (3101) entrar nos dados.
  const mostrarVirada = mega && mega.n < VIRADA.concurso + 1;
  const estimativaVirada = mega && mega.n === VIRADA.concurso - 1 && mega.e > 0 ? mega.e : 0;
  // Fundo do topo: volante da Mega com as dezenas do último sorteio acesas.
  const acesas = new Set(mega ? mega.dz : []);
  let ordem = 0;
  const grade = Array.from({ length: 60 }, (_, i) => i + 1).map((n) => acesas.has(n) ? `<span class="on" style="--i:${ordem++}">${dois(n)}</span>` : `<span>${dois(n)}</span>`).join('');
  const PLAY = 'https://play.google.com/store/apps/details?id=br.dev.pd.meuvolante';
  const reais = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

  const perguntas = [
    ['O LotoLab é grátis?', 'Sim. Ver resultados, conferir jogos, guardar jogos, controlar o gasto e montar bolão é grátis. O cadastro é opcional e serve só para levar seus jogos para outro aparelho.'],
    ['De onde vêm os resultados?', 'Da API oficial de resultados da CAIXA. Quando a CAIXA não responde, usamos um espelho público dos mesmos resultados e avisamos na página do concurso. Em caso de diferença, vale o que a CAIXA publicar.'],
    ['O LotoLab aumenta a minha chance?', 'Não. Cada sorteio é independente e nenhum método muda a chance. Uma aposta simples de 6 números na Mega-Sena tem 1 chance em 50.063.860. O que o LotoLab faz é organizar: conferir, mostrar o custo e a chance real de cada jogo e controlar quanto você gasta.'],
    ['Onde eu faço a aposta?', 'Nas lotéricas ou nos canais oficiais da CAIXA (site e app Loterias CAIXA). O LotoLab não vende nem registra apostas.'],
    ['Tem para iPhone?', 'Tem a versão web, que funciona em qualquer celular. No iPhone, abra loterias.pd.dev.br no Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início". No Android, baixe na Google Play.'],
    ['Preciso me cadastrar para conferir?', 'Não. A conferência desta página funciona sem cadastro. No app, o cadastro só é pedido se você quiser sincronizar seus jogos entre aparelhos.']
  ];

  const corpo = `
    <section class="topo" aria-labelledby="t-topo">
      <div class="topo-grade" aria-hidden="true">${grade}</div>
      <div class="pn-container topo-in">
        <div class="topo-texto">
          <p class="selo"><span class="ponto"></span>Resultados direto da CAIXA, todo dia</p>
          <h1 id="t-topo">Seus jogos organizados. <span class="brilho">Seu gasto sob controle.</span></h1>
          <p class="topo-sub">Veja o resultado de hoje, confira seu jogo em segundos e saiba quanto você gasta por mês. Grátis, sem cadastro.</p>
          <div class="topo-acoes" id="topo-acoes">
            <a class="pbtn pbtn--pri" href="#conferir">Conferir meu jogo</a>
            <a class="pbtn pbtn--sec" href="${PLAY}" data-evento="landing_play_topo">${ICONE.play}Baixar o app</a>
          </div>
          <ul class="confianca">
            <li>${ICONE.check}Grátis</li>
            <li>${ICONE.check}Sem cadastro para conferir</li>
            <li>${ICONE.check}Não vende aposta</li>
          </ul>
        </div>
        <div class="topo-visual">
          <div class="celular"><img src="../site/telas/carteira.jpg" width="390" height="844" alt="Tela da carteira do LotoLab: gasto registrado no mês, limite mensal e jogos aguardando o sorteio" fetchpriority="high"></div>
          ${mega ? `<div class="flutua flutua--res"><span class="flutua-rot">Mega-Sena ${mega.n} · ${esc(mega.d)}</span><span class="mini-bolas">${mega.dz.map((n) => `<i>${dois(n)}</i>`).join('')}</span></div>` : ''}
          <div class="flutua flutua--gasto"><span class="flutua-rot">Saiu o resultado</span><b>O app confere sozinho</b></div>
        </div>
      </div>
    </section>

    ${mostrarVirada ? `<section class="pn-container" aria-labelledby="t-virada">
      <a class="virada" href="../mega-da-virada/">
        <div class="virada-txt">
          <p class="virada-eti">Mega da Virada 2026 · concurso ${VIRADA.concurso}</p>
          <h2 id="t-virada">Sorteio em 1º de janeiro, às 11h</h2>
          <p class="virada-sub">${estimativaVirada ? `Prêmio estimado pela CAIXA: <b>${valorPorExtenso(estimativaVirada)}</b>. ` : ''}Apostas até 31/12, às 22h.</p>
        </div>
        <div class="virada-conta" id="virada-conta" aria-live="off">
          <div><b data-c="d">–</b><span>dias</span></div>
          <div><b data-c="h">–</b><span>horas</span></div>
          <div><b data-c="m">–</b><span>min</span></div>
          <p class="virada-legenda" id="virada-legenda">para o fim das apostas</p>
        </div>
        <span class="virada-ir">Preço e chance por dezenas →</span>
      </a>
    </section>` : ''}

    <section class="pn-container bloco" id="resultados-sec" aria-labelledby="t-res">
      <div class="bloco-cab">
        <div>
          <p class="eti">Resultados de hoje</p>
          <h2 id="t-res">O último sorteio de cada loteria</h2>
        </div>
        <p class="bloco-nota">Direto da CAIXA. Toque no nome para ver prêmios, ganhadores e cidades.</p>
      </div>
      <div id="resultados" class="resultados" aria-live="polite">
      ${cartoes || '<p class="res-falha">Buscando os resultados na CAIXA…</p>'}
      </div>
    </section>

    <section class="pn-container bloco" id="conferir" aria-labelledby="t-conferir">
      <div class="conferir-grid">
        <div class="conferir-texto">
          <p class="eti">Conferidor</p>
          <h2 id="t-conferir">Confira seu jogo em 10 segundos</h2>
          <ol class="passos">
            <li><b>1</b><span>Escolha a loteria.</span></li>
            <li><b>2</b><span>Toque nos números que você jogou.</span></li>
            <li><b>3</b><span>Veja quantos acertou no último sorteio e o prêmio da faixa.</span></li>
          </ol>
          <p class="miudo">Não precisa de cadastro. Quer que o app confira sozinho a cada sorteio? Guarde o jogo no LotoLab.</p>
        </div>
        <div class="painel-vidro">
          <div class="abas" role="group" aria-label="Loteria">
            <button type="button" data-loteria="megasena" aria-pressed="true">Mega-Sena</button>
            <button type="button" data-loteria="lotofacil" aria-pressed="false">Lotofácil</button>
            <button type="button" data-loteria="quina" aria-pressed="false">Quina</button>
            <button type="button" data-loteria="lotomania" aria-pressed="false">Lotomania</button>
            <button type="button" data-loteria="diadesorte" aria-pressed="false">Dia de Sorte</button>
          </div>
          <p id="contador" class="contador"></p>
          <div id="volante" class="volante"></div>
          <div class="acoes"><button type="button" id="btn-conferir" class="btn btn--primary" disabled>Conferir</button><button type="button" id="btn-limpar" class="btn btn--secondary">Limpar</button></div>
          <div id="veredito" class="veredito" aria-live="polite"></div>
        </div>
      </div>
    </section>

    <section class="bloco recursos" aria-labelledby="t-app">
      <div class="pn-container">
        <div class="bloco-cab bloco-cab--centro">
          <div>
            <p class="eti">O app</p>
            <h2 id="t-app">Tudo do seu jogo num lugar só</h2>
          </div>
          <p class="bloco-nota">Para quem já joga e quer parar de conferir na mão, saber quanto gastou e organizar o bolão sem planilha.</p>
        </div>
        <div class="recurso">
          <div class="celular celular--p"><img src="../site/telas/carteira.jpg" width="390" height="844" loading="lazy" alt="Carteira do LotoLab com o gasto do mês, o limite e os jogos guardados"></div>
          <div class="recurso-txt">
            <h3>Saiba quanto você gasta</h3>
            <p>Cada jogo guardado entra na conta do mês. Defina um limite e acompanhe o que gastou e o que voltou em prêmio.</p>
            <ul class="lista-ok"><li>${ICONE.check}Gasto do mês e limite mensal</li><li>${ICONE.check}Confere sozinho a cada sorteio</li><li>${ICONE.check}Avisa no celular quando sai o resultado</li></ul>
          </div>
        </div>
        <div class="recurso recurso--inv">
          <div class="celular celular--p celular--corte"><img src="../site/telas/fechar.jpg" width="390" height="844" loading="lazy" alt="Tela de fechamento do LotoLab com 12 dezenas marcadas no volante da Mega-Sena"></div>
          <div class="recurso-txt">
            <h3>Fechamento com o custo na tela</h3>
            <p>Marque mais dezenas do que cabem num jogo e veja quantos jogos saem, quanto custa cada opção e a chance real. Sem promessa.</p>
            <ul class="lista-ok"><li>${ICONE.check}Volante igual ao da lotérica</li><li>${ICONE.check}Preço de cada opção antes de jogar</li><li>${ICONE.check}Chance real escrita por extenso</li></ul>
          </div>
        </div>
        <div class="recurso">
          <div class="celular celular--p"><img src="../site/telas/bolao.jpg" width="390" height="844" loading="lazy" alt="Tela de bolão do LotoLab com nome do bolão, loteria, cotas e chave Pix do organizador"></div>
          <div class="recurso-txt">
            <h3>Bolão sem planilha</h3>
            <p>Monte o bolão da família ou do trabalho, divida as cotas e mande o convite com o Pix do organizador.</p>
            <ul class="lista-ok"><li>${ICONE.check}Cotas e valor de cada um</li><li>${ICONE.check}Envio pelo WhatsApp e em PDF</li><li>${ICONE.check}Bolão CAIXA ou entre amigos</li></ul>
          </div>
        </div>
        <div class="centro"><a class="pbtn pbtn--pri" href="${PLAY}" data-evento="landing_play_recursos">${ICONE.play}Baixar grátis na Google Play</a><a class="pbtn pbtn--sec" href="../">Usar no navegador</a></div>
        <p class="miudo centro-txt">Telas reais do app, com jogos de exemplo.</p>
      </div>
    </section>

    <section class="pn-container bloco" aria-labelledby="t-explore">
      <div class="bloco-cab">
        <div>
          <p class="eti">Para explorar</p>
          <h2 id="t-explore">A história das loterias em dados</h2>
        </div>
        <p class="bloco-nota">${total.toLocaleString('pt-BR')} concursos oficiais no nosso histórico, com a fonte de cada número.</p>
      </div>
      <div class="explore">
        <article class="ex ex--fato">
          <span class="ex-ico">${ICONE.luz}</span>
          <h3>Curiosidade do dia</h3>
          <p id="fato" class="fato"></p>
          <a id="fato-link" class="ex-link" href="../curiosidades/">Ver mais curiosidades →</a>
        </article>
        <article class="ex ex--quiz">
          <span class="ex-ico">${ICONE.quiz}</span>
          <h3>Você sabe?</h3>
          <p id="q-pergunta"></p>
          <div id="q-opcoes" class="q-opcoes" role="group" aria-label="Respostas"></div>
          <p id="q-resp" class="q-resp" aria-live="polite"></p>
          <a class="ex-link" href="../quiz/">Fazer o quiz completo (${quiz.length} perguntas) →</a>
        </article>
        ${topUf.length ? `<article class="ex ex--mapa">
          <span class="ex-ico">${ICONE.mapa}</span>
          <h3>Onde a Mega mais premiou</h3>
          <ol class="barras">${topUf.map(([u, v]) => `<li><span>${u}</span><span class="barra"><i style="--p:${Math.round(v.total / maxUf * 100)}%"></i></span><span class="num">${v.total}</span></li>`).join('')}</ol>
          <p class="miudo">Apostas premiadas na faixa principal. Onde mais se aposta, não sorte.</p>
          <a class="ex-link" href="../mapa/">Abrir o mapa dos ${Object.keys(ag.uf).length} estados →</a>
        </article>` : ''}
        <a class="ex ex--mundo" href="../mundo/">
          <span class="ex-ico">${ICONE.mundo}</span>
          <h3>Loterias do mundo</h3>
          <p>Como funcionam a Powerball, a EuroMillions e outras, e a chance de cada uma comparada à da Mega-Sena.</p>
          <span class="ex-link">Ver o mundo →</span>
        </a>
      </div>
      <div class="chips">
        ${paginas.map((sl) => `<a class="chip res--${ID_LOT[sl]}" href="../${sl}/"><i></i>${esc(Object.values(LOTERIAS).find((x) => x.slug === sl).nome)}: ${carregadas[ID_LOT[sl]].concursos.length.toLocaleString('pt-BR')} concursos</a>`).join('\n        ')}
      </div>
    </section>

    <section class="pn-container bloco" aria-labelledby="t-num">
      <h2 id="t-num" class="visually-hidden">Recordes</h2>
      <div class="numeros">
        ${m ? `<a href="../${LOTERIAS[m.lot].slug}/${m.c.n}/"><b>${valorPorExtenso(m.c.f[0][2])}</b><span>maior prêmio pago a uma só aposta (${LOTERIAS[m.lot].nome} ${m.c.n})</span></a>` : ''}
        ${s ? `<a href="../curiosidades/"><b>${s.n}</b><span>concursos seguidos acumulados (${LOTERIAS[s.lot].nome})</span></a>` : ''}
        <a href="../curiosidades/"><b>${total.toLocaleString('pt-BR')}</b><span>concursos no nosso histórico</span></a>
        <a href="../mega-da-virada/"><b>1 em 50 mi</b><span>chance de uma aposta simples acertar a Mega-Sena (1 em 50.063.860)</span></a>
      </div>
    </section>

    <section class="pn-container bloco" aria-labelledby="t-honesto">
      <div class="bloco-cab">
        <div>
          <p class="eti">Combinado com você</p>
          <h2 id="t-honesto">O que o LotoLab não faz</h2>
        </div>
        <p class="bloco-nota">Dizer isso com clareza é parte do produto.</p>
      </div>
      <div class="honesto">
        <div><b>Não vende aposta</b><p>Aposta só vale na lotérica ou nos canais oficiais da CAIXA.</p></div>
        <div><b>Não prevê sorteio</b><p>Cada sorteio é independente. Estatística mostra o passado, não o próximo resultado.</p></div>
        <div><b>Não promete prêmio</b><p>Uma aposta simples de 6 números na Mega-Sena tem 1 chance em 50.063.860. Nenhum método muda isso.</p></div>
      </div>
    </section>

    <section class="pn-container bloco" aria-labelledby="t-faq">
      <div class="bloco-cab"><div><p class="eti">Dúvidas</p><h2 id="t-faq">Perguntas frequentes</h2></div></div>
      <div class="faq">
        ${perguntas.map(([p, r]) => `<details><summary>${esc(p)}</summary><p>${esc(r)}</p></details>`).join('\n        ')}
      </div>
    </section>

    <section class="pn-container bloco" aria-labelledby="t-fim">
      <div class="fim">
        <h2 id="t-fim">Pare de conferir na mão</h2>
        <p>Guarde seus jogos, receba o resultado no celular e veja quanto gastou no mês. Grátis.</p>
        <div class="centro"><a class="pbtn pbtn--pri" href="${PLAY}" data-evento="landing_play_fim">${ICONE.play}Baixar na Google Play</a><a class="pbtn pbtn--sec" href="../">Usar no navegador</a></div>
      </div>
    </section>

    <div class="barra-fixa" id="barra-fixa" hidden>
      <a class="pbtn pbtn--pri" href="#conferir">Conferir jogo</a>
      <a class="pbtn pbtn--sec" href="${PLAY}" data-evento="landing_play_barra">${ICONE.play}Baixar app</a>
    </div>`;

  const scripts = `  <script>
  window.LOTOLAB_PAGINAS = ${JSON.stringify(paginas)};
  window.LOTOLAB_INICIAL = ${JSON.stringify(inicial)};
  (function () {
    var F = ${JSON.stringify(fatos)}, Q = ${JSON.stringify(quiz)};
    var dia = Math.floor((Date.now() - 3 * 36e5) / 864e5);
    if (F.length) { var f = F[dia % F.length]; document.getElementById('fato').textContent = f[0]; document.getElementById('fato-link').setAttribute('href', '..' + f[1]); }
    if (Q.length) {
      var q = Q[dia % Q.length], ops = document.getElementById('q-opcoes');
      document.getElementById('q-pergunta').textContent = q.p;
      q.o.forEach(function (o) { var b = document.createElement('button'); b.type = 'button'; b.textContent = o; b.setAttribute('aria-pressed', 'false'); ops.appendChild(b); });
      ops.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        ops.querySelectorAll('button').forEach(function (x) { x.disabled = true; if (x.textContent === q.r) x.classList.add('certa'); });
        if (b.textContent !== q.r) b.classList.add('errada');
        document.getElementById('q-resp').textContent = (b.textContent === q.r ? 'Acertou. ' : 'A resposta é ' + q.r + '. ') + q.e;
        if (window.gtag) window.gtag('event', 'landing_quiz', { acertou: b.textContent === q.r });
      });
    }
    var conta = document.getElementById('virada-conta');
    if (conta) {
      var fim = new Date('${VIRADA.fimApostas}'), sorteio = new Date('${VIRADA.sorteio}');
      var tick = function () {
        var agora = new Date(), alvo = agora < fim ? fim : sorteio;
        if (agora >= sorteio) { conta.innerHTML = '<p class="virada-legenda">Veja o resultado do concurso ${VIRADA.concurso}</p>'; return; }
        var s = Math.floor((alvo - agora) / 1000);
        conta.querySelector('[data-c="d"]').textContent = Math.floor(s / 86400);
        conta.querySelector('[data-c="h"]').textContent = Math.floor(s % 86400 / 3600);
        conta.querySelector('[data-c="m"]').textContent = Math.floor(s % 3600 / 60);
        document.getElementById('virada-legenda').textContent = agora < fim ? 'para o fim das apostas' : 'para o sorteio';
      };
      tick(); setInterval(tick, 30000);
    }
    var barra = document.getElementById('barra-fixa'), topo = document.getElementById('topo-acoes'), conf = document.getElementById('conferir');
    if (barra && topo && 'IntersectionObserver' in window) {
      var vTopo = true, vConf = false;
      var ver = function () { barra.hidden = vTopo || vConf; };
      new IntersectionObserver(function (e) { vTopo = e[0].isIntersecting; ver(); }).observe(topo);
      new IntersectionObserver(function (e) { vConf = e[0].isIntersecting; ver(); }, { threshold: 0.15 }).observe(conf);
    }
    document.addEventListener('click', function (e) {
      var a = e.target.closest('[data-evento]');
      if (a && window.gtag) window.gtag('event', a.getAttribute('data-evento'));
    });
  })();
  </script>
  <script src="../site/landing.js?v=5" defer></script>`;

  const t = 'LotoLab: resultado das loterias de hoje, conferência do seu jogo e controle do gasto';
  const descricao = 'Resultado de hoje da Mega-Sena, Lotofácil, Quina, Lotomania e Dia de Sorte, direto da CAIXA. Confira seu jogo em segundos e controle quanto gasta. Grátis.';
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(t)}</title>
  <meta name="description" content="${esc(descricao)}">
  <link rel="canonical" href="${SITE}/app-de-loterias/">
  <meta property="og:title" content="Seus jogos organizados. Seu gasto sob controle.">
  <meta property="og:description" content="${esc(descricao)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/app-de-loterias/">
  <meta property="og:image" content="${SITE}/site/telas/carteira.jpg">
  <meta name="theme-color" content="#0B1220">
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../site/portal.css?v=1">
  <script src="../js/consentimento.js?v=3"></script>
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8085841865398374" crossorigin="anonymous"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-C94M7NSS32"></script>
  <script>window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', 'G-C94M7NSS32');</script>
  <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: perguntas.map(([p, r]) => ({ '@type': 'Question', name: p, acceptedAnswer: { '@type': 'Answer', text: r } })) })}</script>
</head>
<body class="pn">
  <a class="pular" href="#conferir">Pular para o conferidor</a>
  <header class="pn-nav">
    <div class="pn-container pn-nav-in">
      <a class="logo" href="./" aria-label="LotoLab, início"><img src="../favicon.svg" width="34" height="34" alt=""><span>Loto<em>Lab</em></span></a>
      <nav class="menu" aria-label="Seções">
        <a href="#resultados-sec">Resultados</a>
        <a href="#conferir">Conferir</a>
        <a href="../mapa/">Mapa</a>
        <a href="../curiosidades/">Curiosidades</a>
        <a href="../quiz/">Quiz</a>
        <a href="../mega-da-virada/" class="menu-virada">Virada</a>
      </nav>
      <a class="pbtn pbtn--pri pbtn--peq" href="../">Abrir o app</a>
    </div>
  </header>
  <main>
${corpo}
  </main>
  <footer class="pn-rodape">
    <div class="pn-container">
      <a class="logo" href="./"><img src="../favicon.svg" width="34" height="34" alt=""><span>Loto<em>Lab</em></span></a>
      <p class="rodape-lema">Seus jogos organizados, seu gasto sob controle.</p>
      <nav aria-label="Links">
        ${Object.values(LOTERIAS).filter((l) => DISPONIVEIS.has(l.slug)).map((l) => `<a href="../${l.slug}/">${l.nome}</a>`).join('\n        ')}
        <a href="../mega-da-virada/">Mega da Virada</a>
        <a href="../mapa/">Mapa dos prêmios</a>
        <a href="../curiosidades/">Curiosidades</a>
        <a href="../quiz/">Quiz</a>
        <a href="../mundo/">Loterias do mundo</a>
        <a href="../privacidade.html">Privacidade</a>
        <a href="../termos.html">Termos</a>
        <a href="../excluir-conta.html">Excluir conta</a>
      </nav>
      <p class="rodape-legal"><b>+18.</b> App independente, sem vínculo com a CAIXA. Resultados copiados da API oficial da CAIXA; em caso de diferença, vale o que a CAIXA publicar. O LotoLab não vende apostas, não prevê sorteios e não promete prêmio. Joga demais? <a href="https://jogadoresanonimos.com.br" rel="noopener">Jogadores Anônimos</a>.</p>
    </div>
  </footer>
  <script src="../site/compartilhar.js?v=1" defer></script>
${scripts}
</body>
</html>
`;
}

function gerarCentro(saida, carregadas) {
  const ibge = JSON.parse(fs.readFileSync(path.join('dados', 'ibge-uf.json'), 'utf8'));
  const gravar = (rel, html) => { fs.mkdirSync(path.join(saida, rel), { recursive: true }); fs.writeFileSync(path.join(saida, rel, 'index.html'), html); };
  gravar('mapa', paginaMapa(carregadas, ibge));
  gravar('curiosidades', paginaCuriosidades(carregadas));
  gravar('quiz', paginaQuiz(carregadas));
  // O portal substitui a landing estática; se este passo falhar no deploy, a estática continua no ar.
  // Portal novo aprovado pelo dono em 22/12/2026. Se ele falhar, volta o portal antigo.
  try { gravar('app-de-loterias', paginaPortalNovo(carregadas)); } catch (e) { console.error('portal novo:', e.message); gravar('app-de-loterias', paginaInicio(carregadas)); }
  const mundo = paginaMundo(carregadas);
  if (mundo) gravar('mundo', mundo);
  console.log('centro de dados: mapa, curiosidades, quiz');
  return ['/mapa/', '/curiosidades/', '/quiz/'].concat(mundo ? ['/mundo/'] : []);
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const [cmd, saida] = process.argv.slice(2);
  const opcao = (nome) => { const i = process.argv.indexOf(nome); return i > 0 ? process.argv[i + 1] : null; };
  if (cmd === 'derivar') derivar();
  else if (cmd === 'atualizar') {
    const resumo = await atualizar({ soCaixa: process.argv.includes('--so-caixa') });
    if (opcao('--resumo')) fs.writeFileSync(opcao('--resumo'), JSON.stringify(resumo, null, 1));
  }
  else if (cmd === 'paginas') paginas(saida || 'dist');
  else console.log('uso: derivar | atualizar [--so-caixa] [--resumo <arquivo>] | paginas <saida>');
}
