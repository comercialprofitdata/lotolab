import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LOTERIAS, derivarConcurso, fatosDoConcurso } from '../scripts/gerar-plataforma.mjs';

const DEZENAS = { megasena: 6, lotofacil: 15, quina: 5, lotomania: 20, diadesorte: 7 };
const paraData = (s) => { const [d, m, a] = s.split('/'); return Date.UTC(+a, +m - 1, +d); };
// Erros da própria fonte: a CAIXA (e o espelho) publicam estas datas assim. Mantemos o dado oficial
// e só deixamos registrado. Conferido em 16/12/2026: Quina 380 = 12/03/1997, entre 08/03/1998 e 15/03/1998.
const ERRATAS_DA_FONTE = { quina: { 380: '12/03/1997' } };

for (const lot of Object.keys(LOTERIAS)) {
  const arq = new URL(`../dados/${lot}.json`, import.meta.url);
  test(`dados ${lot}: numeração contínua, datas em ordem, dezenas certas`, { skip: !fs.existsSync(arq) }, () => {
    const { concursos } = JSON.parse(fs.readFileSync(arq, 'utf8'));
    assert.ok(concursos.length > 0);
    concursos.forEach((c, i) => {
      assert.equal(c.n, i + 1, `buraco antes do concurso ${c.n}`);
      assert.equal(c.dz.length, DEZENAS[lot], `concurso ${c.n} com ${c.dz.length} dezenas`);
      assert.equal(new Set(c.dz).size, c.dz.length, `dezena repetida no ${c.n}`);
      const errata = ERRATAS_DA_FONTE[lot] || {};
      if (errata[c.n]) { assert.equal(c.d, errata[c.n], `errata do ${c.n} mudou na fonte`); return; }
      const anterior = concursos[i - 1];
      if (i && !errata[anterior.n]) assert.ok(paraData(c.d) >= paraData(anterior.d), `data fora de ordem no ${c.n}`);
    });
  });
}

test('caso conhecido: Mega-Sena 2500 saiu em Dourados/MS, R$ 27.485.274', { skip: !fs.existsSync(new URL('../dados/megasena.json', import.meta.url)) }, () => {
  const { concursos } = JSON.parse(fs.readFileSync(new URL('../dados/megasena.json', import.meta.url), 'utf8'));
  const c = concursos.find((x) => x.n === 2500);
  if (!c) return; // histórico ainda incompleto
  assert.ok(c.c.some(([mun, uf]) => /DOURADOS/.test(mun) && uf === 'MS'));
  assert.equal(Math.floor(c.f[0][2]), 27485274);
});

test('derivar mantém só o que a CAIXA publicou', () => {
  const c = derivarConcurso({ numero: 10, dataApuracao: '01/02/2020', listaDezenas: ['05', '01'], listaRateioPremio: [{ descricaoFaixa: '6 acertos', numeroDeGanhadores: 0, valorPremio: 0 }], listaMunicipioUFGanhadores: [], acumulado: true });
  assert.deepEqual(c.dz, [5, 1]);
  assert.equal(c.ac, true);
  assert.equal(c.a, 0);
});

test('fatos do concurso: contas certas e nenhuma promessa', () => {
  const lista = [
    { n: 1, d: '01/01/2020', dz: [1, 2, 3, 4, 5, 6], f: [['6 acertos', 0, 0]], c: [], ac: true },
    { n: 2, d: '04/01/2020', dz: [1, 2, 10, 20, 30, 40], f: [['6 acertos', 1, 9]], c: [['CAMPINAS', 'SP', 1]], ac: false }
  ];
  const fatos = fatosDoConcurso(lista, 1, LOTERIAS.megasena);
  assert.ok(fatos.includes('2 dezenas repetiram do concurso 1: 01, 02.'));
  assert.ok(fatos.some((f) => f.includes('depois de 1 concurso acumulado')));
  assert.ok(fatos.some((f) => f.includes('Primeira aposta de Campinas/SP')));
  assert.ok(!fatos.join(' ').match(/garant|sorte grande|mais chance|quente/i));
});

test('espelho vira o mesmo formato da CAIXA', async () => {
  const { doEspelho } = await import('../scripts/gerar-plataforma.mjs');
  const c = derivarConcurso(doEspelho({ concurso: 7, data: '02/03/2021', dezenas: ['01', '09'], premiacoes: [{ descricao: '6 acertos', ganhadores: 1, valorPremio: 5 }], localGanhadores: [{ municipio: 'DOURADOS', uf: 'MS', ganhadores: 1 }], acumulou: false, valorArrecadado: 10 }));
  assert.equal(c.n, 7);
  assert.deepEqual(c.c, [['DOURADOS', 'MS', 1]]);
  assert.deepEqual(c.f, [['6 acertos', 1, 5]]);
});

