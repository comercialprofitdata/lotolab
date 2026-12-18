// =========================================================================
// LOTOLAB — SERVICE WORKER v1.0
// Estratégia: Cache-First para assets estáticos, Network-First para dados
// =========================================================================

const CACHE_NAME = 'loterias-nasa-pro-v20261218.2';
const CACHE_STATIC = 'nasa-static-v20261218.2';

// Assets críticos para funcionamento offline
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './favicon.svg',
  './icon-192.png',
  './icon-light-192.png',
  './icon-512.png',
  './supabase/config.js',
  './css/app.css',
  './css/fluxo-jogo.css',
  './css/gerar-simplificado.css',
  './css/redesign.css',
  './css/tailwind.css',
  './js/analisar-numeros.js',
  './js/app.js',
  './js/assinatura.js',
  './js/boas-vindas.js',
  './js/fechamento-tabela.js',
  './js/fechamento-motor.js',
  './js/fechar.js',
  './js/consentimento.js',
  './js/cadastro.js',
  './js/caixa-api.js',
  './js/carteira-gestao.js',
  './js/push-real.js',
  './js/conferencia-real.js',
  './js/conta.js',
  './js/error-trap.js',
  './js/eventos.js',
  './js/jornada.js',
  './js/feedback-testadores.js',
  './js/fluxo-jogo.js',
  './js/quiz-noticias.js',
  './js/tela-gerar.js',
  './js/bolao.js',
  './js/gastos.js',
  './js/historico-oficial.js',
  './js/historico-real.js',
  './js/instalar.js',
  './js/lead-capture.js',
  './js/mega-virada.js',
  './js/menu-fix.js',
  './js/micro-interactions.js',
  './js/migrar-app.js',
  './js/oauth-login.js',
  './js/painel-dono.js',
  './js/painel-jornada.js',
  './js/redesign.js',
  './js/ritual.js',
  './js/science-gate.js',
  './js/simulador-retrospectivo.js',
  './js/sorteios-reais.js',
  './js/testadores-vip.js',
  './js/volante-impressao.js',
  './js/whatsapp-share.js',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;900&display=swap'
];

// =========================================================================
// INSTALL: Pré-cacheia todos os assets críticos
// =========================================================================
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_STATIC).then((cache) => {
      // Tenta cachear assets críticos, ignora falhas individuais
      return Promise.allSettled(
        ASSETS_TO_CACHE.map(url =>
          cache.add(url).catch(() => console.warn('[SW] Falha ao cachear:', url))
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// =========================================================================
// ACTIVATE: Limpa caches antigos e toma controle imediato
// =========================================================================
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_STATIC && cacheName !== CACHE_NAME) {
            console.log('[SW] Removendo cache antigo:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      return self.clients.claim(); // Controla todas as abas abertas imediatamente
    })
  );
});

// =========================================================================
// FETCH: Estratégia Cache-First para assets, Network-First para APIs externas
// =========================================================================
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Ignora requisições de extensões de navegador
  if (!event.request.url.startsWith('http')) return;

  // Anúncios (AdSense) e medição (Analytics) do Google passam direto pela rede, sem cache.
  if (/(googlesyndication|doubleclick|googleadservices|adtrafficquality|googletagmanager|google-analytics)\./.test(url.hostname)) return;

  // Para APIs externas (Caixa, etc.) — Network-First com fallback
  const isApiRequest = url.hostname !== self.location.hostname &&
    !url.hostname.includes('cdn.tailwindcss.com') &&
    !url.hostname.includes('fonts.googleapis.com') &&
    !url.hostname.includes('github.io');

  if (isApiRequest) {
    event.respondWith(
      fetch(event.request)
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Para HTML/navegação — Network-First com fallback offline (sempre puxa a versão mais nova do app)
  const isLocal = url.hostname === self.location.hostname || url.hostname.includes('github.io');
  const isVersionedAsset = isLocal && url.search.includes('v=') && /\.(js|css)$/i.test(url.pathname);
  const isStaticMedia = /\.(png|webp|svg|ico|woff2?|jpg|jpeg)$/i.test(url.pathname);

  if (isVersionedAsset || isStaticMedia) {
    event.respondWith(
      caches.open(CACHE_STATIC).then((cache) =>
        cache.match(event.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          return fetch(event.request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              cache.put(event.request, networkResponse.clone());
            }
            return networkResponse;
          });
        })
      ).catch(() => caches.match(event.request, { ignoreSearch: true }))
    );
    return;
  }

  if (isLocal) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_STATIC).then((cache) => cache.put(event.request, clone));
          }
          return networkResponse;
        })
        .catch(async () => {
          const guardado = await caches.match(event.request, { ignoreSearch: true });
          if (guardado) return guardado;
          if (event.request.mode === 'navigate') return caches.match('./index.html');
          return new Response('', { status: 503, statusText: 'Sem internet' });
        })
    );
    return;
  }

  // Para imagens e CDNs — Cache-First com atualização em background
  event.respondWith(
    caches.open(CACHE_STATIC).then((cache) => {
      return cache.match(event.request).then((cachedResponse) => {
        const fetchPromise = fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              cache.put(event.request, networkResponse.clone());
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        // Retorna cache imediatamente se disponível; atualiza em background
        return cachedResponse || fetchPromise;
      });
    })
  );
});

// =========================================================================
// PUSH NOTIFICATIONS (Preparado para alertas de concurso)
// =========================================================================
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { body: event.data.text() };
    }
  }
  const title = data.title || '🎯 LotoLab';
  const options = {
    body: data.body || 'Novo resultado disponível!',
    icon: './icon-192.png',
    badge: './icon-192.png',
    tag: data.tag || 'lotolab-notification',
    requireInteraction: false,
    data: { url: data.url || './' }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const alvo = event.notification?.data?.url || './';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          return;
        }
      }
      if (clients.openWindow) return clients.openWindow(alvo);
    })
  );
});

console.log('[SW] LotoLab Service Worker v1.0 — Operacional!');
