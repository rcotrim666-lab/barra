// Guarda tudo no telemóvel (localStorage), numa única chave.
import {
  CATALOGO, EXTRAS, TIPOS, MEDIDAS, GRUPO_MEUS, SERIES_ANTIGAS, VARIANTES_ANTIGAS,
  modeloPadrao, treinoAntigo, skillDe,
} from './exercicios.js';

const CHAVE = 'barra-treino';
const VERSAO = 1;

export const EXERCICIOS = {
  pullups: { nome: 'Pull-ups', qtd: 2 },
  chinups: { nome: 'Chin-ups', qtd: 2 },
  muscleups: { nome: 'Muscle-ups', qtd: 1 },
  flexoes: { nome: 'Flexões', qtd: 30 },
  dips: { nome: 'Dips', qtd: 5 },
};
export const SKILLS = {
  lsit: 'L-sit',
  fltuck: 'Front lever tuck',
  fladvtuck: 'Front lever advanced tuck',
  pino: 'Pino',
  humanflag: 'Human flag',
};
export const PESO_MIN = 20;
export const PESO_MAX = 300;

function vazio() {
  return {
    app: CHAVE,
    versao: VERSAO,
    config: {
      gtg: Object.fromEntries(Object.entries(EXERCICIOS).map(([id, e]) => [id, e.qtd])),
      preparacao: true,
    },
    registos: [],
    pesos: {}, // { 'AAAA-MM-DD': kg }, um valor por dia
    modelos: [modeloPadrao()],
    exercicios: {},   // exercícios criados por mim: { id: { nome, tipo, medida, pct } }
    percentagens: {}, // percentagens mudadas por mim: { id: % }
    treino: null,     // treino em curso
    edicao: null,     // modelo a ser criado ou editado
  };
}

/* ---------- Validação (ao abrir e ao importar) ---------- */

const eObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const tem = (obj, chave) => typeof chave === 'string' && Object.hasOwn(obj, chave);
function exigir(condicao, motivo) {
  if (!condicao) throw new Error(motivo);
}
function numero(v, min, max, nome, inteiro = false) {
  exigir(typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
    && (!inteiro || Number.isInteger(v)), `${nome} inválido`);
  return v;
}
function lerDia(v) {
  exigir(typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
    && diaDe(new Date(v + 'T12:00:00')) === v, 'dia inválido');
  return v;
}
const lerTs = (v) => numero(v, 0, 8e15, 'data');
function lerId(v) {
  exigir(typeof v === 'string' && v.length > 0 && v.length < 100, 'identificador inválido');
  return v;
}
function texto(v, max, nome) {
  exigir(typeof v === 'string' && v.length <= max, `${nome} inválido`);
  return v;
}
function lista(v, min, max, nome) {
  exigir(Array.isArray(v) && v.length >= min && v.length <= max, `${nome} em falta ou a mais`);
  return v;
}
function lerExtra(v) {
  exigir(eObjeto(v) && tem(EXTRAS, v.tipo), 'peso extra inválido');
  return { tipo: v.tipo, kg: v.tipo === 'nenhum' ? 0 : numero(v.kg, 0, 300, 'peso extra') };
}
const lerElastico = (v) => numero(v, 0, 300, 'elástico');
const lerPct = (v) => numero(v, 0, 200, 'percentagem');
const lerDescanso = (v) => numero(v, 0, 600, 'descanso', true);
const lerValor = (v, medida, min = 0) => (medida === 'seg'
  ? numero(v, min, 3600, 'tempo') : numero(v, min, 999, 'repetições', true));
