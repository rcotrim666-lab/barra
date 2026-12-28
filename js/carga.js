// Peso total levantado e textos do histórico.
import { estado } from './dados.js';
import { EXTRAS, itensAntigos } from './exercicios.js';
import { formatarNumero } from './ui.js';
import { tempoSkill } from './temporizador.js';

// Peso desse dia; senão, o último antes. Só se não houver nenhum antes
// é que serve o primeiro registado depois, assinalado como aproximação.
export function pesoCorporal(dia) {
  const dias = Object.keys(estado.pesos).sort();
  const antes = dias.filter((d) => d <= dia).at(-1);
  if (antes) return { kg: estado.pesos[antes], aprox: false };
  return dias.length ? { kg: estado.pesos[dias[0]], aprox: true } : null;
}

// null = o exercício não entra no total.
export function totalItem(item, dia) {
  if (item.tipo === 'nada' || item.medida === 'seg') return null;
  if (item.tipo === 'carga') {
    return { kg: item.series.reduce((s, x) => s + x.extra.kg * x.valor, 0), aprox: false, falta: false };
  }
  const corpo = pesoCorporal(dia);
  if (!corpo) return { kg: 0, aprox: false, falta: true };
  const base = (corpo.kg * item.pct) / 100;
  return {
    kg: item.series.reduce((s, x) => s + Math.max(0, base + x.extra.kg - x.elastico) * x.valor, 0),
    aprox: corpo.aprox || item.pct !== 100 || item.series.some((x) => x.elastico > 0),
    falta: false,
  };
}
export function totalTreino(itens, dia) {
  const totais = itens.map((i) => totalItem(i, dia)).filter(Boolean);
  if (!totais.length) return null;
  return {
    kg: totais.reduce((s, t) => s + t.kg, 0),
    aprox: totais.some((t) => t.aprox),
    falta: totais.some((t) => t.falta),
  };
}
export function textoTotal(t) {
  if (!t) return '';
  if (t.falta) return 'falta o teu peso';
  return `${t.aprox ? '≈ ' : ''}${Math.round(t.kg).toLocaleString('pt-PT')} kg`;
}

export function textoPeso({ extra, elastico }) {
  const partes = [];
  if (extra.kg) partes.push(`${EXTRAS[extra.tipo].toLowerCase()} ${formatarNumero(extra.kg)} kg`);
  if (elastico) partes.push(`elástico −${formatarNumero(elastico)} kg`);
  return partes.join(', ');
}

// "10 · 9 · 8 falha (mochila 7,5 kg)"
export function textoSeries(item) {
  const valor = (s) => (item.medida === 'seg' ? tempoSkill(s.valor) : String(s.valor)) + (s.falha ? ' falha' : '');
  const pesos = item.series.map(textoPeso);
  if (pesos.every((p) => p === pesos[0])) {
    return item.series.map(valor).join(' · ') + (pesos[0] ? ` (${pesos[0]})` : '');
  }
  return item.series.map((s, i) => valor(s) + (pesos[i] ? ` (${pesos[i]})` : '')).join(' · ');
}

// Junta os treinos novos e os da primeira versão da app.
export function lerTreinoFeito(r) {
  return r.tipo === 'volume'
    ? { nome: 'Treino de volume', itens: itensAntigos(r.feitas) }
    : { nome: r.nome, itens: r.itens };
}

// Resultado anterior de uma série até à falha, de preferência na mesma posição.
export function ultimaFalha(ex, medida, k) {
  const treinos = estado.registos.filter((r) => r.tipo === 'treino').sort((a, b) => b.ts - a.ts);
  for (const r of treinos) {
    for (const item of r.itens) {
      if (item.ex !== ex || item.medida !== medida) continue;
      const s = item.series[k]?.falha ? item.series[k] : item.series.filter((x) => x.falha).at(-1);
      if (s) return { valor: s.valor, dia: r.dia };
    }
  }
  return null;
}
