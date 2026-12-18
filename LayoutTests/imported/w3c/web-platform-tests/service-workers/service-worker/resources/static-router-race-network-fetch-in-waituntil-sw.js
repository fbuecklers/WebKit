self.addEventListener('install', event => {
  event.waitUntil(event.addRoutes({
    condition: {requestMode: 'navigate'},
    source: 'race-network-and-fetch-handler'
  }));
  self.skipWaiting();
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

const outcomes = new Map();

// Resolves once the race network request for `key` has reached the server.
async function raceRequestArrived(url, key) {
  const readURL = new URL(url);
  readURL.search = `read&key=${key}`;
  for (let i = 0; i < 100; i++) {
    if (await (await fetch(readURL, {cache: 'no-store'})).json() > 0)
      return;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
}

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  const key = url.searchParams.get('key');
  if (url.searchParams.has('outcome')) {
    event.respondWith(outcomes.get(key).then(outcome => Response.json(outcome)));
    return;
  }
  if (event.request.mode !== 'navigate')
    return;

  // Answer like a cache hit, but only once the server has seen the race network request.
  const response = raceRequestArrived(url, key).then(
      () => new Response('cache', {headers: {'Content-Type': 'text/html'}}));
  const revalidate = () => fetch(event.request).then(response => response.text()).then(
      text => ({text}), error => ({error: String(error)}));
  let outcome;
  if (url.searchParams.get('order') === 'fetch-first') {
    outcome = revalidate();
    event.waitUntil(outcome);
    event.respondWith(response);
  } else {
    event.respondWith(response);
    outcome = response.then(() => new Promise(resolve => setTimeout(resolve, 100))).then(revalidate);
    event.waitUntil(outcome);
  }
  outcomes.set(key, outcome);
});
