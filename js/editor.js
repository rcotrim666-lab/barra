// Criar e editar treinos, exercícios e percentagens.
import { estado, guardar, exercicio, todosExercicios, novoId } from './dados.js';
import { GRUPOS, TIPOS, MEDIDAS, EXTRAS, CATALOGO, novaSerie } from './exercicios.js';
import { textoPeso } from './carga.js';
import { nomeAutomatico } from './treino.js';
import { h, avisar, janela, contador, opcoes, escolhaDescanso } from './ui.js';

const copia = (v) => JSON.parse(JSON.stringify(v));
const semAcentos = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const modeloVazio = () => ({
  id: novoId('modelo-'), nome: '', descExercicio: 90, descSerie: 90, usado: 0, blocos: [],
});

/* ---------- Peso extra (também usado durante o treino) ---------- */

export function textoBotaoPeso(def, serie) {
  if (def.elastico && !serie.elastico) return 'Definir elástico';
  if (textoPeso(serie)) return textoPeso(serie);
  return def.tipo === 'carga' ? 'Definir peso' : 'Sem peso extra';
}

export async function escolherPeso(def, serie) {
  const soCarga = def.tipo === 'carga';
  const extra = { ...serie.extra };
  let { elastico } = serie;
  let ambito = 'exercicio';
  const erro = h('p', { classe: 'erro', role: 'alert' });
  const campoKg = h('div', {}, h('h3', {}, soCarga ? 'Peso usado, somado (kg)' : 'Peso (kg)'), contador({
    rotulo: 'Peso em kg', valor: extra.kg, max: 300, decimal: true,
    aoMudar: (n) => { extra.kg = n; erro.textContent = ''; },
  }));
  campoKg.hidden = !soCarga && extra.tipo === 'nenhum';
  const ambitos = [['serie', 'Só esta'], ['exercicio', 'Exercício']];
  if (def.tipo === 'corpo' && !def.elastico) ambitos.push(['treino', 'Treino']);

  const ok = await janela(def.nome, h('div', {},
    def.elastico ? h('div', {}, h('h3', {}, 'Elástico (kg de ajuda)'), contador({
      rotulo: 'Elástico em kg', valor: elastico, max: 300, decimal: true,
      aoMudar: (n) => { elastico = n; erro.textContent = ''; },
    }), h('h3', {}, 'Peso extra')) : null,
    soCarga ? null : opcoes(Object.entries(EXTRAS), extra.tipo, 'Tipo de peso', (tipo) => {
      extra.tipo = tipo;
      campoKg.hidden = tipo === 'nenhum';
      erro.textContent = '';
    }),
    campoKg,
    h('h3', {}, 'Aplicar a'),
    opcoes(ambitos, ambito, 'Aplicar a', (a) => { ambito = a; }),
    erro), [
    {
      rotulo: 'Usar', valor: true, classe: 'principal',
      validar: () => {
        if (soCarga) extra.tipo = extra.kg > 0 ? 'haltere' : 'nenhum';
        if (extra.tipo === 'nenhum') extra.kg = 0;
        else if (!extra.kg) { erro.textContent = 'Indica o peso, ou escolhe "Sem peso".'; return false; }
        if (def.elastico && !elastico) { erro.textContent = 'Indica os kg do elástico.'; return false; }
        return true;
      },
    },
    { rotulo: 'Cancelar', valor: null },
  ], true);
  return ok ? { extra, elastico, ambito } : null;
}

// Aplica a escolha às séries certas. `mexer` decide quais podem mudar.
export function aplicarPeso(blocos, alvo, { extra, elastico, ambito }, mexer = () => true) {
  const mudar = (s) => { s.extra = { ...extra }; };
  const { series } = alvo.item;
  if (ambito === 'serie') { mudar(series[alvo.k]); series[alvo.k].elastico = elastico; return; }
  for (const s of series.filter(mexer)) { mudar(s); s.elastico = elastico; }
  if (ambito !== 'treino') return;
  for (const e of blocos.flatMap((b) => b.exercicios)) {
    if ((e.tipo ?? exercicio(e.ex).tipo) === 'corpo') e.series.filter(mexer).forEach(mudar);
  }
}