function lerMedida(v) {
  exigir(tem(MEDIDAS, v), 'medida inválida');
  return v;
}
function lerTipo(v) {
  exigir(tem(TIPOS, v), 'tipo de exercício inválido');
  return v;
}
function lerSerie(s, medida) {
  exigir(eObjeto(s), 'série inválida');
  return {
    alvo: lerValor(s.alvo, medida, 1), falha: s.falha === true,
    extra: lerExtra(s.extra), elastico: lerElastico(s.elastico),
  };
}
function lerExercicios(v) {
  exigir(eObjeto(v), 'exercícios inválidos');
  return Object.fromEntries(Object.entries(v).map(([id, e]) => {
    exigir(/^meu-[a-z0-9-]{1,60}$/.test(id) && eObjeto(e), 'exercício inválido');
    return [id, {
      nome: texto(e.nome, 60, 'nome'), tipo: lerTipo(e.tipo), medida: lerMedida(e.medida), pct: lerPct(e.pct),
    }];
  }));
}
function lerPercentagens(v) {
  exigir(eObjeto(v), 'percentagens inválidas');
  return Object.fromEntries(Object.entries(v).map(([id, pct]) => {
    exigir(tem(CATALOGO, id), 'exercício desconhecido');
    return [id, lerPct(pct)];
  }));
}
function lerModelo(m, meus, minBlocos = 1) {
  exigir(eObjeto(m), 'modelo inválido');
  return {
    id: lerId(m.id),
    nome: texto(m.nome, 80, 'nome'),
    descExercicio: lerDescanso(m.descExercicio),
    descSerie: lerDescanso(m.descSerie),
    usado: lerTs(m.usado),
    blocos: lista(m.blocos, minBlocos, 100, 'exercícios').map((b) => {
      exigir(eObjeto(b), 'grupo inválido');
      return {
        seguido: b.seguido === true,
        exercicios: lista(b.exercicios, 1, 50, 'exercícios').map((e) => {
          exigir(eObjeto(e) && (tem(CATALOGO, e.ex) || tem(meus, e.ex)), 'exercício desconhecido');
          const medida = lerMedida(e.medida);
          return { ex: e.ex, medida, series: lista(e.series, 1, 100, 'séries').map((s) => lerSerie(s, medida)) };
        }),
      };
    }),
  };
}
const lerCabecalho = (e) => {
  exigir(eObjeto(e), 'exercício inválido');
  return {
    ex: lerId(e.ex), nome: texto(e.nome, 60, 'nome'), tipo: lerTipo(e.tipo),
    medida: lerMedida(e.medida), pct: lerPct(e.pct),
  };
};
// Formato do treino de volume da primeira versão da app.
function lerFeitas(v) {
  return lista(v, 0, SERIES_ANTIGAS * VARIANTES_ANTIGAS.length, 'séries').map((f) => {
    exigir(eObjeto(f), 'série inválida');
    return { reps: numero(f.reps, 0, 999, 'repetições', true), lastro: lerExtra(f.lastro) };
  });
}
function lerRegisto(r) {
  exigir(eObjeto(r), 'registo inválido');
  const base = { id: lerId(r.id), tipo: r.tipo, ts: lerTs(r.ts), dia: lerDia(r.dia) };
  if (r.tipo === 'gtg') {
    exigir(tem(EXERCICIOS, r.exercicio), 'exercício desconhecido');
    return { ...base, exercicio: r.exercicio, qtd: numero(r.qtd, 1, 999, 'quantidade', true) };
  }
  if (r.tipo === 'volume') return { ...base, feitas: lerFeitas(r.feitas) };
  if (r.tipo === 'treino') {
    return {
      ...base,
      nome: texto(r.nome, 80, 'nome'),
      itens: lista(r.itens, 1, 1000, 'exercícios').map((e) => ({
        ...lerCabecalho(e),
        seguido: e.seguido === true,
        series: lista(e.series, 1, 200, 'séries').map((x) => {
          exigir(eObjeto(x), 'série inválida');
          return {
            valor: lerValor(x.valor, e.medida), falha: x.falha === true,
            extra: lerExtra(x.extra), elastico: lerElastico(x.elastico),
          };
        }),
      })),
    };
  }
  if (r.tipo === 'skill') {
    exigir(tem(SKILLS, r.skill), 'skill desconhecida');
    return { ...base, skill: r.skill, seg: numero(r.seg, 0, 86400, 'tempo') };
  }
  throw new Error('tipo de registo desconhecido');
}
const lerPausa = (d) => (d ? { fim: lerTs(d.fim) } : null);
function lerTreino(t, descSerie) {
  if (t === null || t === undefined) return null;
  exigir(eObjeto(t), 'treino em curso inválido');
  const base = { ts: lerTs(t.ts), dia: lerDia(t.dia) };
  if (Object.hasOwn(t, 'feitas')) {
    const feitas = lerFeitas(t.feitas);
    exigir(feitas.length < SERIES_ANTIGAS * VARIANTES_ANTIGAS.length, 'treino em curso inválido');
    return treinoAntigo({
      ...base, feitas, reps: numero(t.reps, 0, 999, 'repetições', true),
      lastro: lerExtra(t.lastro), descanso: lerPausa(t.descanso),
    }, descSerie);
  }
  let porFazer = 0;
  const blocos = lista(t.blocos, 1, 100, 'exercícios').map((b) => {
    exigir(eObjeto(b), 'grupo inválido');
    return {
      seguido: b.seguido === true,
      exercicios: lista(b.exercicios, 1, 50, 'exercícios').map((e) => ({
        ...lerCabecalho(e),
        series: lista(e.series, 1, 200, 'séries').map((x) => {
          const serie = lerSerie(x, e.medida);
          if (x.feito !== undefined) serie.feito = lerValor(x.feito, e.medida);
          else if (x.saltada === true) serie.saltada = true;
          else porFazer++;
          return serie;
        }),
      })),
    };
  });
  exigir(porFazer > 0, 'treino em curso inválido');
  const serie = (o, k) => blocos[o.b]?.exercicios[o.i]?.series[k];
  return {
    ...base,
    nome: texto(t.nome, 80, 'nome'),
    modelo: t.modelo === null ? null : lerId(t.modelo),
    descExercicio: lerDescanso(t.descExercicio),
    descSerie: lerDescanso(t.descSerie),
    blocos,
    ordem: lista(t.ordem, 0, 20000, 'séries').map((o) => {
      exigir(eObjeto(o), 'treino em curso inválido');
      if (o.saltar !== undefined) {
        exigir(Array.isArray(o.saltar) && o.saltar.every((k) => serie(o, k)?.saltada), 'treino em curso inválido');
        return { b: o.b, i: o.i, saltar: [...o.saltar] };
      }
      exigir(serie(o, o.k)?.feito !== undefined, 'treino em curso inválido');
      return { b: o.b, i: o.i, k: o.k };
    }),
    valor: t.valor === null ? null : numero(t.valor, 0, 3600, 'valor'),
    descanso: lerPausa(t.descanso),
    cron: t.cron === null ? null : lerTs(t.cron),
  };
}
function lerPesos(v) {
  exigir(eObjeto(v), 'pesos inválidos');
  return Object.fromEntries(Object.entries(v).map(([dia, kg]) =>
    [lerDia(dia), numero(kg, PESO_MIN, PESO_MAX, 'peso')]));
}
// Devolve uma cópia limpa, só com os campos conhecidos. Lança erro se algo falhar.
function validar(d) {
  exigir(eObjeto(d) && d.app === CHAVE, 'não é uma cópia desta app');
  exigir(d.versao === VERSAO, 'versão desconhecida');
  exigir(Array.isArray(d.registos), 'faltam os registos');
  exigir(eObjeto(d.config) && eObjeto(d.config.gtg), 'faltam as definições');
  const registos = d.registos.map(lerRegisto);
  exigir(new Set(registos.map((r) => r.id)).size === registos.length, 'registos repetidos');
  // As versões até à 2 não tinham modelos: o treino de volume era fixo.
  const antigo = !Object.hasOwn(d, 'modelos');
  const descSerie = antigo ? lerDescanso(d.config.descansoSerie) : 0;
  const exercicios = antigo ? {} : lerExercicios(d.exercicios);
  const modelos = antigo
    ? [modeloPadrao(descSerie, lerExtra(d.config.lastro))]
    : lista(d.modelos, 0, 500, 'modelos').map((m) => lerModelo(m, exercicios));
  exigir(new Set(modelos.map((m) => m.id)).size === modelos.length, 'modelos repetidos');
  return {
    app: CHAVE,
    versao: VERSAO,
    config: {
      // Um botão acrescentado depois (ex.: chin-ups) pode faltar em dados antigos.
      gtg: Object.fromEntries(Object.entries(EXERCICIOS).map(([id, e]) =>
        [id, tem(d.config.gtg, id) ? numero(d.config.gtg[id], 1, 999, 'quantidade', true) : e.qtd])),
      preparacao: d.config.preparacao === true,
    },
    registos,
    // Os dados anteriores à v2 da app não têm este campo.
    pesos: Object.hasOwn(d, 'pesos') ? lerPesos(d.pesos) : {},
    modelos,
    exercicios,
    percentagens: antigo ? {} : lerPercentagens(d.percentagens),
    treino: lerTreino(d.treino, descSerie),
    edicao: antigo || !d.edicao ? null : lerModelo(d.edicao, exercicios, 0),
  };
}

