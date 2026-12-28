// Separador Volume: modelos e treino em curso.
import { estado, guardar, registar, hoje, exercicio, novoId, PESO_MIN, PESO_MAX } from './dados.js';
import {
  criarTreino, passoAtual, pendentes, itemDe, serieDe, registarSerie, saltarExercicio,
  desfazer, acrescentarSerie, itensFeitos, blocosParaModelo,
} from './treino.js';
import { totalTreino, textoTotal, ultimaFalha } from './carga.js';
import {
  modeloVazio, mostrarEditor, mostrarExercicios, escolherPeso, aplicarPeso, textoBotaoPeso,
} from './editor.js';
import { linhaExercicio } from './historico.js';
import { h, avisar, janela, contador, escolhaDescanso, relogio, formatarNumero } from './ui.js';
import { prepararSom, sinalCurto, sinalFinal, ecraLigado, tempoSkill } from './temporizador.js';

const PREPARACAO = 5;
let ecraAtual = null; // só existe quando este separador está aberto
let visor = null;     // onde se escreve o tempo que está a correr
let verExercicios = false;
let ultimaMudanca = 0;
let ultimoSinal = null;

// Um toque duplo não pode registar duas séries nem saltar o descanso.
const toqueDuplo = () => Date.now() - ultimaMudanca < 600;

export function mostrar(ecra) {
  ecraAtual = ecra;
  visor = null;
  const t = estado.treino;
  if (t?.descanso) mostrarDescanso(ecra, t);
  else if (t) mostrarSerie(ecra, t);
  else if (estado.edicao) mostrarEditor(ecra, { comecar, sair: redesenhar });
  else if (verExercicios) mostrarExercicios(ecra, () => { verExercicios = false; redesenhar(); });
  else mostrarModelos(ecra);
}
export function sair() { ecraAtual = null; visor = null; verExercicios = false; }

function redesenhar() {
  ultimaMudanca = Date.now();
  ecraLigado('volume', !!estado.treino);
  if (ecraAtual) { mostrar(ecraAtual); window.scrollTo(0, 0); }
}

/* ---------- Relógio: corre sempre, mesmo com outro separador aberto ---------- */

export function iniciar() {
  ecraLigado('volume', !!estado.treino);
  setInterval(() => {
    const t = estado.treino;
    if (t?.descanso) baterDescanso(t);
    else if (t?.cron) baterCronometro(t);
  }, 100);
}
function baterDescanso(t) {
  const falta = (t.descanso.fim - Date.now()) / 1000;
  if (falta > 0) { if (visor) visor.textContent = relogio(falta); return; }
  t.descanso = null;
  guardar();
  if (falta > -10) sinalFinal();
  if (!ecraAtual) avisar('Descanso terminado');
  redesenhar();
}
function baterCronometro(t) {
  const seg = (Date.now() - t.cron) / 1000;
  const s = serieDe(t, passoAtual(t));
  if (visor) visor.textContent = seg < 0 ? String(Math.ceil(-seg)) : tempoSkill(seg);
  // Sinais: contagem 3, 2, 1, início, e quando se chega ao tempo planeado.
  let sinal = null;
  if (seg < 0) sinal = seg > -3 ? Math.ceil(-seg) : null;
  else if (seg < 1) sinal = 'inicio';
  else if (!s.falha && seg >= s.alvo && seg < s.alvo + 1) sinal = 'alvo';
  if (sinal === null || sinal === ultimoSinal) return;
  ultimoSinal = sinal;
  if (typeof sinal === 'number') sinalCurto(); else sinalFinal();
}

/* ---------- Modelos ---------- */

