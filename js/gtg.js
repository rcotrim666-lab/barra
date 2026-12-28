// Grease the Groove: um toque, um registo.
import { estado, EXERCICIOS, hoje, registosDoDia, registar, apagarRegisto, guardar } from './dados.js';
import { h, contador, riscos, avisar } from './ui.js';

let aEditar = false;

export function mostrar(ecra) {
  const linhas = {};
  const anular = h('button', { type: 'button', classe: 'botao', onclick: anularUltimo });

  function atualizar() {
    const deHoje = registosDoDia(hoje()).filter((r) => r.tipo === 'gtg');
    for (const [id, l] of Object.entries(linhas)) {
      const meus = deHoje.filter((r) => r.exercicio === id);
      l.total.textContent = meus.reduce((s, r) => s + r.qtd, 0);
      l.riscos.replaceChildren(riscos(meus.length));
    }
    const ultimo = deHoje.at(-1);
    anular.disabled = !ultimo;
    anular.textContent = ultimo
      ? `Anular +${ultimo.qtd} ${EXERCICIOS[ultimo.exercicio].nome}` : 'Nada para anular';
  }
  function anularUltimo() {
    const ultimo = registosDoDia(hoje()).filter((r) => r.tipo === 'gtg').at(-1);
    if (ultimo) apagarRegisto(ultimo.id);
    atualizar();
  }
  function somar(id) {
    registar({ tipo: 'gtg', exercicio: id, qtd: estado.config.gtg[id] });
    navigator.vibrate?.(30);
    atualizar();
  }

  const cabecalho = h('header', {},
    h('h1', {}, aEditar ? 'Quantidades' : 'Hoje'),
    h('button', {
      type: 'button', classe: 'botao pequeno',
      onclick: () => {
        if (aEditar) avisar('Quantidades guardadas');
        aEditar = !aEditar;
        mostrar(ecra);
      },
    }, aEditar ? 'Concluir' : 'Editar'));

  if (aEditar) {
    ecra.replaceChildren(cabecalho, ...Object.entries(EXERCICIOS).map(([id, e]) =>
      h('section', { classe: 'linha-editar' },
        h('h2', {}, e.nome),
        contador({
          rotulo: e.nome, valor: estado.config.gtg[id], min: 1,
          aoMudar: (n) => { estado.config.gtg[id] = n; guardar(); },
        }))));
    return;
  }

  const botoes = Object.entries(EXERCICIOS).map(([id, e]) => {
    const l = linhas[id] = { total: h('strong'), riscos: h('span') };
    return h('button', { type: 'button', classe: 'gtg', 'data-id': id, onclick: () => somar(id) },
      h('span', { classe: 'gtg-mais' }, `+${estado.config.gtg[id]}`),
      h('span', { classe: 'gtg-nome' }, e.nome, l.riscos),
      h('span', { classe: 'gtg-total' }, l.total, 'hoje'));
  });
  ecra.replaceChildren(cabecalho, ...botoes, anular);
  atualizar();
}