/* ---------- Editor de treinos ---------- */

export function mostrarEditor(ecra, { comecar, sair }) {
  const m = estado.edicao;
  const original = estado.modelos.find((x) => x.id === m.id);
  const redesenhar = () => { guardar(); mostrarEditor(ecra, { comecar, sair }); };
  const fechar = () => { estado.edicao = null; guardar(); sair(); };

  const cancelar = async () => {
    const mudou = original ? JSON.stringify(original) !== JSON.stringify(m) : m.blocos.length > 0;
    if (mudou && !await janela('Descartar as alterações?', '', [
      { rotulo: 'Descartar', valor: true, classe: 'perigo' },
      { rotulo: 'Continuar a editar', valor: null },
    ])) return;
    fechar();
  };
  const temExercicios = () => {
    if (m.blocos.length) return true;
    avisar('Adiciona pelo menos um exercício');
    return false;
  };
  const guardarModelo = () => {
    if (!temExercicios()) return;
    m.nome = m.nome.trim() || nomeAutomatico(m.blocos);
    if (original) estado.modelos[estado.modelos.indexOf(original)] = m;
    else estado.modelos.push(m);
    avisar(`Modelo guardado: ${m.nome}`);
    fechar();
  };
  const apagar = async () => {
    const ok = await janela('Apagar este modelo?',
      h('p', {}, `${original.nome}. Os treinos já feitos ficam no Histórico.`), [
        { rotulo: 'Apagar', valor: true, classe: 'perigo' },
        { rotulo: 'Cancelar', valor: null },
      ]);
    if (!ok) return;
    estado.modelos = estado.modelos.filter((x) => x !== original);
    fechar();
  };
  const adicionar = async () => {
    const escolha = await escolherExercicios();
    if (!escolha) return;
    const novos = escolha.ids.map((ex) => {
      const { medida } = exercicio(ex);
      return { ex, medida, series: Array.from({ length: 3 }, () => novaSerie(medida)) };
    });
    if (escolha.seguido) m.blocos.push({ seguido: true, exercicios: novos });
    else m.blocos.push(...novos.map((e) => ({ seguido: false, exercicios: [e] })));
    redesenhar();
  };

  ecra.replaceChildren(
    h('header', {}, h('h1', {}, original ? 'Editar treino' : 'Criar treino'),
      h('button', { type: 'button', classe: 'botao pequeno', onclick: cancelar }, 'Cancelar')),
    h('input', {
      type: 'text', classe: 'campo', 'aria-label': 'Nome do treino', placeholder: 'Nome (opcional)',
      maxlength: '60', value: m.nome, oninput: (e) => { m.nome = e.target.value; guardar(); },
    }),
    ...m.blocos.map((bloco, b) => cartao(m, bloco, b, redesenhar)),
    h('button', { type: 'button', classe: 'botao', onclick: adicionar }, 'Adicionar exercícios'),
    h('h2', {}, 'Descanso'),
    escolhaDescanso('Entre exercícios', m.descExercicio, (n) => { m.descExercicio = n; guardar(); }),
    escolhaDescanso('Entre séries', m.descSerie, (n) => { m.descSerie = n; guardar(); }),
    h('div', { classe: 'par' },
      h('button', {
        type: 'button', classe: 'botao grande', onclick: () => { if (temExercicios()) comecar(m); },
      }, 'Começar'),
      h('button', { type: 'button', classe: 'botao principal grande', onclick: guardarModelo }, 'Guardar')),
    original ? h('button', { type: 'button', classe: 'botao perigo', onclick: apagar }, 'Apagar modelo') : '');
}

function mover(lista, i, n) {
  [lista[i], lista[i + n]] = [lista[i + n], lista[i]];
}
const seta = (sinal, nome, pode, aoTocar) => h('button', {
  type: 'button', classe: 'botao pequeno', 'aria-label': nome, disabled: !pode, onclick: aoTocar,
}, sinal);