test('quiz: toda pergunta tem a resposta certa entre as opções e um link', async () => {
  const { gerarQuiz } = await import('../scripts/gerar-plataforma.mjs');
  const arq = new URL('../dados/megasena.json', import.meta.url);
  if (!fs.existsSync(arq)) return;
  const q = gerarQuiz({ megasena: JSON.parse(fs.readFileSync(arq, 'utf8')) });
  assert.ok(q.length >= 5);
  for (const x of q) { assert.ok(x.o.includes(x.r), x.p); assert.ok(x.o.length >= 3); assert.match(x.l, /^\//); }
});

test('campo time/mês: some o lixo de caracteres nulos e o número vira nome do mês', async () => {
  const { textoTime } = await import('../scripts/gerar-plataforma.mjs');
  assert.equal(textoTime('\u0000\u0000\u0000'), '');
  assert.equal(textoTime('2'), 'Fevereiro');
  assert.equal(textoTime('Outubro'), 'Outubro');
  assert.equal(textoTime('FLAMENGO/RJ  '), 'FLAMENGO/RJ');
});

test('concurso vindo do espelho fica marcado e o da CAIXA não', async () => {
  const { doEspelho } = await import('../scripts/gerar-plataforma.mjs');
  const doEsp = derivarConcurso(doEspelho({ concurso: 9, data: '01/01/2020', dezenas: ['01'] }));
  assert.equal(doEsp.es, 1);
  const daCaixa = derivarConcurso({ numero: 9, dataApuracao: '01/01/2020', listaDezenas: ['01'] });
  assert.equal(daCaixa.es, undefined);
});

test('página de ano mora em /ano/ e não apaga o concurso de mesmo número', () => {
  const src = fs.readFileSync(new URL('../scripts/gerar-plataforma.mjs', import.meta.url), 'utf8');
  assert.match(src, /gravar\(path\.join\('ano', String\(a\)\)/);
  assert.doesNotMatch(src, /gravar\(String\(a\), paginaAno/);
});

test('mundo: só informação, e cada chance bate com as regras do jogo', async () => {
  const { FICHAS_MUNDO, comparaMegaSena } = await import('../scripts/gerar-plataforma.mjs');
  const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); };
  const esperado = { powerball: C(69, 5) * 26, megamillions: C(70, 5) * 24, euromillions: C(50, 5) * C(12, 2), eurojackpot: C(50, 5) * C(12, 2), melate: C(56, 6) };
  for (const f of FICHAS_MUNDO) {
    assert.equal(f.chance, esperado[f.id], `chance de ${f.nome}`);
    assert.ok(f.fontes.length && f.fontes.every((u) => u.startsWith('https://')), `fonte de ${f.nome}`);
  }
  assert.match(comparaMegaSena(C(69, 5) * 26), /mais difícil/);
  assert.match(comparaMegaSena(C(56, 6)), /mais fácil/);
  const src = fs.readFileSync(new URL('../scripts/gerar-plataforma.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /mundo\.json/, 'não guardar nem mostrar sorteios estrangeiros (parecer jurídico de 16/12)');
});

test('trava de publicação: concurso faltando ou sem dezenas para a geração das páginas', async () => {
  const { conferirSequencia } = await import('../scripts/gerar-plataforma.mjs');
  const c = (n) => ({ n, dz: [1, 2, 3, 4, 5, 6] });
  assert.doesNotThrow(() => conferirSequencia('megasena', [c(1), c(2), c(3)]));
  assert.throws(() => conferirSequencia('megasena', []), /nenhum concurso/);
  assert.throws(() => conferirSequencia('megasena', [c(1), c(3)]), /sequência quebrada/);
  assert.throws(() => conferirSequencia('megasena', [c(3097), c(3098), c(3099)]), /sequência quebrada/);
  assert.throws(() => conferirSequencia('megasena', [c(1), { n: 2, dz: [] }]), /sem dezenas/);
});

test('vigia: avisa quando o sorteio anunciado pela CAIXA passou e não chegou, e quando a página não abre', async () => {
  const { avaliar } = await import('../scripts/vigia-resultados.mjs');
  const base = { nome: 'Mega-Sena', nosso: { n: 3099, d: '15/12/2026' }, espelho: null, noAr: true };
  // Pausa antes da Virada: próximo só em 01/01. Nada a avisar.
  assert.deepEqual(avaliar({ ...base, proximo: { n: 3100, d: '01/01/2027' }, hoje: '20/12/2026' }), []);
  // No próprio dia do sorteio ainda não é atraso.
  assert.deepEqual(avaliar({ ...base, proximo: { n: 3100, d: '01/01/2027' }, hoje: '01/01/2027' }), []);
  // No dia seguinte, sim.
  assert.match(avaliar({ ...base, proximo: { n: 3100, d: '01/01/2027' }, hoje: '02/01/2027' })[0], /3100/);
  // Sem o campo "proximo", o espelho de dia anterior serve de reserva.
  assert.match(avaliar({ ...base, espelho: { n: 3100, d: '17/12/2026' }, hoje: '18/12/2026' })[0], /3100/);
  assert.deepEqual(avaliar({ ...base, espelho: { n: 3100, d: '18/12/2026' }, hoje: '18/12/2026' }), []);
  // Página fora do ar avisa; sem resposta do site (null) não é prova de nada.
  assert.match(avaliar({ ...base, noAr: false, hoje: '18/12/2026' })[0], /não abre/);
  assert.deepEqual(avaliar({ ...base, noAr: null, hoje: '18/12/2026' }), []);
});

test('robô do PC: só grava o que veio da CAIXA e trabalha numa cópia própria, fora do Git', () => {
  const src = fs.readFileSync(new URL('../scripts/robo-resultados.mjs', import.meta.url), 'utf8');
  assert.match(src, /'--so-caixa'/, 'o robô nunca grava dado do espelho');
  assert.match(src, /path\.join\(PASTA, 'lotolab'\)/);
  assert.doesNotMatch(src, /cwd: RAIZ, permitirFalha|'add', '-A'|'add', '\.'/, 'não mexe na pasta de trabalho');
  assert.match(fs.readFileSync(new URL('../.gitignore', import.meta.url), 'utf8'), /^\.robo\/$/m);
  const instalador = fs.readFileSync(new URL('../scripts/instalar-robo-pc.ps1', import.meta.url), 'utf8');
  assert.ok(/^[\x00-\x7F]*$/.test(instalador), 'o .ps1 fica só em ASCII: o PowerShell 5.1 lê sem BOM como ANSI');
  const deploy = fs.readFileSync(new URL('../.github/workflows/deploy-pages.yml', import.meta.url), 'utf8');
  const passo = deploy.split('- name: Build lottery pages')[1].split('- name:')[0];
  assert.doesNotMatch(passo, /continue-on-error/, 'a geração das páginas trava a publicação se falhar');
});

test('portal novo (/novo/): sem promessa de ganho, fora do Google e com os dados oficiais', { skip: !fs.existsSync(new URL('../dados/megasena.json', import.meta.url)) }, async () => {
  const m = await import('../scripts/gerar-plataforma.mjs');
  const carregadas = {};
  for (const [lot, cfg] of Object.entries(m.LOTERIAS)) {
    const arq = new URL(`../dados/${lot}.json`, import.meta.url);
    if (fs.existsSync(arq)) { carregadas[lot] = JSON.parse(fs.readFileSync(arq, 'utf8')); m.DISPONIVEIS.add(cfg.slug); }
  }
  const html = m.paginaPortalNovo(carregadas);
  const texto = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ');
  assert.doesNotMatch(texto, /\b(ganhar|ganhe|garantid\w*|garantia|aumente|chance maior|vai sair|método comprovado)\b/i);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(texto, /1 chance em 50\.063\.860/);
  assert.match(texto, /\+18\./);
  const mega = carregadas.megasena.concursos.at(-1);
  assert.ok(html.includes(`Concurso ${mega.n}, ${mega.d}`), 'o cartão da Mega-Sena mostra o último concurso dos dados');
  assert.equal(m.valorPorExtenso(1e9), 'R$ 1 bilhão');
  assert.equal(m.valorPorExtenso(324898791.61), 'R$ 324,9 milhões');
  const src = fs.readFileSync(new URL('../scripts/gerar-plataforma.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(src.match(/function gerarCentro[\s\S]*?\n}/)[0], /'\/novo\/'/, 'a prévia não entra no sitemap');
});
