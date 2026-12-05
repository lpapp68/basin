// basin.equora.institute/kiemelt-ugynok.json → az ütemezett ügynök választása a főoldal „Ma” blokkjához (2026-12-05).
//
// A választást a kiemelt-ugynok Worker (Cloudflare-időzítő, Claude API) az Erdőfigyelő R2-tárolójába írja; az
// Erdőfigyelő a /adat/kiemelt-ugynok-basin.json címen adja ki. A lap ugyanarról a címről kéri, ahonnan jön, így a CSP
// connect-src 'self' marad. A lap a választást csak érvényességi idő alatt és saját számellenőrzésével használja
// (kiemelt.js: ugynokErvenyes); 404 esetén a lap a saját sorrendjét mutatja.
const FORRAS = 'https://forest.equora.institute/adat/kiemelt-ugynok-basin.json';

export async function onRequestGet() {
  try {
    const r = await fetch(FORRAS, { cf: { cacheTtl: 120, cacheEverything: true } });
    if (!r.ok) throw new Error(String(r.status));
    return new Response(r.body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=120' } });
  } catch (e) {
    return new Response('{"hiba":"nincs_adat"}', { status: 404, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  }
}
