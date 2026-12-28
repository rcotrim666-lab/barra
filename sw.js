// Service worker: guarda a app no telemóvel para abrir sem rede.
// IMPORTANTE: sempre que mudares algum ficheiro da app, aumenta a VERSAO.
// Sem isso, o telemóvel continua a usar os ficheiros antigos.
const VERSAO = 5;
const PREFIXO = 'barra-';
const CACHE = PREFIXO + VERSAO;

const FICHEIROS = [
  './',
  './manifest.webmanifest',
  './css/estilos.css',
  './js/app.js',
  './js/ui.js',
  './js/dados.js',
  './js/temporizador.js',
  './js/exercicios.js',
  './js/treino.js',
  './js/carga.js',
  './js/editor.js',
  './js/gtg.js',
  './js/volume.js',
  './js/skills.js',
  './js/peso.js',
  './js/resumo.js',
  './js/historico.js',
  './icones/icone-192.png',
  './icones/icone-512.png',
  './icones/icone-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // 'reload' ignora a cache HTTP, para não guardar versões antigas.
    await cache.addAll(FICHEIROS.map((f) => new Request(f, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // Só apaga caches desta app: em github.io, outros projetos partilham a origem.
    for (const nome of await caches.keys()) {
      if (nome.startsWith(PREFIXO) && nome !== CACHE) await caches.delete(nome);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const chave = e.request.mode === 'navigate' ? './' : e.request;
    return (await cache.match(chave)) || fetch(e.request);
  })());
});