/* ---------- Estado ---------- */

export let estado = vazio();
let aoFalhar = () => {};

// Lê os dados guardados. Se estiverem estragados, guarda-os à parte
// em vez de os perder, e devolve false.
export function carregar() {
  const texto = localStorage.getItem(CHAVE);
  if (texto === null) { estado = vazio(); return true; }
  try {
    const dados = JSON.parse(texto);
    estado = validar(dados);
    // Antes de gravar no formato novo, fica uma cópia intacta do anterior.
    const copia = `${CHAVE}-antes-dos-modelos`;
    if (!Object.hasOwn(dados, 'modelos') && localStorage.getItem(copia) === null) {
      try { localStorage.setItem(copia, texto); } catch (erro) { console.error(erro); }
    }
    return true;
  } catch (erro) {
    console.error(erro);
    localStorage.setItem(`${CHAVE}-danificado-${Date.now()}`, texto);
    estado = vazio();
    return false;
  }
}
export function quandoFalharGravacao(fn) { aoFalhar = fn; }

export function guardar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(estado));
    return true;
  } catch (erro) {
    console.error(erro);
    aoFalhar();
    return false;
  }
}

// Outra janela da app alterou os dados.
export function quandoMudarFora(fn) {
  window.addEventListener('storage', (e) => {
    if (e.key === CHAVE || e.key === null) { carregar(); fn(); }
  });
}

