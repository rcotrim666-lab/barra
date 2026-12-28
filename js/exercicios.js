// Lista de exercícios incluídos e conversão do treino de volume antigo.
// Este módulo só tem dados: não lê nem grava nada.

// tipo:   corpo = conta peso corporal x percentagem + extra
//         carga = conta só o peso usado
//         nada  = não entra no peso total
// medida: reps ou seg (a habitual; pode mudar-se em cada treino)
// skill:  o tempo também conta para o melhor tempo no separador Skills
const corpo = (nome, grupo, pct = 100, mais = {}) => ({ nome, grupo, tipo: 'corpo', medida: 'reps', pct, ...mais });
const carga = (nome, grupo) => ({ nome, grupo, tipo: 'carga', medida: 'reps', pct: 0 });
const nada = (nome, grupo, medida, mais = {}) => ({ nome, grupo, tipo: 'nada', medida, pct: 0, ...mais });

export const CATALOGO = {
  'pullup': corpo('Pull-ups', 'Puxar'),
  'pullup-wide': corpo('Pull-ups wide', 'Puxar'),
  'pullup-close': corpo('Pull-ups close', 'Puxar'),
  'chinup': corpo('Chin-ups', 'Puxar'),
  'chinup-wide': corpo('Chin-ups wide', 'Puxar'),
  'chinup-close': corpo('Chin-ups close', 'Puxar'),
  'pullup-aneis': corpo('Pull-ups neutros nos anéis', 'Puxar'),
  'muscleup': corpo('Muscle-ups', 'Puxar'),
  'muscleup-elastico': corpo('Muscle-ups com elástico', 'Puxar', 100, { elastico: true }),
  'row-pronado': corpo('Australian rows pronado', 'Puxar', 60),
  'row-supinado': corpo('Australian rows supinado (bíceps)', 'Puxar', 60),
  'row-neutro': corpo('Australian rows neutro', 'Puxar', 60),
  'dips-barra': corpo('Dips na barra', 'Empurrar'),
  'dips-aneis': corpo('Dips nos anéis', 'Empurrar'),
  'pushup': corpo('Push-ups', 'Empurrar', 65),
  'pushup-diamond': corpo('Push-ups diamond', 'Empurrar', 65),
  'pushup-pike': corpo('Push-ups pike', 'Empurrar', 70),
  'wrist-curl': carga('Wrist curl', 'Braços e antebraços'),
  'wrist-curl-inverso': carga('Reverse wrist curl', 'Braços e antebraços'),
  'biceps-curl': carga('Bíceps curl', 'Braços e antebraços'),
  'hammer-curl': carga('Hammer curl', 'Braços e antebraços'),
  'triceps': carga('Extensão de tríceps', 'Braços e antebraços'),
  'dead-hang': nada('Dead hang', 'Braços e antebraços', 'seg'),
  'leg-raise': nada('Leg raise', 'Abs', 'reps'),
  'knee-raise': nada('Knee raise suspenso', 'Abs', 'reps'),
  'hollow-hold': nada('Hollow hold', 'Abs', 'seg'),
  'prancha': nada('Prancha', 'Abs', 'seg'),
  'lsit': nada('L-sit', 'Abs', 'seg', { skill: 'lsit' }),
  'agachamento': corpo('Agachamento', 'Pernas', 90),
  'agachamento-salto': corpo('Agachamento com salto', 'Pernas', 90),
  'bulgaro': corpo('Agachamento búlgaro', 'Pernas', 80),
  'fl-tuck': nada('Front lever tuck', 'Skills', 'seg', { skill: 'fltuck' }),
  'fl-adv-tuck': nada('Front lever advanced tuck', 'Skills', 'seg', { skill: 'fladvtuck' }),
  'pino': nada('Pino', 'Skills', 'seg', { skill: 'pino' }),
  'human-flag': nada('Human flag', 'Skills', 'seg', { skill: 'humanflag' }),
};
export const GRUPO_MEUS = 'Os meus';
export const GRUPOS = [GRUPO_MEUS, 'Puxar', 'Empurrar', 'Braços e antebraços', 'Abs', 'Pernas', 'Skills'];
export const TIPOS = { corpo: 'Peso corporal', carga: 'Só o peso usado', nada: 'Não conta' };
export const MEDIDAS = { reps: 'Reps', seg: 'Segundos' };
export const EXTRAS = { nenhum: 'Sem peso', mochila: 'Mochila', colete: 'Colete', haltere: 'Haltere' };

// Exercícios do separador GTG e a que exercício da lista correspondem.
export const GTG_NO_CATALOGO = {
  pullups: 'pullup', chinups: 'chinup', muscleups: 'muscleup', flexoes: 'pushup', dips: 'dips-barra',
};

export const skillDe = (ex) => (Object.hasOwn(CATALOGO, ex) ? CATALOGO[ex].skill : undefined);

export const novaSerie = (medida) => ({
  alvo: medida === 'seg' ? 30 : 10, falha: false, extra: { tipo: 'nenhum', kg: 0 }, elastico: 0,
});

/* ---------- Treino de volume da primeira versão da app ---------- */

export const VARIANTES_ANTIGAS = ['pullup-wide', 'pullup', 'chinup-wide', 'chinup'];
export const SERIES_ANTIGAS = 5;
const N = VARIANTES_ANTIGAS.length;

export function modeloPadrao(descSerie = 90, extra = { tipo: 'nenhum', kg: 0 }) {
  return {
    id: 'padrao',
    nome: '5 séries de pull-ups',
    descExercicio: 30,
    descSerie,
    usado: 0,
    blocos: [{
      seguido: false,
      exercicios: VARIANTES_ANTIGAS.map((ex) => ({
        ex,
        medida: 'reps',
        series: Array.from({ length: SERIES_ANTIGAS }, () => ({ ...novaSerie('reps'), extra: { ...extra } })),
      })),
    }],
  };
}

const comNome = (ex) => ({ ex, nome: CATALOGO[ex].nome, tipo: 'corpo', medida: 'reps', pct: 100 });

// Lê um registo antigo ("feitas") no formato atual, sem o alterar.
export function itensAntigos(feitas) {
  return VARIANTES_ANTIGAS.map((ex, i) => ({
    ...comNome(ex),
    seguido: false,
    series: feitas.filter((_, n) => n % N === i)
      .map((f) => ({ valor: f.reps, falha: false, extra: f.lastro, elastico: 0 })),
  })).filter((item) => item.series.length);
}

// Continua no formato atual um treino que ficou a meio na versão antiga.
export function treinoAntigo(t, descSerie) {
  const modelo = modeloPadrao(descSerie, t.lastro);
  const blocos = modelo.blocos.map((b) => ({
    ...b, exercicios: b.exercicios.map((e) => ({ ...comNome(e.ex), series: e.series })),
  }));
  t.feitas.forEach((f, n) => {
    const serie = blocos[0].exercicios[n % N].series[Math.floor(n / N)];
    serie.feito = f.reps;
    serie.extra = { ...f.lastro };
  });
  return {
    ts: t.ts, dia: t.dia, nome: modelo.nome, modelo: modelo.id,
    descExercicio: modelo.descExercicio, descSerie, blocos,
    ordem: t.feitas.map((_, n) => ({ b: 0, i: n % N, k: Math.floor(n / N) })),
    valor: t.reps, descanso: t.descanso, cron: null,
  };
}
