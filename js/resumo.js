// Resumo de repetições por exercício, juntando GTG e Volume.
import { estado, exercicio, diaDe } from './dados.js';
import { CATALOGO, GTG_NO_CATALOGO } from './exercicios.js';
import { lerTreinoFeito } from './carga.js';
import { h, opcoes } from './ui.js';

const FILTROS = [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['tudo', 'Tudo']];
let filtro = 'semana';

const numero = (n) => n.toLocaleString('pt-PT');
const maiuscula = (s) => s[0].toUpperCase() + s.slice(1);
const data = (dia, formato) => new Date(dia + 'T12:00:00').toLocaleDateString('pt-PT', formato);

// Primeiro e último dia do período. As datas são texto AAAA-MM-DD,
// por isso comparam-se diretamente.
export function intervalo(tipo, dia, mes) {
  if (tipo === 'dia') return { de: dia, ate: dia };
  if (tipo === 'semana') {
    const d = new Date(dia + 'T12:00:00');
    const segunda = d.getDate() - ((d.getDay() + 6) % 7);
    return {
      de: diaDe(new Date(d.getFullYear(), d.getMonth(), segunda)),
      ate: diaDe(new Date(d.getFullYear(), d.getMonth(), segunda + 6)),
    };
  }
  if (tipo === 'mes') {
    return { de: diaDe(mes), ate: diaDe(new Date(mes.getFullYear(), mes.getMonth() + 1, 0)) };
  }
  return { de: '', ate: '9999-12-31' };
}

function textoIntervalo(tipo, { de, ate }) {
  const diaMes = { day: 'numeric', month: 'long' };
  if (tipo === 'dia') return maiuscula(data(de, { weekday: 'long', ...diaMes }));
  if (tipo === 'semana') return `${data(de, diaMes)} a ${data(ate, { ...diaMes, year: 'numeric' })}`;
  if (tipo === 'mes') return maiuscula(data(de, { month: 'long', year: 'numeric' }));
  return 'Desde o primeiro registo';
}

// Devolve [{ id, nome, gtg, volume }], do maior total para o menor.
export function repsPorExercicio({ de, ate }) {
  const linhas = new Map();
  const somar = (id, nome, origem, reps) => {
    if (!reps) return;
    if (!linhas.has(id)) linhas.set(id, { id, nome, gtg: 0, volume: 0 });
    linhas.get(id)[origem] += reps;
  };
  for (const r of estado.registos) {
    if (r.dia < de || r.dia > ate) continue;
    if (r.tipo === 'gtg') {
      const id = GTG_NO_CATALOGO[r.exercicio];
      somar(id, CATALOGO[id].nome, 'gtg', r.qtd);
    } else if (r.tipo === 'treino' || r.tipo === 'volume') {
      for (const item of lerTreinoFeito(r).itens) {
        if (item.medida !== 'reps') continue;
        // Um exercício meu já apagado mantém o nome gravado no treino.
        const nome = exercicio(item.ex).nome ?? item.nome;
        somar(item.ex, nome, 'volume', item.series.reduce((s, x) => s + x.valor, 0));
      }
    }
  }
  return [...linhas.values()].sort((a, b) =>
    (b.gtg + b.volume) - (a.gtg + a.volume) || a.nome.localeCompare(b.nome, 'pt'));
}

const origens = (l) => `GTG ${numero(l.gtg)}, Volume ${numero(l.volume)}`;

export function resumoReps(dia, mes, redesenhar) {
  const periodo = intervalo(filtro, dia, mes);
  const linhas = repsPorExercicio(periodo);
  const total = linhas.reduce((t, l) => ({ gtg: t.gtg + l.gtg, volume: t.volume + l.volume }), { gtg: 0, volume: 0 });
  return h('section', { classe: 'resumo' },
    h('h2', {}, 'Repetições'),
    opcoes(FILTROS, filtro, 'Período do resumo', (f) => { filtro = f; redesenhar(); }),
    h('p', { classe: 'suave' }, textoIntervalo(filtro, periodo)),
    linhas.length ? [
      h('p', { classe: 'resumo-total' }, h('strong', {}, `${numero(total.gtg + total.volume)} reps`), origens(total)),
      h('ul', { classe: 'resumo-lista' }, linhas.map((l) => h('li', { 'data-reps': l.id },
        h('div', {}, l.nome, h('small', {}, origens(l))),
        h('strong', {}, numero(l.gtg + l.volume))))),
    ] : h('p', { classe: 'suave' }, 'Sem repetições neste período.'));
}
