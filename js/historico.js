// Calendário, registos por dia e cópia de segurança.
import {
  estado, EXERCICIOS, SKILLS, hoje, diaDe, registosDoDia,
  apagarRegisto, exportar, lerCopia, substituir,
} from './dados.js';
import { h, avisar, janela } from './ui.js';
import { lerTreinoFeito, totalItem, totalTreino, textoTotal, textoSeries } from './carga.js';
import { resumoReps } from './resumo.js';
import { tempoSkill } from './temporizador.js';

let mes = null; // primeiro dia do mês visível
let dia = null;

const quantos = (n, nome) => `${n} ${nome}${n === 1 ? '' : 's'}`;
const dataDe = (d) => new Date(d + 'T12:00:00');
const porExtenso = (d) => dataDe(d).toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
const maiuscula = (s) => s[0].toUpperCase() + s.slice(1);

export function mostrar(ecra) {
  if (!mes) {
    dia = hoje();
    const d = new Date();
    mes = new Date(d.getFullYear(), d.getMonth(), 1);
  }
  const redesenhar = () => mostrar(ecra);
  ecra.replaceChildren(
    calendario(redesenhar),
    resumoReps(dia, mes, redesenhar),
    h('h2', {}, maiuscula(porExtenso(dia))),
    listaDoDia(redesenhar),
    h('h2', {}, 'Cópia de segurança'),
    h('p', { classe: 'suave' }, 'Os treinos e os pesos só existem neste telemóvel. Exporta de vez em quando.'),
    h('div', { classe: 'par' },
      h('button', { type: 'button', classe: 'botao', onclick: descarregar }, 'Exportar'),
      h('button', { type: 'button', classe: 'botao', onclick: () => escolherFicheiro(redesenhar) }, 'Importar')));
}
export function sair() { mes = null; }

