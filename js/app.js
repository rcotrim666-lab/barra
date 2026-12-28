// Arranque e navegação entre separadores.
import { carregar, quandoFalharGravacao, quandoMudarFora } from './dados.js';
import { avisar } from './ui.js';
import * as gtg from './gtg.js';
import * as volume from './volume.js';
import * as skills from './skills.js';
import * as peso from './peso.js';
import * as historico from './historico.js';

const ECRAS = { gtg, volume, skills, peso, historico };
const ecra = document.getElementById('ecra');
const nav = document.getElementById('nav');
let atual = null;

function abrir(nome) {
  if (!Object.hasOwn(ECRAS, nome)) nome = 'gtg';
  if (atual !== nome) {
    ECRAS[atual]?.sair?.();
    window.scrollTo(0, 0);
    if (atual && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ecra.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' });
    }
  }
  atual = nome;
  for (const a of nav.children) {
    if (a.hash === '#' + nome) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  ECRAS[nome].mostrar(ecra);
}

nav.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (!a) return;
  e.preventDefault();
  // Substitui em vez de acumular: o botão "voltar" do Android sai logo da app.
  history.replaceState(null, '', a.hash);
  abrir(a.hash.slice(1));
});
window.addEventListener('hashchange', () => abrir(location.hash.slice(1)));

quandoFalharGravacao(() => avisar('Não foi possível guardar. Exporta uma cópia no Histórico.'));
const intactos = carregar();
abrir(location.hash.slice(1));
volume.iniciar();
if (!intactos) avisar('Os dados guardados estavam danificados e foram postos de parte.');
quandoMudarFora(() => abrir(atual));

// Ao voltar à app, o dia pode ter mudado.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') abrir(atual);
});

// Pede ao browser para não apagar os dados quando faltar espaço.
navigator.storage?.persist?.().catch(() => {});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((e) => console.error('Service worker:', e));
}
