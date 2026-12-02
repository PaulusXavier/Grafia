// Aumente o número a cada nova publicação: é a mudança neste arquivo que faz
// os aparelhos detectarem e aplicarem a atualização.
const CACHE_NAME = 'grafia-shell-d568b00f2b';

const SHELL_FILES = [
  './',
  './index.html',
  './style.css',
  './tema.css',
  './android.css',
  './app.js',
  './firebase-config.js',
  './paulus.v1.js',
  './paulus-grafia.js',
  './mascote.js',
  './corretor.js',
  './relogio.js',
  './login.js',
  './android.js',
  './produtividade.js',
  './spell/spell-worker.js',
  './conhecimento.json',
  './manifest.json',
  './icon-192.png',
  './icon-192-maskable.png',
  './icon-512.png',
  './icon-512-maskable.png'
];

// Cache "de dados": NÃO é apagado a cada publicação. Guarda o que quase nunca
// muda e é pesado — o dicionário do corretor (~5,5 MB) e o SDK do Firebase
// (URL com a versão no nome). Antes, o dicionário era baixado de novo a cada
// publicação e conferido na rede a cada abertura do app (gasto de dados e de
// bateria no celular). Se o dicionário mudar um dia, troque o número abaixo.
const DATA_CACHE = 'grafia-dados-v1';
const DATA_FILES = /\/spell\/(pt\.(aff|dic))$/;

// SDK do Firebase (mesma versão de app.js e firebase-config.js). Pré-carregado
// para o app abrir offline mesmo se o aparelho ficar sem internet logo após a
// primeira visita. Os módulos internos dele são guardados na primeira abertura
// já controlada pelo service worker.
const SDK_FILES = [
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js'
];

const SPELL_FILES = ['./spell/pt.aff', './spell/pt.dic'];
function economiaDeDados() {
  return !!(self.navigator && self.navigator.connection && self.navigator.connection.saveData);
}

self.addEventListener('install', (event) => {
  event.waitUntil(Promise.all([
    caches.open(CACHE_NAME).then((cache) =>
      // Um a um: se um ícone faltar, o resto continua sendo guardado
      // (addAll falharia por inteiro). cache:'reload' ignora o cache HTTP do
      // GitHub Pages e garante arquivos realmente novos.
      Promise.allSettled(
        SHELL_FILES.map((url) => cache.add(new Request(url, { cache: 'reload' })))
      ).then((results) => {
        results.forEach((r, i) => {
          if (r.status === 'rejected') console.warn('Não foi possível guardar em cache:', i, r.reason);
        });
      })
    ),
    caches.open(DATA_CACHE).then((cache) =>
      Promise.allSettled(
        // Só baixa o que ainda não está guardado. Com "Economia de dados" ligada
        // no Android o dicionário fica para quando o Corretor for usado.
        SDK_FILES.concat(economiaDeDados() ? [] : SPELL_FILES)
          .map((url) => cache.match(url).then((hit) => hit || cache.add(new Request(url, { cache: 'reload' }))))
      )
    )
  ]));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== DATA_CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Cache-first com atualização em segundo plano (stale-while-revalidate).
// Chamadas ao Firebase (Auth/Firestore) vão direto à rede: o SDK do Firestore
// cuida do cache/fila offline. O SDK em si (gstatic.com) é guardado acima.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const isFirebaseApi = url.hostname.includes('firebase') || url.hostname.includes('googleapis');
  if (isFirebaseApi || event.request.method !== 'GET') return;

  // Dicionário e SDK (versionados): cache primeiro e, se já estiver guardado, nem
  // vai à rede. Só baixa na primeira vez.
  const isFixed = DATA_FILES.test(url.pathname) || url.hostname === 'www.gstatic.com';
  if (isFixed) {
    event.respondWith(
      caches.open(DATA_CACHE).then((cache) =>
        cache.match(event.request).then((hit) => hit ||
          fetch(event.request).then((response) => {
            if (response && response.ok) cache.put(event.request, response.clone());
            return response;
          })
        )
      )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkFetch); // deixa a atualização terminar em segundo plano
        return cached;
      }

      return networkFetch.then((response) => {
        if (response) return response;
        if (event.request.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      });
    })
  );
});