function cartao(m, bloco, b, redesenhar) {
  const grupo = bloco.exercicios.length > 1;
  const setas = (lista, i, nome) => [
    seta('↑', `Subir ${nome}`, i > 0, () => { mover(lista, i, -1); redesenhar(); }),
    seta('↓', `Descer ${nome}`, i < lista.length - 1, () => { mover(lista, i, 1); redesenhar(); }),
  ];
  const juntar = () => {
    const anterior = m.blocos[b - 1];
    if (anterior.exercicios.length === 1) anterior.seguido = true;
    anterior.exercicios.push(...bloco.exercicios);
    m.blocos.splice(b, 1);
    redesenhar();
  };
  const tirar = (i) => {
    const [e] = bloco.exercicios.splice(i, 1);
    if (!bloco.exercicios.length) m.blocos.splice(b, 1);
    if (bloco.exercicios.length === 1) bloco.seguido = false;
    redesenhar();
    return e;
  };
  const separar = (i) => {
    m.blocos.splice(b + 1, 0, { seguido: false, exercicios: [bloco.exercicios[i]] });
    tirar(i);
  };

  return h('section', { classe: 'cartao' + (grupo ? ' grupo' : '') },
    grupo ? h('header', {}, h('h2', {}, bloco.seguido ? 'Set seguido' : 'Grupo'),
      h('div', { classe: 'setas' }, setas(m.blocos, b, 'grupo'))) : null,
    grupo ? opcoes([[true, 'Sem parar'], [false, 'Com descanso']], bloco.seguido, 'Entre exercícios do grupo',
      (v) => { bloco.seguido = v; redesenhar(); }) : null,
    bloco.exercicios.map((e, i) => {
      const def = exercicio(e.ex);
      return h('div', { classe: 'exercicio' },
        h('header', {}, h('h3', {}, def.nome),
          h('div', { classe: 'setas' }, grupo ? setas(bloco.exercicios, i, def.nome) : setas(m.blocos, b, def.nome))),
        e.series.map((s, k) => linhaSerie(m, e, def, s, k, redesenhar)),
        h('div', { classe: 'acoes' },
          h('button', {
            type: 'button', classe: 'botao pequeno',
            onclick: () => { e.series.push(copia(e.series.at(-1))); redesenhar(); },
          }, '+ Série'),
          h('select', {
            'aria-label': `Medida de ${def.nome}`,
            onchange: (ev) => {
              e.medida = ev.target.value;
              e.series.forEach((s) => { s.alvo = novaSerie(e.medida).alvo; });
              redesenhar();
            },
          }, Object.entries(MEDIDAS).map(([v, t]) => h('option', { value: v, selected: v === e.medida }, t))),
          h('button', { type: 'button', classe: 'botao pequeno', onclick: () => tirar(i) }, 'Remover')),
        grupo ? h('button', { type: 'button', classe: 'botao', onclick: () => separar(i) }, 'Tirar do grupo') : null);
    }),
    b > 0 ? h('button', { type: 'button', classe: 'botao', onclick: juntar }, 'Juntar ao anterior (set seguido)') : null);
}

