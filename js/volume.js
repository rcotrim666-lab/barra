// Treino de volume: 5 séries de 4 variantes, com descansos.
import {
  estado, guardar, registar, hoje, VARIANTES, SERIES, LASTROS, DESCANSOS_SERIE,
} from './dados.js';
import { h, avisar, janela, contador, formatarNumero } from './ui.js';
import { prepararSom, sinalFinal, ecraLigado, relogio } from './temporizador.js';

const REPS = 10;
const DESCANSO_VARIANTE = 30;
const N = VARIANTES.length;
const TOTAL = SERIES * N;

let ecraAtual = null; // só existe quando este separador está aberto
let visor = null;
let ultimaMudanca = 0;

// Um toque duplo não pode registar e logo a seguir saltar o descanso.
const toqueDuplo = () => Date.now() - ultimaMudanca < 600;

export function mostrar(ecra) {
  ecraAtual = ecra;
  visor = null;
  const t = estado.treino;
  if (!t) mostrarInicio(ecra);
  else if (t.descanso) mostrarDescanso(ecra, t);
  else mostrarSerie(ecra, t);
}
export function sair() { ecraAtual = null; visor = null; }

function redesenhar() {
  ultimaMudanca = Date.now();
  ecraLigado('volume', !!estado.treino);
  if (ecraAtual) { mostrar(ecraAtual); window.scrollTo(0, 0); }
}

// Corre sempre, mesmo com outro separador aberto.
export function iniciar() {
  ecraLigado('volume', !!estado.treino);
  setInterval(() => {
    const d = estado.treino?.descanso;
    if (!d) return;
    const falta = (d.fim - Date.now()) / 1000;
    if (falta > 0) { if (visor) visor.textContent = relogio(falta); return; }
    estado.treino.descanso = null;
    guardar();
    if (falta > -10) sinalFinal();
    if (!ecraAtual) avisar('Descanso terminado');
    redesenhar();
  }, 200);
}

const textoLastro = (l) =>
  l.tipo === 'nenhum' ? LASTROS.nenhum : `${LASTROS[l.tipo]}, ${formatarNumero(l.kg)} kg`;

async function escolherLastro(atual) {
  const novo = { ...atual };
  const erro = h('p', { classe: 'erro', role: 'alert' });
  const kg = h('div', {}, h('h3', {}, 'Peso (kg)'), contador({
    rotulo: 'Peso em kg', valor: novo.kg, max: 300, passo: 1, decimal: true,
    aoMudar: (n) => { novo.kg = n; erro.textContent = ''; },
  }));
  kg.hidden = novo.tipo === 'nenhum';
  const tipos = opcoes(Object.entries(LASTROS), novo.tipo, 'Tipo de lastro', (tipo) => {
    novo.tipo = tipo;
    kg.hidden = tipo === 'nenhum';
    erro.textContent = '';
  });
  const ok = await janela('Lastro', h('div', {}, tipos, kg, erro), [
    {
      rotulo: 'Usar', valor: true, classe: 'principal',
      validar: () => {
        if (novo.tipo === 'nenhum') { novo.kg = 0; return true; }
        if (novo.kg > 0) return true;
        erro.textContent = 'Indica o peso, ou escolhe "Sem lastro".';
        return false;
      },
    },
    { rotulo: 'Cancelar', valor: null },
  ]);
  return ok ? novo : null;
}

function opcoes(lista, escolhida, rotulo, aoEscolher) {
  const botoes = lista.map(([valor, texto]) => h('button', {
    type: 'button', 'aria-pressed': String(valor === escolhida),
    onclick: (e) => {
      botoes.forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      aoEscolher(valor);
    },
  }, texto));
  return h('div', { classe: 'opcoes', role: 'group', 'aria-label': rotulo }, botoes);
}

function botaoLastro(ler, gravar) {
  return h('button', {
    type: 'button', classe: 'botao linha',
    onclick: async () => {
      const novo = await escolherLastro(ler());
      if (!novo) return;
      gravar(novo);
      estado.config.lastro = novo;
      guardar();
      if (ecraAtual) mostrar(ecraAtual);
    },
  }, h('span', {}, 'Lastro'), h('strong', {}, textoLastro(ler())));
}

function mostrarInicio(ecra) {
  ecra.replaceChildren(
    h('header', {}, h('h1', {}, 'Treino de volume')),
    h('p', { classe: 'suave' }, `${SERIES} séries, ${REPS} repetições de cada:`),
    h('ol', { classe: 'variantes' }, VARIANTES.map((v) => h('li', {}, v))),
    h('p', { classe: 'suave' }, `Descanso de ${DESCANSO_VARIANTE} s entre variantes. Entre séries:`),
    opcoes(DESCANSOS_SERIE.map((s) => [s, relogio(s)]), estado.config.descansoSerie,
      'Descanso entre séries', (s) => { estado.config.descansoSerie = s; guardar(); }),
    botaoLastro(() => estado.config.lastro, () => {}),
    h('button', { type: 'button', classe: 'botao principal grande', onclick: comecar }, 'Começar treino'));
}