/* ---------- Registos ---------- */

export function diaDe(data) {
  const dois = (n) => String(n).padStart(2, '0');
  return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}`;
}
export const hoje = () => diaDe(new Date());

// O dia fica guardado no registo: mudar de fuso horário não altera o calendário.
export const novoId = (prefixo = '') => `${prefixo}${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
export function registar(campos) {
  const agora = new Date();
  const registo = {
    id: novoId(),
    ts: agora.getTime(),
    dia: diaDe(agora),
    ...campos,
  };
  estado.registos.push(registo);
  guardar();
  return registo;
}
export function apagarRegisto(id) {
  estado.registos = estado.registos.filter((r) => r.id !== id);
  guardar();
}
export const registosDoDia = (dia) => estado.registos.filter((r) => r.dia === dia);

// Contam os tempos do separador Skills e os feitos num treino.
export function melhorTempo(skill) {
  let melhor = 0;
  for (const r of estado.registos) {
    if (r.tipo === 'skill' && r.skill === skill) melhor = Math.max(melhor, r.seg);
    if (r.tipo !== 'treino') continue;
    for (const item of r.itens) {
      if (item.medida !== 'seg' || skillDe(item.ex) !== skill) continue;
      melhor = Math.max(melhor, ...item.series.map((s) => s.valor));
    }
  }
  return melhor;
}

/* ---------- Exercícios ---------- */

export function exercicio(id) {
  if (Object.hasOwn(CATALOGO, id)) {
    return { ...CATALOGO[id], id, pct: estado.percentagens[id] ?? CATALOGO[id].pct };
  }
  return { ...estado.exercicios[id], id, grupo: GRUPO_MEUS, meu: true };
}
export const todosExercicios = () =>
  [...Object.keys(estado.exercicios), ...Object.keys(CATALOGO)].map(exercicio);

/* ---------- Cópia de segurança ---------- */

export const exportar = () => JSON.stringify(estado, null, 2);

export function lerCopia(texto) {
  let dados;
  try { dados = JSON.parse(texto); } catch { throw new Error('não é um ficheiro JSON'); }
  const novo = validar(dados);
  return {
    novo,
    temPesos: Object.hasOwn(dados, 'pesos'),
    temModelos: Object.hasOwn(dados, 'modelos'),
    gtgEmFalta: Object.keys(EXERCICIOS).filter((id) => !Object.hasOwn(dados.config.gtg, id)),
  };
}
// O que uma cópia antiga ainda não tinha fica como está, em vez de ser apagado.
export function substituir({ novo, temPesos, temModelos, gtgEmFalta }) {
  const anterior = estado;
  estado = { ...novo };
  for (const id of gtgEmFalta) estado.config.gtg[id] = anterior.config.gtg[id];
  if (!temPesos) estado.pesos = anterior.pesos;
  if (!temModelos) {
    for (const campo of ['modelos', 'exercicios', 'percentagens', 'edicao']) estado[campo] = anterior[campo];
  }
  if (guardar()) return true;
  estado = anterior;
  return false;
}