function linhaSerie(m, e, def, s, k, redesenhar) {
  const nome = `série ${k + 1} de ${def.nome}`;
  const max = e.medida === 'seg' ? 3600 : 999;
  return h('div', { classe: 'serie' },
    h('span', {}, String(k + 1)),
    s.falha ? h('span', { classe: 'maximo' }, 'máx.') : h('input', {
      type: 'text', inputmode: 'numeric', autocomplete: 'off', value: String(s.alvo),
      'aria-label': `${MEDIDAS[e.medida]}, ${nome}`,
      onfocus: (ev) => ev.target.select(),
      oninput: (ev) => {
        const n = Math.round(Number(ev.target.value.replace(',', '.')));
        if (n >= 1 && n <= max) { s.alvo = n; guardar(); }
      },
      onblur: (ev) => { ev.target.value = String(s.alvo); },
    }),
    h('button', {
      type: 'button', 'aria-pressed': String(s.falha), 'aria-label': `Até à falha, ${nome}`,
      onclick: () => { s.falha = !s.falha; redesenhar(); },
    }, 'Falha'),
    h('button', {
      type: 'button', 'aria-label': `Peso, ${nome}: ${textoBotaoPeso(def, s)}`,
      onclick: async () => {
        const escolha = await escolherPeso(def, s);
        if (!escolha) return;
        aplicarPeso(m.blocos, { item: e, k }, escolha);
        redesenhar();
      },
    }, textoBotaoPeso(def, s)),
    h('button', {
      type: 'button', 'aria-label': `Remover ${nome}`, disabled: e.series.length === 1,
      onclick: () => { e.series.splice(k, 1); redesenhar(); },
    }, '×'));
}

/* ---------- Lista de exercícios ---------- */

function listaExercicios(aoTocar, detalhe, escolhido = () => null) {
  const corpo = h('div', { classe: 'lista-exercicios' });
  const procura = h('input', {
    type: 'search', classe: 'campo', placeholder: 'Procurar', 'aria-label': 'Procurar exercício', oninput: () => desenhar(),
  });
  function desenhar() {
    const termo = semAcentos(procura.value.trim());
    const todos = todosExercicios().filter((e) => semAcentos(e.nome).includes(termo));
    corpo.replaceChildren(...GRUPOS.flatMap((g) => {
      const deste = todos.filter((e) => e.grupo === g);
      return deste.length ? [h('h3', {}, g), ...deste.map((e) => {
        const marcado = escolhido(e.id);
        return h('button', {
          type: 'button', 'data-ex': e.id, 'aria-pressed': marcado === null ? null : String(marcado),
          onclick: () => aoTocar(e.id, desenhar),
        }, h('span', {}, e.nome), h('span', {}, detalhe(e)));
      })] : [];
    }));
    if (!corpo.children.length) corpo.append(h('p', { classe: 'suave' }, 'Nenhum exercício com esse nome.'));
  }
  desenhar();
  return { el: h('div', { classe: 'procura' }, procura, corpo), desenhar };
}

const textoPct = (e) => (e.tipo === 'corpo'
  ? `${e.pct === 100 ? '' : '≈ '}${String(e.pct).replace('.', ',')}%` : TIPOS[e.tipo]);

async function escolherExercicios() {
  const ids = [];
  const erro = h('p', { classe: 'erro', role: 'alert' });
  const lista = listaExercicios((id, desenhar) => {
    const i = ids.indexOf(id);
    if (i < 0) ids.push(id); else ids.splice(i, 1);
    erro.textContent = '';
    desenhar();
  }, (e) => (ids.includes(e.id) ? String(ids.indexOf(e.id) + 1) : ''), (id) => ids.includes(id));
  const minimo = (n, texto) => () => {
    if (ids.length >= n) return true;
    erro.textContent = texto;
    return false;
  };
  const r = await janela('Escolher exercícios', h('div', {},
    lista.el,
    h('button', {
      type: 'button', classe: 'botao',
      onclick: async () => {
        const id = await editarExercicio(null);
        if (id) { ids.push(id); lista.desenhar(); }
      },
    }, 'Criar exercício meu'), erro), [
    { rotulo: 'Adicionar', valor: 'normal', classe: 'principal', validar: minimo(1, 'Escolhe um exercício.') },
    { rotulo: 'Em set seguido', valor: 'seguido', validar: minimo(2, 'Para um set seguido, escolhe dois ou mais.') },
    { rotulo: 'Cancelar', valor: null, classe: 'largo' },
  ], true);
  return r ? { ids, seguido: r === 'seguido' } : null;
}

