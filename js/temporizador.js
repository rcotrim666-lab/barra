// Som, vibração, ecrã ligado e formatos de tempo.

let audio;
// Os browsers só deixam tocar som depois de um toque no ecrã.
export function prepararSom() {
  const Contexto = window.AudioContext || window.webkitAudioContext;
  if (!Contexto) return;
  audio ??= new Contexto();
  if (audio.state !== 'running') audio.resume().catch(() => {});
}

function tom(frequencia, inicio, duracao) {
  const t = audio.currentTime + inicio;
  const osc = audio.createOscillator();
  const vol = audio.createGain();
  osc.frequency.value = frequencia;
  vol.gain.setValueAtTime(0.0001, t);
  vol.gain.exponentialRampToValueAtTime(0.6, t + 0.01);
  vol.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
  osc.connect(vol).connect(audio.destination);
  osc.start(t);
  osc.stop(t + duracao);
}
export function sinalCurto() {
  if (audio?.state === 'running') tom(660, 0, 0.12);
}
export function sinalFinal() {
  if (audio?.state === 'running') { tom(880, 0, 0.2); tom(880, 0.28, 0.2); tom(1175, 0.56, 0.45); }
  navigator.vibrate?.([250, 100, 250, 100, 500]);
}

// Mantém o ecrã ligado enquanto houver pelo menos um motivo.
const motivos = new Set();
let bloqueio = null;
let aPedir = false;
export async function ecraLigado(motivo, ligar) {
  if (ligar) motivos.add(motivo); else motivos.delete(motivo);
  await atualizarEcra();
}
async function atualizarEcra() {
  if (!motivos.size) { const b = bloqueio; bloqueio = null; await b?.release(); return; }
  if (bloqueio || aPedir || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  aPedir = true;
  try {
    bloqueio = await navigator.wakeLock.request('screen');
    bloqueio.addEventListener('release', () => { bloqueio = null; });
  } catch { /* bateria fraca ou sem permissão: a app funciona na mesma */ }
  aPedir = false;
  if (!motivos.size) atualizarEcra();
}
// O Android liberta o bloqueio quando se sai da app: pede-se de novo ao voltar.
document.addEventListener('visibilitychange', atualizarEcra);

export function relogio(segundos) {
  const s = Math.max(0, Math.ceil(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export function tempoSkill(segundos) {
  const decimos = Math.floor(segundos * 10 + 1e-6);
  const min = Math.floor(decimos / 600);
  const s = Math.floor(decimos / 10) % 60;
  return min
    ? `${min}:${String(s).padStart(2, '0')},${decimos % 10}`
    : `${s},${decimos % 10} s`;
}
