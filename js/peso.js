// Peso corporal: um valor por dia, média de 7 dias e gráfico.
import { estado, guardar, hoje, PESO_MIN, PESO_MAX } from './dados.js';
import { h, avisar, janela, contador, opcoes } from './ui.js';

const PERIODOS = [[30, '30 dias'], [90, '90 dias'], [0, 'Tudo']];
const MS_DIA = 86400000;

let diaEscolhido = null; // null = hoje, mesmo que passe a meia-noite
let rascunho = null;     // { dia, valor } ainda por guardar
let periodo = 30;

// Os dias são contados em UTC para a mudança da hora não os desalinhar.
const indice = (dia) => Date.parse(dia + 'T00:00:00Z') / MS_DIA;
const diaDoIndice = (i) => new Date(i * MS_DIA).toISOString().slice(0, 10);
const somarDias = (dia, n) => diaDoIndice(indice(dia) + n);
const kg = (n) => `${n.toFixed(1).replace('.', ',')} kg`;
const curto = (dia) => new Date(dia + 'T12:00:00')
  .toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: '2-digit' });

// Média do dia indicado e dos 6 anteriores, só com os dias registados.
function media7(dia) {
  const valores = [];
  for (let n = 0; n < 7; n++) {
    const v = estado.pesos[somarDias(dia, -n)];
    if (v !== undefined) valores.push(v);
  }
  if (!valores.length) return null;
  return { valor: valores.reduce((s, v) => s + v, 0) / valores.length, dias: valores.length };
}

// Sugestão para um dia sem valor: o peso anterior mais próximo.
function sugestao(dia) {
  const dias = Object.keys(estado.pesos).sort();
  const anterior = dias.filter((d) => d <= dia).at(-1) ?? dias[0];
  return anterior ? estado.pesos[anterior] : 0;
}

export function mostrar(ecra) {
  const dia = diaEscolhido ?? hoje();
  const existe = estado.pesos[dia] !== undefined;
  if (rascunho?.dia !== dia) rascunho = { dia, valor: sugestao(dia) };
  const mudarDia = (novo) => {
    diaEscolhido = novo === hoje() ? null : novo;
    rascunho = null;
    mostrar(ecra);
  };
  const erro = h('p', { classe: 'erro', role: 'alert', hidden: true });

  const guardarPeso = () => {
    const v = rascunho.valor;
    if (v < PESO_MIN || v > PESO_MAX) {
      erro.textContent = `Escreve um peso entre ${PESO_MIN} e ${PESO_MAX} kg.`;
      erro.hidden = false;
      return;
    }
    estado.pesos[dia] = v;
    rascunho = null;
    if (guardar()) avisar(`${existe ? 'Peso atualizado' : 'Peso guardado'}: ${kg(v)}`);
    mostrar(ecra);
  };
  const apagar = async () => {
    const ok = await janela('Apagar este peso?', h('p', {}, `${curto(dia)}: ${kg(estado.pesos[dia])}`), [
      { rotulo: 'Apagar', valor: true, classe: 'perigo' },
      { rotulo: 'Cancelar', valor: null },
    ]);
    if (!ok) return;
    delete estado.pesos[dia];
    rascunho = null;
    guardar();
    mostrar(ecra);
  };

  const m = media7(hoje());
  ecra.replaceChildren(
    h('header', {}, h('h1', {}, 'Peso'),
      h('div', { classe: 'media' },
        h('strong', {}, m ? kg(m.valor) : 'Sem dados'),
        h('span', {}, m ? `Média, ${m.dias} de 7 dias` : 'Média dos últimos 7 dias'))),
    h('div', { classe: 'escolher-dia' },
      h('button', {
        type: 'button', classe: 'botao pequeno', 'aria-label': 'Dia anterior',
        onclick: () => mudarDia(somarDias(dia, -1)),
      }, '‹'),
      h('input', {
        type: 'date', 'aria-label': 'Dia', max: hoje(), value: dia,
        onchange: (e) => {
          const v = e.target.value;
          if (v && v <= hoje()) mudarDia(v); else e.target.value = dia;
        },
      }),
      h('button', {
        type: 'button', classe: 'botao pequeno', 'aria-label': 'Dia seguinte',
        disabled: dia >= hoje(), onclick: () => mudarDia(somarDias(dia, 1)),
      }, '›')),
    contador({
      rotulo: 'Peso em kg', valor: rascunho.valor, passo: 0.1, decimal: true, casas: 1,
      aoMudar: (n) => { rascunho = { dia, valor: n }; erro.hidden = true; },
    }),
    erro,
    h('button', { type: 'button', classe: 'botao principal grande', onclick: guardarPeso },
      existe ? 'Atualizar' : 'Guardar'),
    existe ? h('button', { type: 'button', classe: 'botao', onclick: apagar }, 'Apagar este dia') : null,
    evolucao(ecra, mudarDia));
}
export function sair() { diaEscolhido = null; rascunho = null; }

/* ---------- Gráfico ---------- */

