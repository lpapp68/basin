// statikus.js — a főoldal JavaScript nélkül is olvasható változata, publikálás előtt (2026-12-10).
//
// A főoldal (fooldal.html) blokkjait a böngészőben a lap szkriptje tölti ki a data.js-ből. A keresők és az
// AI-asszisztensek olvasói JavaScript nélkül dolgoznak: nekik a „Ma” blokk helyén „Az adatok betöltése…” állt.
// Ez a lépés a publikálási mappában lefuttatja ugyanazt a szkriptet (ugyanazzal a minimális DOM-mal, mint a
// tesztfooldal.js), és az eredményt beírja a kiadott index.html-be:
//   • #ma      — a kiemelt megfigyelés (az ügynök érvényes választásával, ha elérhető);
//   • #kartyak — a négy kártya;
//   • #frisseg — a frissességi tábla (a „3 órája” jellegű, percre változó részek nélkül);
//   • a JSON-LD dateModified mezője és a sitemap.xml főoldali lastmod mezője az adat előállításának napjára.
// A böngészőben a lap szkriptje ugyanide rajzol, és betöltéskor felülírja. Hiba esetén a kiadott lap változatlan
// marad, a publikálás megy tovább: ez a lépés kiegészít, a lap működése a tesztfooldal.js dolga.
//
// Futtatás:  node statikus.js _publish
const fs = require("fs");
const path = require("path");

const dir = process.argv[2] || "_publish";
const UGYNOK = "https://basin.equora.institute/kiemelt-ugynok.json";

async function main() {
  const lap = path.join(dir, "index.html");
  let html = fs.readFileSync(lap, "utf8");
  const adat = JSON.parse(fs.readFileSync(path.join(dir, "data.json"), "utf8"));
  const blokkok = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const js = blokkok[blokkok.length - 1][1];

  // Az ügynök választása (ha most elérhető és érvényes, a lap szkriptje ezt teszi előre).
  let ugynok = null;
  try {
    const r = await fetch(UGYNOK, { signal: AbortSignal.timeout(8000), headers: { accept: "application/json" } });
    if (r.ok) ugynok = await r.json();
  } catch (e) { /* ügynök nélkül a lap saját sorrendje áll */ }

  const elemek = new Map();
  const elem = (id) => {
    if (!elemek.has(id)) elemek.set(id, { id, innerHTML: "", textContent: "", value: "", placeholder: "",
      addEventListener() {}, setAttribute() {} });
    return elemek.get(id);
  };
  global.window = { BASIN_DATA: adat, KIEMELT: require(path.resolve(__dirname, "kiemelt.js")) };
  global.document = { querySelector: (s) => elem(String(s).replace(/^#/, "")), querySelectorAll: () => [] };
  global.location = { hash: "", protocol: "https:" };
  global.fetch = () => Promise.resolve({ ok: !!ugynok, json: () => Promise.resolve(ugynok) });
  new Function(js)();
  await new Promise((ok) => setTimeout(ok, 50));      // az ügynök válaszának feldolgozása (a lap .then-lánca)

  const ma = elem("ma").innerHTML.trim();
  const kartyak = elem("kartyak").innerHTML.trim();
  // A „3 órája”, „ma”, „tegnap” jellegű kor a lap megnyitásakor érvényes: a statikus változatban a dátum marad.
  const frisseg = elem("frisseg").innerHTML.replace(/<small>[^<]*<\/small>/g, "").trim();

  const csere = [
    ['<div class="ma" id="ma"><p class="nincs">Az adatok betöltése…</p></div>', `<div class="ma" id="ma">${ma}</div>`, ma.length > 40 && !/\{[a-zA-Z0-9_]+\}/.test(ma) && !/class="nincs"/.test(ma)],
    ['<div class="kartyak" id="kartyak"></div>', `<div class="kartyak" id="kartyak">${kartyak}</div>`, kartyak.length > 200 && !/class="nincs"/.test(kartyak)],
    ['<div class="frisseg" id="frisseg"></div>', `<div class="frisseg" id="frisseg">${frisseg}</div>`, frisseg.length > 100],
  ];
  let db = 0;
  for (const [mit, mire, jo] of csere) {
    if (!jo) { console.error(`  statikus: üres vagy hiányos blokk, kimarad: ${mit.slice(0, 40)}`); continue; }
    if (!html.includes(mit)) { console.error(`  statikus: a helye hiányzik a lapról: ${mit.slice(0, 40)}`); continue; }
    html = html.replace(mit, () => mire); db += 1;
  }
  const nap = /^\d{4}-\d{2}-\d{2}/.test(String(adat.generalva || "")) ? String(adat.generalva).slice(0, 10) : new Date().toISOString().slice(0, 10);
  html = html.replace(/("dateModified":\s*")[^"]*(")/, (m, a, b) => a + (adat.generalva || nap) + b);
  fs.writeFileSync(lap, html);

  // Sitemap: a főoldal tartalma az adattal együtt változik.
  const sm = path.join(dir, "sitemap.xml");
  if (fs.existsSync(sm)) {
    const x = fs.readFileSync(sm, "utf8");
    fs.writeFileSync(sm, x.replace(/(<loc>https:\/\/basin\.equora\.institute\/<\/loc>\s*<lastmod>)[^<]*(<\/lastmod>)/, (m, a, b) => a + nap + b));
  }
  const cim = (/<h3>([^<]*)<\/h3>/.exec(ma) || [])[1] || "";
  console.log(`  statikus: ${db}/3 blokk a főoldal HTML-jében (${ugynok ? "az ügynök válasza elérhető" : "ügynöki válasz nélkül"}) — „${cim}”`);
}

main().catch((e) => { console.error("  statikus: kimaradt —", (e && e.message) || e); }).finally(() => process.exit(0));
