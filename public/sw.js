/*
 * Lets the site open from the home screen, even with a weak connection.
 *
 * What is kept: page shells, scripts, styles and the sample pictures.
 * What is never kept: prices and stock. Pages read those from the data store each
 * time they open, and requests to other sites (such as a future Supabase database)
 * or to /api are not touched here.
 */
const VERSION = "v1";
const PAGES = `pages-${VERSION}`;
const FILES = `files-${VERSION}`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      .then((cache) => cache.add(new Request("/", { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n !== PAGES && n !== FILES).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

/** Newest page from the network; the last saved copy only when offline. */
async function page(request) {
  const cache = await caches.open(PAGES);
  // Saved without the search text, so searches aren't stored and any search can open offline.
  const key = new URL(request.url).pathname;
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(key, response.clone());
    return response;
  } catch (error) {
    const saved = (await cache.match(key)) ?? (await cache.match("/"));
    if (saved) return saved;
    throw error;
  }
}

/** For files whose name changes whenever their content does. */
async function fixedFile(request) {
  const cache = await caches.open(FILES);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

/** For pictures that keep their name: try the network, fall back to the saved copy. */
async function picture(request) {
  const cache = await caches.open(FILES);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match(request);
    if (saved) return saved;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") event.respondWith(page(request));
  else if (url.pathname.startsWith("/_next/static/")) event.respondWith(fixedFile(request));
  else if (/^\/(sample|icons)\//.test(url.pathname)) event.respondWith(picture(request));
});
