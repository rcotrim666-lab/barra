// Peças de interface partilhadas pelos ecrãs.

// Cria um elemento. O texto entra sempre como texto, nunca como HTML,
// por isso um ficheiro importado não consegue injetar código na página.
export function h(tag, props = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k === 'classe' ? 'class' : k, v);
  }
  el.append(...filhos.flat().filter((f) => f !== null && f !== undefined && f !== false));
  return el;
}

let relogioAviso;
export function avisar(texto) {
  const el = document.getElementById('aviso');
  el.textContent = texto;
  el.classList.add('visivel');
  clearTimeout(relogioAviso);
  relogioAviso = setTimeout(() => el.classList.remove('visivel'), 3000);
}

// Abre uma janela. `opcoes` é [{ rotulo, valor, classe, validar }].
// Devolve o valor escolhido, ou null se for fechada com "voltar".
export function janela(titulo, conteudo, opcoes) {
  return new Promise((resolver) => {
    let resposta = null;
    const dlg = h('dialog', { 'aria-label': titulo },
      h('h2', {}, titulo),
      conteudo,
      h('div', { classe: 'janela-botoes' }, opcoes.map((o) =>
        h('button', {
          type: 'button',
          classe: 'botao ' + (o.classe || ''),
          onclick: () => {
            if (o.validar && !o.validar()) return;
            resposta = o.valor;
            dlg.close();
          },
        }, o.rotulo))));
    dlg.addEventListener('close', () => { dlg.remove(); resolver(resposta); });
    document.body.append(dlg);
    dlg.showModal();
  });
}

export const formatarNumero = (n) => String(n).replace('.', ',');

// Campo numérico com − e +. Aceita vírgula ou ponto nos decimais.
export function contador({ rotulo, valor, min = 0, max = 999, passo = 1, decimal = false, casas = 2, aoMudar }) {
  let atual = valor;
  const mostrar = () => { campo.value = formatarNumero(atual); };
  const mudar = (n) => {
    const escala = decimal ? 10 ** casas : 1;
    atual = Math.min(max, Math.max(min, Math.round(n * escala) / escala));
    aoMudar(atual);
  };
  const campo = h('input', {
    type: 'text',
    inputmode: decimal ? 'decimal' : 'numeric',
    autocomplete: 'off',
    'aria-label': rotulo,
    onfocus: () => campo.select(),
    oninput: () => {
      const texto = campo.value.trim().replace(',', '.');
      if (texto !== '' && Number.isFinite(Number(texto))) mudar(Number(texto));
    },
    onblur: mostrar,
  });
  const botao = (sinal, nome) => h('button', {
    type: 'button', 'aria-label': `${nome} ${rotulo}`,
    onclick: () => { mudar(atual + (sinal === '+' ? passo : -passo)); mostrar(); },
  }, sinal);
  mostrar();
  return h('div', { classe: 'contador' }, botao('−', 'Diminuir'), campo, botao('+', 'Aumentar'));
}

// Grupo de botões em que só um fica escolhido. `lista` é [[valor, texto]].
export function opcoes(lista, escolhida, rotulo, aoEscolher) {
  const botoes = lista.map(([valor, texto]) => h('button', {
    type: 'button', 'aria-pressed': String(valor === escolhida),
    onclick: (e) => {
      botoes.forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      aoEscolher(valor);
    },
  }, texto));
  return h('div', { classe: 'opcoes', role: 'group', 'aria-label': rotulo }, botoes);
}

// Riscos de giz, em grupos de cinco: um por cada série feita.
export function riscos(n) {
  const NS = 'http://www.w3.org/2000/svg';
  const visiveis = Math.min(n, 25);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 170 22');
  svg.setAttribute('class', 'riscos');
  svg.setAttribute('aria-hidden', 'true');
  let d = '';
  for (let i = 0; i < visiveis; i++) {
    const x = Math.floor(i / 5) * 34 + 3;
    const p = i % 5;
    d += p === 4
      ? `M${x - 2} 17 L${x + 23} 5 `
      : `M${x + p * 6 + (i % 2)} 2 L${x + p * 6 + ((i + 1) % 3) * 0.7} 20 `;
  }
  const traco = document.createElementNS(NS, 'path');
  traco.setAttribute('d', d);
  svg.append(traco);
  return svg;
}
