// basin.equora.institute — látogatottsági statisztika a szerveren (Plausible Events API), az Erdőfigyelő
// mintájára (forest: src/meres.js), 2026-11-01.
//
// A böngészőben mérőszkript nincs: a statisztika a lapkérésekből készül, a készülékre semmit sem ír, és onnan
// semmit sem olvas ki. A válasz után (waitUntil) a függvény elküldi a Plausible-nak a megnyitott lap címét, a
// hivatkozó oldalt, a böngésző azonosító sorát és az IP-cím álnevét. IPv4-nél az első három bájt marad
// (nagyjából városi szintű helymeghatározás), az utolsó a teljes cím napi titkos sóval képzett kivonatából jön;
// IPv6-nál az első 48 bit marad. A só a Pages-projekt titka (HASH_SALT); a nyilvános repóban nem szerepel.
//
// Kimarad: GPC- vagy DNT-jelzés, előtöltés, robotok és link-előnézetek, felhős adatközpontból jövő kérés és egy cím
// 10 másodpercen belüli negyedik utáni oldalbetöltése (2026-12-23). A _routes.json csak a HTML-lapokat
// engedi ide, így az adatfájlok, betűtípusok és képek kérése a függvényt el sem éri.
const PL_EVENT = 'https://plausible.io/api/event';
const PL_DOMAIN = 'basin.equora.institute';
const ROBOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|slack|curl|wget|python|httpx|go-http|java\/|okhttp|node-fetch|undici|axios|monitor|uptime|playwright|puppeteer/i;

// FELHŐS ADATKÖZPONT ÉS SŰRŰSÉG (2026-12-23, az Erdőfigyelő mintájára): a böngészőnek álcázott bejárók bérelt szerverről
// jönnek (2026-12-20: egy Google Cloud-cím 4 másodperc alatt 35 kérést küldött asztali Edge-névvel). Az innen jövő
// oldalbetöltés nem látogató. Kimarad szándékosan a Google fő hálózata (15169, 19527, 43515), a Cloudflare (13335, WARP),
// az Akamai (20940, 36183) és a Fastly (54113): ezeken valódi felhasználó is jön (iCloud Privát továbbítás, WARP).
const ADATKOZPONT_ASN = new Set([396982, 16509, 14618, 8075, 14061, 24940, 16276, 63949, 20473, 31898, 45102, 37963,
  132203, 136907, 51167, 9009, 60068, 212238, 202425, 49981, 197540]);
// Egy cím 10 másodperc alatt legfeljebb 4 oldalbetöltést küld. A Pages-függvénynek nincs adatbázisa: a számláló a futó
// példány memóriájában él — egy gyors sorozat ugyanarra a példányra fut, ezt fogja meg.
const SURU_DB = 4, SURU_ABLAK_MS = 10000, suru = new Map();
function suruSzabad(ip) {
  const most = Date.now();
  if (suru.size > 5000) for (const [k, v] of suru) if (most - v.t > SURU_ABLAK_MS) suru.delete(k);
  const v = suru.get(ip);
  if (!v || most - v.t > SURU_ABLAK_MS) { suru.set(ip, { t: most, n: 1 }); return true; }
  v.n += 1;
  return v.n <= SURU_DB;
}

function expandV6(ip) {
  const [a, b = ''] = ip.split('::');
  const head = a ? a.split(':') : [];
  const tail = ip.includes('::') ? (b ? b.split(':') : []) : [];
  const fill = ip.includes('::') ? Array(8 - head.length - tail.length).fill('0') : [];
  return [...head, ...fill, ...tail].slice(0, 8);
}

async function pseudoIp(ip, salt) {
  if (!ip || !salt) return '';
  const day = new Date().toISOString().slice(0, 10);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}|pl|${day}|${ip}`)));
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) { const q = ip.split('.'); return `${q[0]}.${q[1]}.${q[2]}.${h[0]}`; }
  if (ip.includes(':')) {
    const keep = expandV6(ip).slice(0, 3);
    const rest = Array.from({ length: 5 }, (_, i) => ((h[2 * i] << 8) | h[2 * i + 1]).toString(16));
    return [...keep, ...rest].join(':');
  }
  return '';
}

function kimarad(request) {
  const h = request.headers;
  const ua = h.get('user-agent') || '';
  if (!ua || ROBOT_UA.test(ua)) return 'robot';
  if (h.get('sec-gpc') === '1' || h.get('dnt') === '1') return 'jelzes';
  if (/prefetch|prerender/i.test(`${h.get('sec-purpose') || ''} ${h.get('purpose') || ''} ${h.get('x-moz') || ''}`)) return 'elotoltes';
  if (ADATKOZPONT_ASN.has(Number(request.cf?.asn))) return 'adatkozpont';
  if (!suruSzabad(h.get('cf-connecting-ip') || '')) return 'suru';
  return '';
}

function tisztaUrl(u) {
  try { const x = new URL(u); x.hash = ''; return x.toString(); } catch (e) { return null; }
}

async function kuld(request, env, url) {
  try {
    const headers = { 'content-type': 'application/json', 'user-agent': request.headers.get('user-agent') || '' };
    const pip = await pseudoIp(request.headers.get('cf-connecting-ip') || '', env.HASH_SALT);
    if (pip) headers['x-forwarded-for'] = pip;
    const ref = request.headers.get('referer');
    const r = await fetch(PL_EVENT, {
      method: 'POST', headers,
      body: JSON.stringify({ name: 'pageview', domain: PL_DOMAIN, url: tisztaUrl(url), referrer: (ref && tisztaUrl(ref)) || null }),
    });
    if (!r.ok) console.error(JSON.stringify({ msg: 'pl_event', status: r.status }));
  } catch (e) {
    console.error(JSON.stringify({ msg: 'pl_event_failed', err: String(e) }));
  }
}

export async function onRequest(context) {
  const { request, env } = context;
  const res = await context.next();
  try {
    if (request.method === 'GET') {
      const dest = request.headers.get('sec-fetch-dest');
      const lap = dest ? ['document', 'iframe'].includes(dest) : /text\/html/.test(request.headers.get('accept') || '');
      const jo = res.status === 304 || (res.status === 200 && (res.headers.get('content-type') || '').startsWith('text/html'));
      if (lap && jo && !kimarad(request)) context.waitUntil(kuld(request, env, request.url));
    }
  } catch (e) { /* a statisztika hibája sosem akasztja meg a lapot */ }
  return res;
}
