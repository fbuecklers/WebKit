const rule = new URL(location.href).searchParams.get('rule');

self.addEventListener('install', event => {
  if (rule === 'race')
    event.waitUntil(event.addRoutes({condition: {requestMode: 'navigate'}, source: 'race-network-and-fetch-handler'}));
  self.skipWaiting();
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

const outcomes = new Map();

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  const key = url.searchParams.get('key');
  if (url.searchParams.has('outcome')) {
    event.respondWith((outcomes.get(key) ?? Promise.resolve({fetch: 'missing'})).then(outcome => Response.json(outcome)));
    return;
  }
  if (event.request.mode !== 'navigate')
    return;

  const revalidate = () => fetch(event.request).then(response => response.text()).then(
      body => ({fetch: 'ok', body}),
      error => ({fetch: 'error', message: String(error)}));
  const cached = new Response('<!DOCTYPE html>cache', {headers: {'Content-Type': 'text/html'}});
  let outcome;
  if (url.searchParams.get('order') === 'fetch-first') {
    outcome = revalidate();
    event.waitUntil(outcome);
    event.respondWith(cached);
  } else {
    event.respondWith(cached);
    outcome = new Promise(resolve => setTimeout(resolve, 100)).then(revalidate);
    event.waitUntil(outcome);
  }
  outcomes.set(key, outcome);
});