function evolucao(ecra, mudarDia) {
  const todos = Object.keys(estado.pesos).sort();
  const seccao = h('section', { classe: 'evolucao' }, h('h2', {}, 'Evolução'));
  if (!todos.length) {
    seccao.append(h('p', { classe: 'suave' }, 'Guarda o primeiro peso para veres o gráfico.'));
    return seccao;
  }
  seccao.append(opcoes(PERIODOS, periodo, 'Período', (p) => { periodo = p; mostrar(ecra); }));

  const fim = Math.max(indice(hoje()), indice(todos.at(-1)));
  const inicio = periodo ? indice(hoje()) - periodo + 1 : indice(todos[0]);
  const pontos = todos.filter((d) => indice(d) >= inicio)
    .map((d) => ({ dia: d, i: indice(d), peso: estado.pesos[d], media: media7(d).valor }));
  if (!pontos.length) {
    seccao.append(h('p', { classe: 'suave' }, 'Sem pesos neste período.'));
    return seccao;
  }
  const leitura = h('p', { classe: 'leitura' });
  seccao.append(leitura, desenhar(pontos, inicio, fim, leitura),
    h('p', { classe: 'legenda' },
      h('span', { classe: 'chave-ponto' }), 'Peso do dia',
      h('span', { classe: 'chave-linha' }), 'Média de 7 dias'),
    h('details', {}, h('summary', {}, 'Ver valores'),
      h('ul', { classe: 'registos' }, [...pontos].reverse().map((p) =>
        h('li', {}, h('div', {}, h('strong', {}, kg(p.peso)), h('small', {}, curto(p.dia))),
          h('button', {
            type: 'button', classe: 'botao pequeno', 'aria-label': `Editar ${curto(p.dia)}`,
            onclick: () => { mudarDia(p.dia); window.scrollTo(0, 0); },
          }, 'Editar'))))));
  return seccao;
}

function s(tag, atributos, texto) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(atributos)) el.setAttribute(k, v);
  if (texto !== undefined) el.textContent = texto;
  return el;
}

function desenhar(pontos, inicio, fim, leitura) {
  const L = 328, A = 210, esq = 34, dir = 8, topo = 10, base = 26;
  const valores = pontos.flatMap((p) => [p.peso, p.media]);
  let min = Math.min(...valores);
  let max = Math.max(...valores);
  if (max - min < 2) { const meio = (min + max) / 2; min = meio - 1; max = meio + 1; }
  // Escala com marcas redondas (0,5, 1, 2, 5, 10...), sem partir do zero.
  const passo = [0.5, 1, 2, 5, 10, 20, 50, 100].find((p) => (max - min) / p <= 5);
  min = Math.floor(min / passo) * passo;
  max = Math.ceil(max / passo) * passo;
  const x = (i) => (fim === inicio ? (esq + L - dir) / 2
    : esq + 6 + ((i - inicio) / (fim - inicio)) * (L - esq - dir - 12));
  const y = (v) => topo + ((max - v) / (max - min)) * (A - topo - base);

  const ultimo = pontos.at(-1);
  const svg = s('svg', {
    viewBox: `0 0 ${L} ${A}`, class: 'grafico', role: 'img',
    'aria-label': `Peso de ${curto(pontos[0].dia)} a ${curto(ultimo.dia)}. `
      + `Último: ${kg(ultimo.peso)}. Média de 7 dias: ${kg(ultimo.media)}.`,
  });
  for (let v = min; v <= max + 1e-9; v += passo) {
    svg.append(s('line', { x1: esq, x2: L - dir, y1: y(v), y2: y(v), class: 'grelha-y' }),
      s('text', { x: esq - 6, y: y(v) + 4, 'text-anchor': 'end' }, String(v).replace('.', ',')));
  }
  if (fim === inicio) {
    svg.append(s('text', { x: x(fim), y: A - 6, 'text-anchor': 'middle' }, curto(diaDoIndice(fim))));
  } else {
    svg.append(s('text', { x: esq, y: A - 6 }, curto(diaDoIndice(inicio))),
      s('text', { x: L - dir, y: A - 6, 'text-anchor': 'end' }, curto(diaDoIndice(fim))));
  }
  const guia = s('line', { y1: topo, y2: A - base, class: 'guia' });
  svg.append(guia);

  const raio = pontos.length <= 31 ? 4 : pontos.length <= 100 ? 2.5 : 1.5;
  for (const p of pontos) svg.append(s('circle', { cx: x(p.i), cy: y(p.peso), r: raio }));
  // A linha interrompe-se quando faltam 7 dias ou mais: não há média a ligar.
  svg.append(s('path', {
    class: 'linha-media',
    d: pontos.map((p, n) => `${n && p.i - pontos[n - 1].i <= 7 ? 'L' : 'M'}${x(p.i).toFixed(1)} ${y(p.media).toFixed(1)}`).join(' '),
  }));

  const escolher = (p) => {
    guia.setAttribute('x1', x(p.i));
    guia.setAttribute('x2', x(p.i));
    leitura.replaceChildren(h('strong', {}, `${curto(p.dia)}: ${kg(p.peso)}`), ` Média ${kg(p.media)}`);
  };
  const tocar = (e) => {
    const caixa = svg.getBoundingClientRect();
    const px = ((e.clientX - caixa.left) / caixa.width) * L;
    escolher(pontos.reduce((a, b) => (Math.abs(x(b.i) - px) < Math.abs(x(a.i) - px) ? b : a)));
  };
  svg.addEventListener('pointerdown', tocar);
  svg.addEventListener('pointermove', tocar);
  escolher(ultimo);
  return svg;
}