function calendario(redesenhar) {
  const ano = mes.getFullYear();
  const m = mes.getMonth();
  const treinados = new Set(estado.registos.map((r) => r.dia));
  const vazios = (mes.getDay() + 6) % 7; // a semana começa à segunda
  const nDias = new Date(ano, m + 1, 0).getDate();
  const dias = Array.from({ length: nDias }, (_, i) => diaDe(new Date(ano, m, i + 1)));
  const nTreinados = dias.filter((d) => treinados.has(d)).length;
  const mudar = (n) => () => { mes = new Date(ano, m + n, 1); redesenhar(); };

  return h('section', {},
    h('header', {},
      h('button', { type: 'button', classe: 'botao pequeno', 'aria-label': 'Mês anterior', onclick: mudar(-1) }, '‹'),
      h('h1', { classe: 'mes' }, maiuscula(mes.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' }))),
      h('button', { type: 'button', classe: 'botao pequeno', 'aria-label': 'Mês seguinte', onclick: mudar(1) }, '›')),
    h('div', { classe: 'calendario' },
      ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((l) => h('span', { 'aria-hidden': 'true' }, l)),
      Array.from({ length: vazios }, () => h('span')),
      dias.map((d, i) => h('button', {
        type: 'button', 'data-dia': d,
        classe: (treinados.has(d) ? 'treinado ' : '') + (d === hoje() ? 'hoje' : ''),
        'aria-pressed': String(d === dia),
        'aria-label': porExtenso(d) + (treinados.has(d) ? ', treinado' : ''),
        onclick: () => { dia = d; redesenhar(); },
      }, String(i + 1)))),
    h('p', { classe: 'suave' }, nTreinados === 1 ? '1 dia treinado' : `${nTreinados} dias treinados`));
}

function descrever(r) {
  if (r.tipo === 'gtg') return [`+${r.qtd} ${EXERCICIOS[r.exercicio].nome}`];
  if (r.tipo === 'skill') return [`${SKILLS[r.skill]}: ${tempoSkill(r.seg)}`];
  const { nome, itens } = lerTreinoFeito(r);
  const total = textoTotal(totalTreino(itens, r.dia));
  return [total ? `${nome}: ${total}` : nome, ...itens.map((item) => linhaExercicio(item, r.dia))];
}
export function linhaExercicio(item, dia) {
  const total = textoTotal(totalItem(item, dia));
  return h('div', { classe: 'exercicio-feito' },
    h('span', {}, item.nome, item.seguido ? h('small', {}, 'Set seguido') : null),
    h('span', {}, textoSeries(item), total ? h('strong', {}, total) : null));
}

function listaDoDia(redesenhar) {
  const registos = registosDoDia(dia).sort((a, b) => b.ts - a.ts);
  if (!registos.length) return h('p', { classe: 'suave' }, 'Sem registos neste dia.');
  return h('ul', { classe: 'registos' }, registos.map((r) => {
    const [titulo, ...resto] = descrever(r);
    const hora = new Date(r.ts).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
    return h('li', {},
      h('div', {}, h('strong', {}, titulo), resto.map((l) => h('div', {}, l)), h('small', {}, hora)),
      h('button', {
        type: 'button', classe: 'botao pequeno', 'aria-label': `Apagar ${titulo}`,
        onclick: async () => {
          const ok = await janela('Apagar este registo?', h('p', {}, titulo), [
            { rotulo: 'Apagar', valor: true, classe: 'perigo' },
            { rotulo: 'Cancelar', valor: null },
          ]);
          if (ok) { apagarRegisto(r.id); redesenhar(); }
        },
      }, 'Apagar'));
  }));
}

function descarregar() {
  const url = URL.createObjectURL(new Blob([exportar()], { type: 'application/json' }));
  const a = h('a', { href: url, download: `barra-${hoje()}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  avisar('Cópia enviada para as Transferências');
}

function escolherFicheiro(redesenhar) {
  // Sem "accept": alguns gestores de ficheiros Android escondem os .json.
  const campo = h('input', {
    type: 'file', hidden: true, id: 'ficheiro',
    onchange: async () => {
      const ficheiro = campo.files[0];
      campo.remove();
      if (!ficheiro) return;
      let copia;
      try { copia = lerCopia(await ficheiro.text()); } catch (erro) {
        await janela('Não foi possível importar',
          h('p', {}, `O ficheiro foi recusado: ${erro.message}. Os teus dados não mudaram.`),
          [{ rotulo: 'Fechar', valor: null }]);
        return;
      }
      const { novo, temPesos, temModelos } = copia;
      const contar = (e, pesos, modelos) => [
        quantos(e.registos.length, 'registo'),
        pesos && quantos(Object.keys(e.pesos).length, 'peso'),
        modelos && quantos(e.modelos.length, 'modelo'),
      ].filter(Boolean).join(', ');
      const mantem = [
        !temPesos && 'pesos',
        !temModelos && 'modelos, exercícios e percentagens',
      ].filter(Boolean).join(', ');
      const texto = [
        `Tens: ${contar(estado, true, true)}.`,
        `A cópia tem: ${contar(novo, temPesos, temModelos)}.`,
        mantem ? 'Os registos são trocados pelos da cópia.' : 'Os atuais são apagados e trocados pelos da cópia.',
      ].join(' ');
      const ok = await janela(mantem ? 'Substituir os registos atuais?' : 'Substituir os dados atuais?',
        h('div', {}, h('p', {}, texto),
          mantem ? h('p', {}, `É uma cópia de uma versão anterior. Mantêm-se os teus ${mantem} atuais.`) : null), [
          { rotulo: 'Substituir', valor: true, classe: 'perigo' },
          { rotulo: 'Cancelar', valor: null },
        ]);
      if (!ok || !substituir(copia)) return;
      avisar('Cópia importada');
      redesenhar();
    },
  });
  document.getElementById('ficheiro')?.remove();
  document.body.append(campo);
  campo.click();
}