function mostrarModelos(ecra) {
  const modelos = [...estado.modelos].sort((a, b) => b.usado - a.usado);
  const resumo = (m) => {
    const todos = m.blocos.flatMap((b) => b.exercicios);
    const series = todos.reduce((s, e) => s + e.series.length, 0);
    return `${todos.length} exercício${todos.length === 1 ? '' : 's'}, ${series} série${series === 1 ? '' : 's'}`;
  };
  ecra.replaceChildren(
    h('header', {}, h('h1', {}, 'Treinos')),
    ...modelos.map((m) => h('section', { classe: 'cartao modelo' },
      h('div', {}, h('h2', {}, m.nome), h('p', { classe: 'suave' }, resumo(m))),
      h('div', { classe: 'modelo-botoes' },
        h('button', {
          type: 'button', classe: 'botao principal', 'aria-label': `Começar ${m.nome}`, onclick: () => comecar(m),
        }, 'Começar'),
        h('button', {
          type: 'button', classe: 'botao', 'aria-label': `Editar ${m.nome}`,
          onclick: () => { estado.edicao = JSON.parse(JSON.stringify(m)); guardar(); redesenhar(); },
        }, 'Editar')))),
    modelos.length ? '' : h('p', { classe: 'suave' }, 'Ainda não tens modelos. Cria o teu primeiro treino.'),
    h('button', {
      type: 'button', classe: 'botao grande',
      onclick: () => { estado.edicao = modeloVazio(); guardar(); redesenhar(); },
    }, 'Criar treino'),
    h('button', {
      type: 'button', classe: 'botao', onclick: () => { verExercicios = true; redesenhar(); },
    }, 'Exercícios e percentagens'));
}

async function pedirPeso() {
  let kg = 0;
  const erro = h('p', { classe: 'erro', role: 'alert' });
  const r = await janela('Quanto pesas hoje?', h('div', {},
    h('p', {}, 'Serve para calcular o peso total levantado. Fica no separador Peso.'),
    contador({
      rotulo: 'O teu peso em kg', valor: 0, decimal: true, casas: 1,
      aoMudar: (n) => { kg = n; erro.textContent = ''; },
    }), erro), [
    {
      rotulo: 'Guardar e começar', valor: true, classe: 'principal',
      validar: () => {
        if (kg >= PESO_MIN && kg <= PESO_MAX) return true;
        erro.textContent = `Escreve um peso entre ${PESO_MIN} e ${PESO_MAX} kg.`;
        return false;
      },
    },
    { rotulo: 'Agora não', valor: false },
  ]);
  if (r) estado.pesos[hoje()] = kg;
  return r !== null;
}

async function comecar(modelo) {
  if (toqueDuplo()) return;
  prepararSom();
  const usaCorpo = modelo.blocos.some((b) => b.exercicios.some((e) =>
    e.medida === 'reps' && exercicio(e.ex).tipo === 'corpo'));
  if (usaCorpo && !Object.keys(estado.pesos).length && !await pedirPeso()) return;
  const guardado = estado.modelos.find((m) => m.id === modelo.id);
  if (guardado) guardado.usado = Date.now();
  estado.treino = criarTreino(modelo);
  if (estado.edicao === modelo) {
    estado.edicao = null;
    // Com alterações por guardar, no fim do treino pode ficar como modelo.
    if (!guardado || JSON.stringify({ ...guardado, usado: modelo.usado }) !== JSON.stringify(modelo)) {
      estado.treino.modelo = null;
    }
  }
  guardar();
  redesenhar();
}

/* ---------- Treino em curso ---------- */

function cabecalho(t) {
  const todos = t.blocos.flatMap((b) => b.exercicios.flatMap((e) => e.series));
  const total = textoTotal(totalTreino(itensFeitos(t), t.dia));
  return h('header', {},
    h('div', {}, h('h1', { classe: 'nome-treino' }, t.nome),
      h('p', { classe: 'suave' }, `Série ${todos.length - pendentes(t).length + 1} de ${todos.length}`
        + (total ? `, ${total}` : ''))),
    h('button', { type: 'button', classe: 'botao pequeno', onclick: terminar }, 'Terminar'));
}

const curto = (item, v) => (item.medida === 'seg' ? `${formatarNumero(Math.floor(v))}s` : String(v));

// As séries do exercício ou grupo atual, uma linha por exercício.
function progresso(t, p) {
  return h('div', { classe: 'progresso' }, t.blocos[p.b].exercicios.map((e, i) => h('div', {},
    h('span', {}, e.nome),
    h('span', { classe: 'blocos' }, e.series.map((s, k) => h('span', {
      classe: s.feito !== undefined ? 'feito' : s.saltada ? 'saltada' : i === p.i && k === p.k ? 'atual' : '',
    }, s.feito !== undefined ? curto(e, s.feito) : s.saltada ? '–' : s.falha ? 'F' : curto(e, s.alvo)))))));
}

