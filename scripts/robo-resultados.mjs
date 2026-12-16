// Robô de resultados que roda no PC do dono.
//
// Por que no PC: a API da CAIXA recusa servidores na nuvem. Testado em 16/12/2026:
// GitHub (403) e Supabase em São Paulo (sa-east-1) falham; o PC do dono é aceito.
//
// O que faz, a cada execução (o Agendador de Tarefas chama a cada 30 minutos):
//   1. Mantém uma cópia própria do site em .robo/lotolab (fora do Git; nunca mexe na pasta de trabalho).
//   2. Põe essa cópia igual à versão publicada (origin/main).
//   3. Busca na CAIXA, e só na CAIXA (--so-caixa), os concursos novos e as correções.
//   4. Se mudou algo: confere a sequência, faz o commit e envia ao GitHub, o que republica o site.
//
//   node scripts/robo-resultados.mjs           execução normal
//   node scripts/robo-resultados.mjs --ensaio  faz tudo, mas o envio é só simulado (git push --dry-run)
//
// Registro: .robo/robo.log. Instalação no Agendador: scripts/instalar-robo-pc.ps1.
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath, pathToFileURL } from 'url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PASTA = path.join(RAIZ, '.robo');
const COPIA = path.join(PASTA, 'lotolab');
const REGISTRO = path.join(PASTA, 'robo.log');
const TRAVA = path.join(PASTA, 'trava');
const RESUMO = path.join(PASTA, 'resumo.json');
const ENSAIO = process.argv.includes('--ensaio');
const NOMES = { megasena: 'Mega-Sena', lotofacil: 'Lotofácil', quina: 'Quina', lotomania: 'Lotomania', diadesorte: 'Dia de Sorte' };

fs.mkdirSync(PASTA, { recursive: true });

function registrar(msg) {
  const agora = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const linha = `${agora} | ${msg}`;
  console.log(linha);
  fs.appendFileSync(REGISTRO, linha + '\n');
}

// Sem janelas nem perguntas: o robô roda escondido e não pode ficar parado esperando senha.
const AMBIENTE = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' };

function rodar(cmd, args, { cwd = COPIA, permitirFalha = false, minutos = 5 } = {}) {
  const r = spawnSync(cmd, args, { cwd, env: AMBIENTE, encoding: 'utf8', timeout: minutos * 60000, windowsHide: true });
  const saida = `${r.stdout || ''}${r.stderr || ''}`.trim();
  if (r.status !== 0 && !permitirFalha) {
    throw new Error(`${cmd} ${args.join(' ')} falhou (${r.error ? r.error.message : 'código ' + r.status}): ${saida.slice(-600)}`);
  }
  return { ok: r.status === 0, saida };
}

function pegarTrava() {
  if (fs.existsSync(TRAVA)) {
    const idadeMin = (Date.now() - fs.statSync(TRAVA).mtimeMs) / 60000;
    if (idadeMin < 25) return false; // outra execução ainda está rodando
    registrar(`trava antiga (${Math.round(idadeMin)} min) removida`);
  }
  fs.writeFileSync(TRAVA, String(process.pid));
  return true;
}

function prepararCopia() {
  if (!fs.existsSync(path.join(COPIA, '.git'))) {
    const remoto = rodar('git', ['remote', 'get-url', 'origin'], { cwd: RAIZ }).saida;
    registrar(`criando a cópia do robô a partir de ${remoto}`);
    fs.rmSync(COPIA, { recursive: true, force: true });
    rodar('git', ['clone', '--depth', '1', '--filter=blob:none', '--sparse', remoto, COPIA], { cwd: PASTA, minutos: 10 });
    rodar('git', ['sparse-checkout', 'set', 'scripts', 'dados', 'tests']);
  }
  rodar('git', ['fetch', '--depth', '1', 'origin', 'main']);
  rodar('git', ['checkout', '-B', 'main', 'FETCH_HEAD']);
  rodar('git', ['reset', '--hard', 'FETCH_HEAD']);
  rodar('git', ['clean', '-fdq', '--', 'dados']);
}

