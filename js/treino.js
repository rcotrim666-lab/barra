// Regras do treino em curso: ordem das séries, descansos, desfazer.
// Não mexe no ecrã nem grava: isso fica no volume.js.
import { exercicio, hoje } from './dados.js';

const copia = (v) => JSON.parse(JSON.stringify(v));

export function criarTreino(modelo) {
  const t = {
    ts: Date.now(),
    dia: hoje(),
    nome: modelo.nome.trim() || nomeAutomatico(modelo.blocos),
    modelo: modelo.id,
    descExercicio: modelo.descExercicio,
    descSerie: modelo.descSerie,
    // Nome, tipo e percentagem ficam gravados no treino: mudá-los
    // mais tarde não altera o histórico.
    blocos: modelo.blocos.map((b) => ({
      seguido: b.seguido,
      exercicios: b.exercicios.map((e) => {
        const { nome, tipo, pct } = exercicio(e.ex);
        return { ex: e.ex, nome, tipo, pct, medida: e.medida, series: copia(e.series) };
      }),
    })),
    ordem: [],
    valor: null,
    descanso: null,
    cron: null,
  };
  prepararValor(t);
  return t;
}

export function nomeAutomatico(blocos) {
  const nomes = blocos.flatMap((b) => b.exercicios.map((e) => exercicio(e.ex).nome));
  return nomes.slice(0, 2).join(' + ') + (nomes.length > 2 ? ` + ${nomes.length - 2}` : '') || 'Treino';
}

// Dentro de um grupo faz-se uma série de cada exercício por volta.
export function passos(t) {
  const lista = [];
  t.blocos.forEach((bloco, b) => {
    const voltas = Math.max(...bloco.exercicios.map((e) => e.series.length));
    for (let k = 0; k < voltas; k++) {
      bloco.exercicios.forEach((e, i) => { if (e.series[k]) lista.push({ b, i, k }); });
    }
  });
  return lista;
}
export const itemDe = (t, p) => t.blocos[p.b].exercicios[p.i];
export const serieDe = (t, p) => itemDe(t, p).series[p.k];
const pendente = (s) => s.feito === undefined && !s.saltada;
export const pendentes = (t) => passos(t).filter((p) => pendente(serieDe(t, p)));
export const passoAtual = (t) => pendentes(t)[0] ?? null;

// Numa série até à falha não se parte de um valor: tem de ser confirmado.
export function prepararValor(t) {
  const p = passoAtual(t);
  const s = p && serieDe(t, p);
  t.valor = !s || s.falha ? null : s.alvo;
}

function descansoEntre(t, a, b) {
  if (a.b !== b.b) return t.descExercicio;
  if (a.k !== b.k) return t.descSerie;
  return t.blocos[a.b].seguido ? 0 : t.descExercicio;
}

// Regista a série atual. Devolve false quando o treino acabou.
export function registarSerie(t, valor) {
  const p = passoAtual(t);
  serieDe(t, p).feito = valor;
  t.ordem.push(p);
  t.cron = null;
  const seguinte = passoAtual(t);
  if (!seguinte) return false;
  const segundos = descansoEntre(t, p, seguinte);
  t.descanso = segundos ? { fim: Date.now() + segundos * 1000 } : null;
  prepararValor(t);
  return true;
}

export function saltarExercicio(t) {
  const p = passoAtual(t);
  const { series } = itemDe(t, p);
  const saltar = series.map((_, k) => k).filter((k) => pendente(series[k]));
  saltar.forEach((k) => { series[k].saltada = true; });
  t.ordem.push({ b: p.b, i: p.i, saltar });
  t.cron = null;
  prepararValor(t);
  return !!passoAtual(t);
}

export function desfazer(t) {
  const u = t.ordem.pop();
  if (!u) return;
  const { series } = t.blocos[u.b].exercicios[u.i];
  t.descanso = null;
  t.cron = null;
  if (u.saltar) {
    u.saltar.forEach((k) => { delete series[k].saltada; });
    prepararValor(t);
  } else {
    t.valor = series[u.k].feito;
    delete series[u.k].feito;
  }
}

export function acrescentarSerie(t) {
  const p = passoAtual(t);
  const { alvo, falha, extra, elastico } = serieDe(t, p);
  itemDe(t, p).series.push({ alvo, falha, extra: { ...extra }, elastico });
}

// Só o que foi mesmo feito, no formato em que fica no histórico.
export function itensFeitos(t) {
  return t.blocos.flatMap((b) => b.exercicios.map((e) => ({
    ex: e.ex, nome: e.nome, tipo: e.tipo, medida: e.medida, pct: e.pct,
    seguido: b.seguido && b.exercicios.length > 1,
    series: e.series.filter((s) => s.feito !== undefined)
      .map((s) => ({ valor: s.feito, falha: s.falha, extra: { ...s.extra }, elastico: s.elastico })),
  }))).filter((e) => e.series.length);
}

// Transforma o treino em blocos de modelo, com as séries planeadas.
export function blocosParaModelo(t) {
  return t.blocos.map((b) => ({
    seguido: b.seguido,
    exercicios: b.exercicios.map((e) => ({
      ex: e.ex, medida: e.medida,
      series: e.series.map(({ alvo, falha, extra, elastico }) => ({ alvo, falha, extra: { ...extra }, elastico })),
    })),
  }));
}