export function mostrarExercicios(ecra, voltar) {
  const redesenhar = () => mostrarExercicios(ecra, voltar);
  ecra.replaceChildren(
    h('header', {}, h('h1', {}, 'Exercícios'),
      h('button', { type: 'button', classe: 'botao pequeno', onclick: voltar }, 'Voltar')),
    h('p', { classe: 'suave' }, 'Percentagem do teu peso que cada exercício levanta. As que têm ≈ são estimativas.'),
    h('button', {
      type: 'button', classe: 'botao', onclick: async () => { if (await editarExercicio(null)) redesenhar(); },
    }, 'Criar exercício meu'),
    listaExercicios(async (id) => { if (await editarExercicio(id)) redesenhar(); }, textoPct).el);
}

// Cria (id null) ou edita um exercício. Devolve o id, ou null se nada mudou.
async function editarExercicio(id) {
  const atual = id ? exercicio(id) : { nome: '', tipo: 'corpo', medida: 'reps', pct: 100, meu: true };
  if (!atual.meu && atual.tipo !== 'corpo') {
    avisar(atual.tipo === 'carga' ? 'Conta só o peso usado x reps' : 'Não entra no peso total');
    return null;
  }
  const novo = { nome: atual.nome, tipo: atual.tipo, medida: atual.medida, pct: atual.pct };
  const erro = h('p', { classe: 'erro', role: 'alert' });
  const pct = h('div', {}, h('h3', {}, 'Percentagem do peso corporal'), contador({
    rotulo: 'Percentagem', valor: novo.pct, max: 200, passo: 5, aoMudar: (n) => { novo.pct = n; },
  }), atual.meu ? null : h('p', { classe: 'suave' },
    `Valor inicial: ${CATALOGO[id].pct}%. Só muda os próximos treinos.`));
  pct.hidden = novo.tipo !== 'corpo';
  const r = await janela(id ? atual.nome : 'Criar exercício', h('div', {},
    atual.meu ? [
      h('input', {
        type: 'text', classe: 'campo', 'aria-label': 'Nome do exercício', placeholder: 'Nome', maxlength: '60',
        value: novo.nome, oninput: (e) => { novo.nome = e.target.value; erro.textContent = ''; },
      }),
      h('h3', {}, 'O que conta para o peso total'),
      opcoes(Object.entries(TIPOS), novo.tipo, 'O que conta', (t) => { novo.tipo = t; pct.hidden = t !== 'corpo'; }),
      h('h3', {}, 'Medida habitual'),
      opcoes(Object.entries(MEDIDAS), novo.medida, 'Medida', (v) => { novo.medida = v; }),
    ] : [], pct, erro), [
    {
      rotulo: 'Guardar', valor: 'guardar', classe: 'principal',
      validar: () => {
        novo.nome = novo.nome.trim();
        const repetido = todosExercicios().some((e) => e.id !== id && semAcentos(e.nome) === semAcentos(novo.nome));
        erro.textContent = !novo.nome ? 'Escreve o nome.' : repetido ? 'Já existe um exercício com esse nome.' : '';
        return !erro.textContent;
      },
    },
    ...(id && atual.meu ? [{
      rotulo: 'Apagar exercício', valor: 'apagar', classe: 'perigo',
      validar: () => {
        const usa = [...estado.modelos, ...(estado.edicao ? [estado.edicao] : [])]
          .find((m) => m.blocos.some((b) => b.exercicios.some((e) => e.ex === id)));
        if (usa) erro.textContent = `Está no treino "${usa.nome || 'em edição'}". Tira-o de lá primeiro.`;
        return !usa;
      },
    }] : []),
    { rotulo: 'Cancelar', valor: null },
  ], true);
  if (!r) return null;
  if (r === 'apagar') delete estado.exercicios[id];
  else if (atual.meu) {
    id ??= novoId('meu-');
    estado.exercicios[id] = novo;
  } else if (novo.pct === CATALOGO[id].pct) delete estado.percentagens[id];
  else estado.percentagens[id] = novo.pct;
  guardar();
  return id;
}