function buscarNaCaixa() {
  fs.rmSync(RESUMO, { force: true });
  const r = rodar(process.execPath, ['scripts/gerar-plataforma.mjs', 'atualizar', '--so-caixa', '--resumo', RESUMO], { minutos: 10 });
  for (const linha of r.saida.split('\n').filter(Boolean)) registrar(`  ${linha}`);
  return fs.existsSync(RESUMO) ? JSON.parse(fs.readFileSync(RESUMO, 'utf8')) : [];
}

async function conferirArquivos(mudados) {
  const { conferirSequencia } = await import(pathToFileURL(path.join(COPIA, 'scripts', 'gerar-plataforma.mjs')).href);
  for (const arq of mudados) {
    const d = JSON.parse(fs.readFileSync(path.join(COPIA, arq), 'utf8'));
    conferirSequencia(path.basename(arq, '.json'), d.concursos);
  }
}

function mensagemDoCommit(resumo) {
  const partes = [];
  for (const r of resumo) {
    const nome = NOMES[r.loteria] || r.loteria;
    if (r.novos.length) partes.push(`${nome} ${r.novos.join(', ')}`);
    if (r.corrigidos.length) partes.push(`${nome} ${r.corrigidos.join(', ')} (corrected by CAIXA)`);
  }
  return `Results from CAIXA: ${partes.join('; ') || 'data refresh'}\n\nFetched by the results robot on the owner's PC (scripts/robo-resultados.mjs).`;
}

// Uma rodada: copia igual à publicada, busca, e envia se mudou. Devolve 'nada', 'enviado' ou 'recusado'.
async function rodada() {
  prepararCopia();
  const resumo = buscarNaCaixa();
  const semResposta = resumo.filter((r) => !r.ok).map((r) => NOMES[r.loteria] || r.loteria);
  if (semResposta.length) registrar(`CAIXA não respondeu para: ${semResposta.join(', ')}`);

  const mudados = rodar('git', ['diff', '--name-only', '--', 'dados']).saida.split('\n').map((s) => s.trim()).filter(Boolean);
  if (!mudados.length) return 'nada';

  await conferirArquivos(mudados);
  rodar('git', ['add', '--', ...mudados]);
  rodar('git', ['commit', '-q', '-m', mensagemDoCommit(resumo)]);
  const envio = rodar('git', ['push', ...(ENSAIO ? ['--dry-run'] : []), 'origin', 'HEAD:main'], { permitirFalha: true, minutos: 5 });
  if (envio.ok) {
    registrar(`${ENSAIO ? 'ENSAIO (nada enviado): ' : ''}enviado ao GitHub: ${mensagemDoCommit(resumo).split('\n')[0]}`);
    return 'enviado';
  }
  registrar(`GitHub recusou o envio: ${envio.saida.slice(-300)}`);
  return 'recusado';
}

async function principal() {
  if (!pegarTrava()) { console.log('outra execução em andamento'); return; }
  try {
    registrar(`início${ENSAIO ? ' (ensaio)' : ''}`);
    // Se alguém publicou no meio do caminho, o envio é recusado: recomeça da versão nova.
    for (let tentativa = 1; tentativa <= 3; tentativa++) {
      const r = await rodada();
      if (r === 'nada') { registrar('nada novo'); return; }
      if (r === 'enviado') return;
      registrar(`tentando de novo (${tentativa}/3)`);
    }
    registrar('ERRO: três envios recusados seguidos');
    process.exitCode = 1;
  } catch (e) {
    registrar(`ERRO: ${e.message}`);
    process.exitCode = 1;
  } finally {
    fs.rmSync(TRAVA, { force: true });
    // O registro guarda só as últimas 3.000 linhas.
    const linhas = fs.readFileSync(REGISTRO, 'utf8').split('\n');
    if (linhas.length > 3000) fs.writeFileSync(REGISTRO, linhas.slice(-3000).join('\n'));
  }
}

await principal();
