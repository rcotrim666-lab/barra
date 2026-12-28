// Cronómetro de skills estáticas.
import { estado, SKILLS, registar, apagarRegisto, melhorTempo, guardar } from './dados.js';
import { h, avisar } from './ui.js';
import { prepararSom, sinalCurto, sinalFinal, ecraLigado, tempoSkill } from './temporizador.js';

const PREPARACAO = 5;
let escolhida = 'lsit';
let fase = 'parado'; // parado | preparar | contar
let inicio = 0;      // instante em que a contagem começa (ms)
let tique = null;
let ultimoAviso = 0;
let ultimoRegisto = null;
let ecraAtual = null;
let botao = null;

export function mostrar(ecra) {
  ecraAtual = ecra;
  if (ultimoRegisto && !estado.registos.some((r) => r.id === ultimoRegisto.id)) ultimoRegisto = null;
  const parado = fase === 'parado';
  botao = h('button', { type: 'button', classe: `cronometro ${fase}`, onclick: tocar },
    h('span', { classe: 'cronometro-tempo' }), h('span', { classe: 'cronometro-acao' }));

  ecra.replaceChildren(
    h('header', {}, h('h1', {}, SKILLS[escolhida])),
    botao,
    ultimoRegisto && parado
      ? h('button', {
        type: 'button', classe: 'botao',
        onclick: () => { apagarRegisto(ultimoRegisto.id); ultimoRegisto = null; mostrar(ecra); },
      }, `Anular ${tempoSkill(ultimoRegisto.seg)}`)
      : h('label', { classe: 'botao linha' }, `Preparação de ${PREPARACAO} s`,
        h('input', {
          type: 'checkbox', checked: estado.config.preparacao, disabled: !parado,
          onchange: (e) => { estado.config.preparacao = e.target.checked; guardar(); },
        })),
    h('div', { classe: 'skills', role: 'group', 'aria-label': 'Escolher skill' },
      Object.entries(SKILLS).map(([id, nome]) => {
        const m = melhorTempo(id);
        return h('button', {
          type: 'button', 'data-id': id, disabled: !parado, 'aria-pressed': String(id === escolhida),
          onclick: () => { escolhida = id; ultimoRegisto = null; mostrar(ecra); window.scrollTo(0, 0); },
        }, h('span', {}, nome), h('span', {}, m ? `Melhor ${tempoSkill(m)}` : 'Sem tempo'));
      })));
  atualizar();
}
export function sair() { ecraAtual = null; botao = null; }

function atualizar() {
  if (!botao) return;
  const [tempo, acao] = botao.children;
  const seg = (Date.now() - inicio) / 1000;
  if (fase === 'parado') {
    tempo.textContent = tempoSkill(ultimoRegisto?.seg ?? 0);
    acao.textContent = 'Tocar para começar';
  } else if (fase === 'preparar') {
    tempo.textContent = String(Math.max(1, Math.ceil(-seg)));
    acao.textContent = 'Prepara-te. Tocar para cancelar';
  } else {
    tempo.textContent = tempoSkill(Math.max(0, seg));
    acao.textContent = 'Tocar para parar';
  }
}

function mudarFase(nova) {
  fase = nova;
  if (ecraAtual) mostrar(ecraAtual);
}

function tocar() {
  prepararSom();
  if (fase === 'parado') {
    ultimoRegisto = null;
    ultimoAviso = 0;
    const espera = estado.config.preparacao ? PREPARACAO : 0;
    inicio = Date.now() + espera * 1000;
    tique = setInterval(bater, 50);
    ecraLigado('skills', true);
    mudarFase(espera ? 'preparar' : 'contar');
    return;
  }
  const seg = Math.floor((Date.now() - inicio) / 100) / 10;
  clearInterval(tique);
  ecraLigado('skills', false);
  if (fase === 'contar') {
    if (seg < 1) avisar('Menos de 1 segundo: não foi guardado');
    else {
      const recorde = seg > melhorTempo(escolhida);
      ultimoRegisto = registar({ tipo: 'skill', skill: escolhida, seg });
      avisar(recorde ? `Novo melhor tempo: ${tempoSkill(seg)}` : 'Tempo guardado');
    }
  }
  mudarFase('parado');
}

function bater() {
  if (fase === 'preparar') {
    const falta = Math.ceil((inicio - Date.now()) / 1000);
    if (falta <= 0) { sinalFinal(); mudarFase('contar'); return; }
    if (falta <= 3 && falta !== ultimoAviso) { ultimoAviso = falta; sinalCurto(); }
  }
  atualizar();
}
