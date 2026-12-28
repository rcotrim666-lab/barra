// Guarda tudo no telemóvel (localStorage), numa única chave.

const CHAVE = 'barra-treino';
const VERSAO = 1;

export const EXERCICIOS = {
  pullups: { nome: 'Pull-ups', qtd: 2 },
  muscleups: { nome: 'Muscle-ups', qtd: 1 },
  flexoes: { nome: 'Flexões', qtd: 30 },
  dips: { nome: 'Dips', qtd: 5 },
};
export const VARIANTES = ['Pull-ups wide', 'Pull-ups normais', 'Wide supinado', 'Supinado normal'];
export const SERIES = 5;
export const SKILLS = {
  lsit: 'L-sit',
  fltuck: 'Front lever tuck',
  fladvtuck: 'Front lever advanced tuck',
  pino: 'Pino',
  humanflag: 'Human flag',
};
export const LASTROS = { nenhum: 'Sem lastro', mochila: 'Mochila', colete: 'Colete' };
export const DESCANSOS_SERIE = [90, 105, 120];
export const PESO_MIN = 20;
export const PESO_MAX = 300;

function vazio() {
  return {
    app: CHAVE,
    versao: VERSAO,
    config: {
      gtg: Object.fromEntries(Object.entries(EXERCICIOS).map(([id, e]) => [id, e.qtd])),
      descansoSerie: 90,
      preparacao: true,
      lastro: { tipo: 'nenhum', kg: 0 },
    },
    registos: [],
    pesos: {}, // { 'AAAA-MM-DD': kg }, um valor por dia
    treino: null, // treino de volume em curso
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
function lerLastro(v) {
  exigir(eObjeto(v) && tem(LASTROS, v.tipo), 'lastro inválido');
  return { tipo: v.tipo, kg: v.tipo === 'nenhum' ? 0 : numero(v.kg, 0, 300, 'lastro') };
}
function lerFeitas(v) {
  exigir(Array.isArray(v) && v.length <= SERIES * VARIANTES.length, 'séries inválidas');
  return v.map((f) => {
    exigir(eObjeto(f), 'série inválida');
    return { reps: numero(f.reps, 0, 999, 'repetições', true), lastro: lerLastro(f.lastro) };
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
  if (r.tipo === 'skill') {
    exigir(tem(SKILLS, r.skill), 'skill desconhecida');
    return { ...base, skill: r.skill, seg: numero(r.seg, 0, 86400, 'tempo') };
  }
  throw new Error('tipo de registo desconhecido');
}
function lerTreino(t) {
  if (t === null || t === undefined) return null;
  exigir(eObjeto(t), 'treino em curso inválido');
  const feitas = lerFeitas(t.feitas);
  exigir(feitas.length < SERIES * VARIANTES.length, 'treino em curso inválido');
  return {
    ts: lerTs(t.ts),
    dia: lerDia(t.dia),
    feitas,
    reps: numero(t.reps, 0, 999, 'repetições', true),
    lastro: lerLastro(t.lastro),
    descanso: t.descanso ? { fim: lerTs(t.descanso.fim) } : null,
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
  exigir(DESCANSOS_SERIE.includes(d.config.descansoSerie), 'descanso inválido');
  return {
    app: CHAVE,
    versao: VERSAO,
    config: {
      gtg: Object.fromEntries(Object.keys(EXERCICIOS).map((id) =>
        [id, numero(d.config.gtg[id], 1, 999, 'quantidade', true)])),
      descansoSerie: d.config.descansoSerie,
      preparacao: d.config.preparacao === true,
      lastro: lerLastro(d.config.lastro),
    },
    registos,
    // Os dados anteriores à v2 da app não têm este campo.
    pesos: Object.hasOwn(d, 'pesos') ? lerPesos(d.pesos) : {},
    treino: lerTreino(d.treino),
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
    estado = validar(JSON.parse(texto));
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
export function registar(campos) {
  const agora = new Date();
  const registo = {
    id: `${agora.getTime()}-${Math.random().toString(36).slice(2, 10)}`,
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

export function melhorTempo(skill) {
  return estado.registos.reduce(
    (m, r) => (r.tipo === 'skill' && r.skill === skill ? Math.max(m, r.seg) : m), 0);
}

/* ---------- Cópia de segurança ---------- */

export const exportar = () => JSON.stringify(estado, null, 2);

export function lerCopia(texto) {
  let dados;
  try { dados = JSON.parse(texto); } catch { throw new Error('não é um ficheiro JSON'); }
  const novo = validar(dados);
  return { novo, temPesos: Object.hasOwn(dados, 'pesos') };
}
// Uma cópia antiga, sem o campo "pesos", não apaga os pesos atuais.
export function substituir({ novo, temPesos }) {
  const anterior = estado;
  estado = temPesos ? novo : { ...novo, pesos: anterior.pesos };
  if (guardar()) return true;
  estado = anterior;
  return false;
}
