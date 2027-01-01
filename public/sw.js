/*
 * yHatePDF's service worker. Written by hand, no library.
 *
 * Its one job: keep a copy of what this browser has already fetched from this site, so that a tool
 * which was opened once opens and works with the network off.
 *
 * It only touches plain GET requests to this site. Everything else passes straight through and is
 * never stored: other sites, anything that is not a GET. None of your files ever
 * come through here, because your files are never requested from anywhere.
 *
 * Every build has its own cache, named after the build. A new build starts with an empty cache and
 * deletes the old ones, so an old page or engine is never served next to new code.
 */
const BUILD = new URL(location.href).searchParams.get("v") || "dev", CACHE = `yhatepdf-${BUILD}`;
// Never stored: this file, the extension's ZIP, and the page data the site fetches when you move between pages.
const LIVE = /^\/(sw\.js|downloads\/)/;
// The reader's own helpers for old fonts and for scans saved as JPEG 2000 or JBIG2, and qpdf, which opens files that are
// encrypted but need no password (bank statements, mostly). They are only asked for when a file needs them, which may be
// the day you have no connection. Kept as soon as the reader itself is.
const READER = ["jbig2.wasm", "openjpeg.wasm", "qcms_bg.wasm"].map(name => `/pdfjs/wasm/${name}`).concat(["FoxitDingbats.pfb", "FoxitFixed.pfb", "FoxitFixedBold.pfb", "FoxitFixedBoldItalic.pfb", "FoxitFixedItalic.pfb", "FoxitSerif.pfb", "FoxitSerifBold.pfb", "FoxitSerifBoldItalic.pfb", "FoxitSerifItalic.pfb", "FoxitSymbol.pfb", "LiberationSans-Bold.ttf", "LiberationSans-BoldItalic.ttf", "LiberationSans-Italic.ttf", "LiberationSans-Regular.ttf"].map(name => `/pdfjs/standard_fonts/${name}`), "/pdfjs/iccs/CGATS001Compat-v2-micro.icc", "/wasm/qpdf.wasm");
const ANY = { ignoreVary: true };

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith("yhatepdf-") && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));

const ours = url => url.origin === location.origin && !LIVE.test(url.pathname) && !url.searchParams.has("_rsc");
/** Store a good answer from this site. Anything else is handed on untouched. */
async function keep(key, response) {
  if (response.status === 200 && response.type === "basic") try { await (await caches.open(CACHE)).put(key, response.clone()); } catch { /* storage is full or switched off: the site works as before */ }
  return response;
}
/** Fetch and store what is not here yet. */
async function fill(paths) {
  const cache = await caches.open(CACHE);
  for (const path of paths) try { const url = new URL(path, location.origin); if (!ours(url) || await cache.match(url.href, ANY)) continue; await keep(url.href, await fetch(url.href)); } catch { /* offline, or gone: the next visit tries again */ }
}
/** Pages: the network first, so nobody is shown an old page while a new one exists. The stored copy is for when there is no network. */
async function page(request) {
  try { return await keep(request.url, await fetch(request)); }
  catch (offline) {
    const cache = await caches.open(CACHE), hit = await cache.match(request.url, ANY) ?? await cache.match(request.url, { ...ANY, ignoreSearch: true }); if (hit) return hit;
    if (request.mode !== "navigate") throw offline;
    return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>No internet | yHatePDF</title><body style="font:18px/1.5 system-ui,sans-serif;max-width:32em;margin:16vh auto;padding:0 22px;color:#17191b;background:#f4efe3"><h1 style="font-size:30px;line-height:1.15">No internet, and this page was never here</h1><p>Every page and tool you opened before works without a connection. This one you haven't opened on this device yet, so there is nothing to show.</p><p><a href="/" style="color:inherit;font-weight:700">The front page</a> should be around.</p></body></html>`, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}
/** Everything else from this site (scripts, styles, fonts, engines, pictures): the stored copy if there is one. Within one build these never change. */
async function part(request) {
  const hit = await (await caches.open(CACHE)).match(request.url, ANY); if (hit) return hit;
  return keep(request.url, await fetch(request));
}

self.addEventListener("fetch", event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== "GET" || !ours(url) || request.headers.has("range") || request.headers.has("rsc")) return; // not ours to answer: the browser does it, and nothing is stored
  if (url.pathname === "/pdf.worker.min.mjs") event.waitUntil(fill(READER));
  event.respondWith(request.mode === "navigate" || (request.headers.get("accept") || "").startsWith("text/html") ? page(request) : part(request));
});
// A page tells us what it had already loaded before this worker was in charge, so that is kept too.
self.addEventListener("message", event => { const list = event.data && event.data.keep; if (Array.isArray(list)) event.waitUntil(fill(list.filter(item => typeof item === "string").slice(0, 400))); });