const botaoCorrigir = (t) => h('button', {
  type: 'button', classe: 'botao', disabled: !t.ordem.length,
  onclick: () => {
    if (toqueDuplo()) return;
    desfazer(t);
    guardar();
    redesenhar();
  },
}, 'Corrigir anterior');

async function mudarPeso(t, p) {
  const item = itemDe(t, p);
  const def = { ...item, elastico: exercicio(item.ex).elastico };
  const escolha = await escolherPeso(def, serieDe(t, p));
  if (!escolha || estado.treino !== t) return false;
  aplicarPeso(t.blocos, { item, k: p.k }, escolha, (s) => s.feito === undefined && !s.saltada);
  guardar();
  if (ecraAtual) mostrar(ecraAtual);
  return true;
}

function mostrarSerie(ecra, t) {
  const p = passoAtual(t);
  const item = itemDe(t, p);
  const s = serieDe(t, p);
  const def = { ...item, elastico: exercicio(item.ex).elastico };
  const seg = item.medida === 'seg';
  if (seg && t.cron) { mostrarCronometro(ecra, t, p, item, s); return; }

  const anterior = s.falha ? ultimaFalha(item.ex, item.medida, p.k) : null;
  const escrever = (v) => (seg ? tempoSkill(v) : String(v));
  const registo = h('button', {
    type: 'button', classe: `botao grande ${seg ? '' : 'principal'}`, onclick: () => registarAtual(t, p, def),
  });
  const rotular = () => {
    registo.disabled = t.valor === null;
    registo.textContent = t.valor === null ? (seg ? 'Ou escreve o tempo' : 'Indica as reps que fizeste') : `Registar ${escrever(t.valor)}`;
  };
  rotular();
  const seguinte = pendentes(t)[1];
  const semParar = t.blocos[p.b].seguido && seguinte && seguinte.b === p.b && seguinte.k === p.k;

  ecra.replaceChildren(
    cabecalho(t), progresso(t, p),
    h('div', { classe: 'centro' },
      h('h2', { classe: 'variante' }, item.nome),
      s.falha ? h('p', { classe: 'ate-falha' }, 'Até à falha') : '',
      semParar ? h('p', { classe: 'suave' }, `Logo a seguir: ${itemDe(t, seguinte).nome}`) : ''),
    seg ? h('button', {
      type: 'button', classe: 'cronometro baixo',
      onclick: () => {
        if (toqueDuplo()) return;
        prepararSom();
        ultimoSinal = null;
        t.cron = Date.now() + (estado.config.preparacao ? PREPARACAO * 1000 : 0);
        guardar();
        redesenhar();
      },
    }, h('span', { classe: 'cronometro-tempo' }, s.falha ? 'máx.' : tempoSkill(s.alvo)),
    h('span', { classe: 'cronometro-acao' }, 'Tocar para começar')) : '',
    anterior ? h('button', {
      type: 'button', classe: 'botao',
      onclick: () => { t.valor = anterior.valor; guardar(); mostrar(ecra); },
    }, `Última vez: ${escrever(anterior.valor)}. Fiz o mesmo`) : '',
    contador({
      rotulo: seg ? 'Segundos' : 'Repetições', valor: t.valor, max: seg ? 3600 : 999, decimal: seg, casas: 1,
      vazio: s.falha, inicial: anterior?.valor ?? s.alvo,
      aoMudar: (n) => { t.valor = n; guardar(); rotular(); },
    }),
    registo,
    h('button', { type: 'button', classe: 'botao linha', onclick: () => mudarPeso(t, p) },
      h('span', {}, 'Peso'), h('strong', {}, textoBotaoPeso(def, s))),
    h('div', { classe: 'par' },
      h('button', {
        type: 'button', classe: 'botao', onclick: () => { acrescentarSerie(t); guardar(); mostrar(ecra); },
      }, '+ Série'),
      h('button', {
        type: 'button', classe: 'botao',
        onclick: () => {
          if (toqueDuplo()) return;
          if (saltarExercicio(t)) { guardar(); redesenhar(); } else concluir();
        },
      }, 'Saltar exercício')),
    botaoCorrigir(t),
    h('details', {}, h('summary', {}, 'Mudar descanso'), h('div', { classe: 'pilha' },
      escolhaDescanso('Entre exercícios', t.descExercicio, (n) => { t.descExercicio = n; guardar(); }),
      escolhaDescanso('Entre séries', t.descSerie, (n) => { t.descSerie = n; guardar(); }))));
}