function comecar() {
  if (toqueDuplo()) return;
  prepararSom();
  estado.treino = {
    ts: Date.now(), dia: hoje(), feitas: [], reps: REPS,
    lastro: { ...estado.config.lastro }, descanso: null,
  };
  guardar();
  redesenhar();
}

function grelha(t) {
  const total = t.feitas.reduce((s, f) => s + f.reps, 0);
  return h('div', {
    classe: 'grelha', role: 'img',
    'aria-label': `${t.feitas.length} de ${TOTAL} blocos feitos, ${total} repetições`,
  }, Array.from({ length: TOTAL }, (_, i) => h('span', {
    classe: i < t.feitas.length ? 'feito' : i === t.feitas.length ? 'atual' : '',
  }, i < t.feitas.length ? String(t.feitas[i].reps) : '')));
}

function cabecalho(t) {
  return h('header', {},
    h('h1', {}, `Série ${Math.floor(t.feitas.length / N) + 1} de ${SERIES}`),
    h('button', { type: 'button', classe: 'botao pequeno', onclick: terminar }, 'Terminar'));
}
const botaoVoltar = (t) => h('button', {
  type: 'button', classe: 'botao', disabled: t.feitas.length === 0, onclick: voltar,
}, 'Corrigir bloco anterior');

function mostrarSerie(ecra, t) {
  const registo = h('button', {
    type: 'button', classe: 'botao principal grande', onclick: registarBloco,
  });
  const rotular = () => { registo.textContent = `Registar ${t.reps}`; };
  rotular();
  ecra.replaceChildren(
    cabecalho(t), grelha(t),
    h('h2', { classe: 'variante' }, VARIANTES[t.feitas.length % N]),
    contador({
      rotulo: 'Repetições', valor: t.reps,
      aoMudar: (n) => { t.reps = n; guardar(); rotular(); },
    }),
    registo,
    botaoLastro(() => t.lastro, (l) => { t.lastro = l; }),
    botaoVoltar(t));
}

function mostrarDescanso(ecra, t) {
  visor = h('div', { classe: 'visor', role: 'timer' }, relogio((t.descanso.fim - Date.now()) / 1000));
  ecra.replaceChildren(
    cabecalho(t), grelha(t),
    h('h2', { classe: 'variante' }, 'Descanso'),
    visor,
    h('p', { classe: 'suave centro' }, `A seguir: ${VARIANTES[t.feitas.length % N]}`),
    h('div', { classe: 'par' },
      h('button', {
        type: 'button', classe: 'botao grande',
        onclick: () => {
          if (toqueDuplo()) return;
          prepararSom();
          t.descanso.fim += 15000;
          guardar();
          visor.textContent = relogio((t.descanso.fim - Date.now()) / 1000);
        },
      }, '+15 s'),
      h('button', {
        type: 'button', classe: 'botao principal grande',
        onclick: () => {
          if (toqueDuplo()) return;
          prepararSom();
          t.descanso = null;
          guardar();
          redesenhar();
        },
      }, 'Saltar')),
    botaoVoltar(t));
}

function registarBloco() {
  if (toqueDuplo()) return;
  prepararSom();
  const t = estado.treino;
  t.feitas.push({ reps: t.reps, lastro: { ...t.lastro } });
  t.reps = REPS;
  if (t.feitas.length === TOTAL) { concluir(); return; }
  const fimDeSerie = t.feitas.length % N === 0;
  const segundos = fimDeSerie ? estado.config.descansoSerie : DESCANSO_VARIANTE;
  t.descanso = { fim: Date.now() + segundos * 1000 };
  guardar();
  redesenhar();
}

function voltar() {
  if (toqueDuplo()) return;
  const t = estado.treino;
  const ultimo = t.feitas.pop();
  t.reps = ultimo.reps;
  t.lastro = ultimo.lastro;
  t.descanso = null;
  guardar();
  redesenhar();
}

function concluir() {
  const t = estado.treino;
  estado.treino = null;
  registar({ tipo: 'volume', ts: t.ts, dia: t.dia, feitas: t.feitas });
  avisar(`Treino guardado: ${t.feitas.reduce((s, f) => s + f.reps, 0)} repetições`);
  redesenhar();
}

async function terminar() {
  const feitas = estado.treino.feitas.length;
  const r = await janela('Terminar o treino?',
    h('p', {}, `Fizeste ${feitas} de ${TOTAL} blocos.`), [
      { rotulo: 'Continuar a treinar', valor: null, classe: 'principal' },
      ...(feitas ? [{ rotulo: 'Terminar e guardar', valor: 'guardar' }] : []),
      { rotulo: 'Descartar treino', valor: 'descartar', classe: 'perigo' },
    ]);
  if (!estado.treino) return;
  if (r === 'guardar') concluir();
  if (r === 'descartar') { estado.treino = null; guardar(); redesenhar(); }
}