function mostrarCronometro(ecra, t, p, item, s) {
  const agora = (Date.now() - t.cron) / 1000;
  visor = h('span', { classe: 'cronometro-tempo' }, agora < 0 ? String(Math.ceil(-agora)) : tempoSkill(agora));
  ecra.replaceChildren(
    cabecalho(t), progresso(t, p),
    h('h2', { classe: 'variante' }, item.nome),
    h('button', {
      type: 'button', classe: 'cronometro contar',
      onclick: () => {
        if (toqueDuplo()) return;
        const seg = Math.floor((Date.now() - t.cron) / 100) / 10;
        t.cron = null;
        if (seg >= 1) { fechar(t, Math.min(3600, seg)); return; }
        avisar('Menos de 1 segundo: não foi registado');
        guardar();
        redesenhar();
      },
    }, visor, h('span', { classe: 'cronometro-acao' },
      s.falha ? 'Tocar para parar e registar' : `Objetivo ${tempoSkill(s.alvo)}. Tocar para parar e registar`)));
}

function mostrarDescanso(ecra, t) {
  const p = passoAtual(t);
  const s = serieDe(t, p);
  const item = itemDe(t, p);
  visor = h('div', { classe: 'visor', role: 'timer' }, relogio((t.descanso.fim - Date.now()) / 1000));
  ecra.replaceChildren(
    cabecalho(t), progresso(t, p),
    h('h2', { classe: 'variante' }, 'Descanso'),
    visor,
    h('p', { classe: 'suave centro' }, `A seguir: ${item.nome}${s.falha ? ', até à falha' : ''}`),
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
    botaoCorrigir(t));
}

async function registarAtual(t, p, def) {
  if (toqueDuplo() || t.valor === null) return;
  prepararSom();
  // Sem os kg do elástico, o total ficaria errado.
  if (def.elastico && !serieDe(t, p).elastico) {
    const { valor } = t;
    if (!await mudarPeso(t, p)) return;
    t.valor = valor;
  }
  fechar(t, t.valor);
}
function fechar(t, valor) {
  navigator.vibrate?.(30);
  if (!registarSerie(t, valor)) { concluir(); return; }
  guardar();
  redesenhar();
}

async function concluir() {
  const t = estado.treino;
  const itens = itensFeitos(t);
  estado.treino = null;
  if (!itens.length) { guardar(); redesenhar(); return; }
  registar({ tipo: 'treino', ts: t.ts, dia: t.dia, nome: t.nome, itens });
  redesenhar();
  const total = textoTotal(totalTreino(itens, t.dia));
  const r = await janela('Treino guardado', h('div', {},
    total ? h('p', { classe: 'total-treino' }, h('strong', {}, total), 'Peso total levantado') : null,
    itens.map((i) => linhaExercicio(i, t.dia))), [
    { rotulo: 'Fechar', valor: null, classe: 'principal' },
    ...(t.modelo === null ? [{ rotulo: 'Guardar como modelo', valor: 'modelo' }] : []),
  ]);
  if (r !== 'modelo') return;
  estado.modelos.push({
    id: novoId('modelo-'), nome: t.nome, descExercicio: t.descExercicio, descSerie: t.descSerie,
    usado: Date.now(), blocos: blocosParaModelo(t),
  });
  guardar();
  avisar(`Modelo guardado: ${t.nome}`);
  redesenhar();
}

async function terminar() {
  const t = estado.treino;
  const feitas = itensFeitos(t).reduce((s, i) => s + i.series.length, 0);
  const r = await janela('Terminar o treino?',
    h('p', {}, feitas === 1 ? 'Fizeste 1 série.' : `Fizeste ${feitas} séries.`), [
      { rotulo: 'Continuar a treinar', valor: null, classe: 'principal' },
      ...(feitas ? [{ rotulo: 'Terminar e guardar', valor: 'guardar' }] : []),
      { rotulo: 'Descartar treino', valor: 'descartar', classe: 'perigo' },
    ]);
  if (!estado.treino) return;
  if (r === 'guardar') concluir();
  if (r === 'descartar') { estado.treino = null; guardar(); redesenhar(); }
}
