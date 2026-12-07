/* kiemelt.js — a főoldal „Ma” blokkja: melyik konkrét megfigyelés álljon elöl (2026-12-05).

   Minden jelölt egy helyhez és számhoz kötött tény a data.json-ból. A sorrend:
       pont = meglepetés (bit) × frissesség
   • meglepetés: −log2 p, ahol p azt becsli, milyen gyakori az ilyen érték. A becslés módja jelöltenként
     a `p_forras` mezőben olvasható (pl. „a 694 kút közül a legnagyobb süllyedés” → p = 1/694).
   • frissesség: exp(−kor/τ), alsó korlátja 0,3: a lassan változó állapot hátrébb kerül, de jelölt mindig marad.
   A böngészőben ehhez jön az újdonság (amit a látogató 1 óránál régebben és 3 napon belül már látott: ×0,1),
   és az ütemezett ügynök választása (/kiemelt-ugynok.json), amíg érvényes.

   Az ügynök csak megfogalmazást ad: a {kulcs} helyekre a lap a mindenkori adatot írja, a szövegében más szám
   nem állhat (ugynokErvenyes). Így minden szám forrása a data.json.

   Böngészőben: window.KIEMELT · Node-ban: require("./kiemelt.js") · a felhős ügynök (kiemelt-ugynok Worker) beépítve használja
   © 2026 i-Tango Tanácsadó Kft. (EQUORA Institute) */
(function (gyoker, gyar) {
  if (typeof module === "object" && module.exports) module.exports = gyar();
  else gyoker.KIEMELT = gyar();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const V = 1;
  // Sablonváltozat a jelölt azonosítójában (2026-12-07). Ha egy jelölt mondata vagy egy {kulcs} értékének alakja megváltozik,
  // az azonosító is változik: így a régi sablonra írt ügynöki szöveg (a Worker a kiemelt.js-t kitételkor beépíti) nem kerülhet
  // az új értékek mellé, és a Worker újrakitételéig ezeknél a jelölteknél a lap a saját sablonját mutatja.
  const SV = { valtozas: 2, fagy: 2, eso: 2 };
  const azon = (fajta, kulcs) => `${fajta}${SV[fajta] > 1 ? "." + SV[fajta] : ""}:${kulcs}`;
  const RHONAP = ["jan.", "febr.", "márc.", "ápr.", "máj.", "jún.", "júl.", "aug.", "szept.", "okt.", "nov.", "dec."];
  const HONAP = ["január", "február", "március", "április", "május", "június", "július", "augusztus", "szeptember", "október", "november", "december"];

  const fmt = (v, d = 0) => Number(v).toLocaleString("hu-HU", { minimumFractionDigits: d, maximumFractionDigits: d });
  const ej = (v, d = 0) => (v < 0 ? "−" : "") + fmt(Math.abs(v), d);
  const BIT = (p) => -Math.log2(Math.min(1, Math.max(1e-9, p)));
  const fris = (kor, tau) => Math.max(0.3, Math.exp(-Math.max(0, kor) / Math.max(1e-6, tau)));
  const nap = (s) => { const m = /(\d{4})[-.](\d{2})[-.](\d{2})/.exec(s || ""); return m ? `${RHONAP[+m[2] - 1]} ${+m[3]}.` : ""; };
  const honap = (s) => { const m = /(\d{4})-(\d{2})/.exec(s || ""); return m ? `${m[1]}. ${HONAP[+m[2] - 1]}` : ""; };
  const datumMs = (s) => { const m = /(\d{4})[-.](\d{2})[-.](\d{2})/.exec(s || ""); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
  const korNap = (s, most) => { const t = datumMs(s); return isNaN(t) ? 0 : Math.max(0, (most - t) / 864e5); };
  // Normál eloszlás felső farka (Abramowitz–Stegun 7.1.26).
  const farok = (z) => {
    const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
    const erfc = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-x * x);
    return z >= 0 ? erfc / 2 : 1 - erfc / 2;
  };
  const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
  const kvartilis = (a, q) => { const s = [...a].sort((x, y) => x - y); if (!s.length) return NaN; const i = (s.length - 1) * q, lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
  // A legkilógóbb érték ritkasága a társai között: a robusztus z-pont farka, de legalább 1/N (az N társ közül egy).
  const ritkasag = (x, tarsak) => {
    const n = tarsak.length; if (n < 3) return 0.5;
    const med = median(tarsak), iqr = kvartilis(tarsak, 0.75) - kvartilis(tarsak, 0.25);
    const sz = iqr > 0 ? iqr / 1.349 : 1;
    return Math.max(1 / n, Math.min(1, 2 * farok(Math.abs(x - med) / sz)));
  };

  // -nál/-nél a helynévhez: az utolsó nem i/í magánhangzó dönt; a záró a/e megnyúlik (Gyula → Gyulánál).
  const nal = (nev) => {
    const s = String(nev || "").trim(); let mely = false;
    for (let i = s.length - 1; i >= 0; i--) {
      const c = s[i].toLowerCase();
      if ("aáoóuú".includes(c)) { mely = true; break; }
      if ("eéöőüű".includes(c)) break;
    }
    const veg = mely ? "nál" : "nél";
    if (/a$/.test(s)) return s.slice(0, -1) + "á" + veg;
    if (/e$/.test(s)) return s.slice(0, -1) + "é" + veg;
    return s + veg;
  };
  const nevelo = (s, nagy) => (/^[aáeéiíoóöőuúüű]/i.test(String(s || "")) ? (nagy ? "Az" : "az") : (nagy ? "A" : "a")) + " " + s;
  // Kútnév → település: „Tiszajenő Cs 56/2” → „Tiszajenő”, „Mesterszállás 003951” → „Mesterszállás”.
  const telepules = (nev) => String(nev || "").split(/\s+/).filter((t, i) => i === 0 || !/\d|^Cs$|^K$|^[A-Z]{1,3}$/.test(t)).join(" ").replace(/[,;]+$/, "");
  const cm = (v) => `${ej(v)} cm`;

  function jeloltek(D, most) {
    most = most || Date.now();
    D = D || {};
    const L = [];
    const add = (j) => {
      try {
        j.bit = +BIT(j.p).toFixed(2);
        j.frisseseg = +fris(j.kor_nap || 0, j.tau || 1).toFixed(3);
        j.pont = +(j.bit * j.frisseseg).toFixed(3);
        L.push(j);
      } catch (e) { /* egy hibás jelölt nem állítja meg a többit */ }
    };
    const proba = (f) => { try { f(); } catch (e) { /* hiányzó adatág: a jelölt kimarad */ } };
    const BAL = ((D.egyenleg || {}).referencia || {}).terfogat_km3 || 1.9;
    const M = (D.mercek || []).filter((m) => m && m.nev && m.utolso_cm != null);
    const nM = (D.mercek || []).length;

    // 1. Rekord alatti (fölötti) vízállás egy főmércén.
    proba(() => {
      const kis = M.filter((m) => m.rekord_alatt || (m.lkv_cm != null && m.utolso_cm < m.lkv_cm));
      const nagyv = M.filter((m) => m.lnv_cm != null && m.utolso_cm > m.lnv_cm);
      for (const [lista, also] of [[kis, true], [nagyv, false]]) {
        lista.forEach((m) => {
          const v = m.valtozas_24h_cm;
          const tobbi = lista.filter((x) => x !== m).map((x) => `${x.folyo}, ${x.nev}`);
          const sz = v == null ? "" : Math.abs(v) < 2 ? "alig változott" : `${fmt(Math.abs(v))} cm-t ${v > 0 ? "emelkedett" : "apadt"}`;
          add({
            id: `rekord:${also ? "kis" : "nagy"}:${m.folyo}:${m.nev}`, fajta: "rekord",
            sablon: {
              cim: `{folyo_A} {hely_nal} a valaha mért ${also ? "legalacsonyabb" : "legmagasabb"} szint ${also ? "alatt" : "fölött"} jár a víz`,
              szoveg: `A vízállás most {szint}, az eddigi ${also ? "legalacsonyabb" : "legmagasabb"} {rekord} volt.` + (sz ? " Egy nap alatt {valtozas}." : ""),
              osszevetes: "A {n_merce} főmérce közül {rekord_hol}.",
            },
            ertekek: {
              folyo_A: nevelo(m.folyo, true), folyo: m.folyo, hely: m.nev, hely_nal: nal(m.nev), szint: cm(m.utolso_cm),
              rekord: cm(also ? m.lkv_cm : m.lnv_cm), kulonbseg: `${fmt(Math.abs(m.utolso_cm - (also ? m.lkv_cm : m.lnv_cm)))} cm`,
              ...(sz ? { valtozas: sz } : {}), n_merce: fmt(nM),
              rekord_hol: tobbi.length ? `${fmt(lista.length)} helyen jár így a víz; a többi: ${tobbi.join(" · ")}` : "csak itt jár így a víz",
            },
            p: 1 / (365 * 30), p_forras: "a mércén a mérések kezdete óta nem volt ilyen vízállás; becslés: 30 év napjai közül egy",
            kor_nap: 0, tau: 1, link: "/folyok", linkSz: "Megnézem a mércéket →", reteg: "talaj", adat_ido: m.utolso_ido || "",
          });
        });
      }
    });

    // 2. A legnagyobb napi vízállás-változás a főmércéken.
    proba(() => {
      const V2 = M.filter((m) => m.valtozas_24h_cm != null).sort((a, b) => Math.abs(b.valtozas_24h_cm) - Math.abs(a.valtozas_24h_cm));
      if (!V2.length) return;
      const m = V2[0], v = m.valtozas_24h_cm, a = Math.abs(v);
      if (a < 10) return;
      const m2 = V2[1];
      // A korábbi minimumhoz mért eltérés a kijelzett (egész cm-es) pontossággal: pozitív → fölött, negatív → alatt, 0 → eléri.
      const lkv = m.lkv_folott_cm, lkvK = lkv == null ? null : Math.round(Math.abs(lkv));
      add({
        id: azon("valtozas", `${m.folyo}:${m.nev}:${v > 0 ? "fel" : "le"}`), fajta: "valtozas",
        sablon: {
          cim: "{folyo_A} vízszintje {hely_nal} egy nap alatt {dv} {irany}.",
          szoveg: lkv == null ? "A vízállás most {szint}."
            : lkvK === 0 ? "A vízállás most {szint}, és ezzel eléri a korábban mért legalacsonyabb vízállást."
            : `A vízállás most {szint}, {lkv_folott} a korábban mért legalacsonyabb vízállás ${lkv > 0 ? "fölött" : "alatt"}.`,
          osszevetes: m2 ? "A {n_merce} főmérce közül itt változott a legtöbbet; a második {masodik}: {masodik_dv}." : "A {n_merce} főmérce közül itt változott a legtöbbet.",
        },
        ertekek: {
          folyo_A: nevelo(m.folyo, true), folyo: m.folyo, hely: m.nev, hely_nal: nal(m.nev), dv: `${fmt(a)} centimétert`,
          irany: v > 0 ? "emelkedett" : "apadt", szint: cm(m.utolso_cm), n_merce: fmt(nM),
          ...(lkvK ? { lkv_folott: `${fmt(lkvK)} cm-rel` } : {}),
          ...(m2 ? { masodik: `${nevelo(m2.folyo, false)} ${nal(m2.nev)}`, masodik_dv: `${fmt(Math.abs(m2.valtozas_24h_cm))} cm-t ${m2.valtozas_24h_cm > 0 ? "emelkedett" : "apadt"}` } : {}),
        },
        p: Math.exp(-a / 15), p_forras: "a napi vízállás-változás nagysága 15 cm-es skálájú exponenciális eloszlással becsülve",
        kor_nap: 0, tau: 1, link: "/folyok", linkSz: "Megnézem a mércéket →", reteg: "talaj", adat_ido: m.utolso_ido || "",
      });
    });

    // 3. A legnagyobb talajvízszint-süllyedés (tízéves összevetés).
    proba(() => {
      const TW = D.talajviz; if (!TW || !Array.isArray(TW.leginkabb) || !TW.leginkabb.length) return;
      const k = TW.leginkabb[0], hely = telepules(k.nev);
      const k2 = TW.leginkabb.find((x) => telepules(x.nev) !== hely);
      const tarsak = ((TW.terkep || []).map((x) => x.cm).filter((x) => x != null));
      const N = TW.kut_db || tarsak.length || 1;
      const p = tarsak.length >= 10 ? Math.max(1 / N, ritkasag(k.cm, tarsak)) : 1 / N;
      add({
        id: `talajviz:${k.nev}`, fajta: "talajviz",
        sablon: {
          cim: "{hely}: {mely} mélyebben van a talajvíz, mint {evek} éve",
          szoveg: k2 ? "A {n_kut} figyelt kút közül itt süllyedt a legtöbbet; a második {masodik}, {masodik_mely}." : "A {n_kut} figyelt kút közül itt süllyedt a legtöbbet.",
          osszevetes: "Az országos középérték {median}; {n_kut} kútból {n_mely} helyen lejjebb van a víz, mint {evek} éve.",
        },
        ertekek: {
          hely, mely: `${fmt(k.cm / 100, 2)} méterrel`, evek: fmt(TW.evek || 10), n_kut: fmt(N), n_mely: fmt(TW.melyult || 0),
          median: `${fmt((TW.sullyedes_cm || 0) / 100, 2)} m`,
          ...(k2 ? { masodik: telepules(k2.nev), masodik_mely: `${fmt(k2.cm / 100, 2)} m` } : {}),
        },
        p, p_forras: `a ${fmt(N)} figyelt kút közül a legnagyobb süllyedés: p = max(1/${N}, robusztus z-pont farka)`,
        kor_nap: 365, tau: 30, link: "/talaj", linkSz: "Megnézem a kutakat →", reteg: "kut", terkep_nev: k.nev, adat_ido: TW.datum || "",
      });
    });

    // 4. Talajfagy.
    proba(() => {
      const F = D.talajfagy; if (!F || !F.fagyott_10cm || !F.legmelyebb) return;
      const ho = +((/\d{4}-(\d{2})/.exec(F.adat_ido || "") || [])[1] || 0);
      const p = [12, 1, 2].includes(ho) ? 0.5 : [11, 3].includes(ho) ? 0.15 : 0.03;
      const tobbi = (F.leghidegebb || []).filter((x) => x && x.fagy_cm != null && x.nev !== F.legmelyebb.nev).map((x) => x.nev).slice(0, 5);
      add({
        id: azon("fagy", `${F.legmelyebb.nev}:${String(F.adat_ido || "").slice(0, 10)}`), fajta: "fagy",
        sablon: {
          cim: "{hely} – {mely} mélységben is fagyott a talaj",
          szoveg: "Most {n_fagy} mérőállomáson fagyott a talaj 10 centiméteren, {n_all} közül; az elmúlt 24 órában {n_24} helyen.",
          osszevetes: tobbi.length ? "Fagyott még: {tobbi}." : "{n_all} állomás méri a talaj hőmérsékletét 10 centiméteren.",
        },
        ertekek: {
          hely: F.legmelyebb.nev, mely: `${fmt(F.legmelyebb.cm)} centiméter`, n_fagy: fmt(F.fagyott_10cm), n_all: fmt(F.allomas),
          n_24: fmt(F.fagyott_10cm_24h != null ? F.fagyott_10cm_24h : F.fagyott_10cm),
          ...(tobbi.length ? { tobbi: tobbi.join(", ") } : {}),
        },
        p, p_forras: "évszakos becslés: decembertől februárig minden második napon, novemberben és márciusban ritkán fagy a talaj 10 cm-en",
        kor_nap: 0, tau: 1, link: "/beszivargas", linkSz: "Megnézem a fagyot és a havat →", reteg: "talaj", adat_ido: F.adat_ido || "",
      });
    });

    // 5. A hóban tárolt víz a Duna vízgyűjtőjén.
    proba(() => {
      const HK = D.hokeszlet; const DN = HK && HK.vizgyujtok && HK.vizgyujtok["Duna-Nagymaros"];
      if (!DN || !(DN.km3 > 0.01)) return;
      const TS = HK.vizgyujtok["Tisza-Szeged"];
      const dv = HK.valtozas_km3 && HK.valtozas_km3["Duna-Nagymaros"];
      const p = dv != null ? Math.exp(-Math.abs(dv) / 0.1) : 0.5;
      const bal = DN.km3 / BAL;
      add({
        id: `ho:${HK.eszleles}`, fajta: "ho",
        sablon: {
          cim: "A Duna vízgyűjtőjén Nagymarosig {km3} víz van hóban: {balaton}",
          szoveg: "A {terulet} négyzetkilométeres vízgyűjtőn ez négyzetméterenként átlagosan {mm} liter." + (TS ? " A Tisza vízgyűjtőjén Szegedig {tisza}." : ""),
          osszevetes: dv != null ? "Egy nap alatt {dkm3} {dirany}." : "Egy Balaton kb. {balaton_km3} víz.",
        },
        ertekek: {
          km3: `${fmt(DN.km3, 1)} km³`, balaton: bal >= 0.95 ? `kb. ${fmt(bal, 1)} Balatonnyi` : `egy Balaton kb. ${fmt(bal * 100)}%-a`,
          terulet: fmt(DN.terulet_km2), mm: fmt(DN.atlag_mm, 1), balaton_km3: `${fmt(BAL, 1)} km³`,
          ...(TS ? { tisza: `${fmt(TS.km3, 2)} km³` } : {}),
          ...(dv != null ? { dkm3: `${fmt(Math.abs(dv), 2)} km³-rel`, dirany: dv > 0 ? "nőtt" : "fogyott" } : {}),
        },
        p, p_forras: dv != null ? "a napi változás 0,1 km³-es skálájú exponenciális eloszlással becsülve" : "évszakos állapot, p = 0,5",
        kor_nap: korNap(HK.eszleles, most), tau: 2, link: "/beszivargas", linkSz: "Megnézem a havat és a fagyot →", reteg: "talaj", adat_ido: HK.eszleles || "",
      });
    });

    // 6–7. A talaj vízhiánya: a legszárazabb állomás és a legnagyobb heti változás.
    proba(() => {
      const TV = D.talaj_vizhiany; if (!TV || !Array.isArray(TV.allomasok)) return;
      const A = TV.allomasok.filter((a) => a && a.hiany_mm != null);
      if (A.length < 10) return;
      const szaraz = [...A].sort((a, b) => b.hiany_mm - a.hiany_mm)[0];
      const het = A.filter((a) => Array.isArray(a.sorozat) && a.sorozat.length >= 8)
        .map((a) => ({ a, d: a.sorozat[a.sorozat.length - 1] - a.sorozat[a.sorozat.length - 8] }));
      const atlagD = het.length ? het.reduce((s, x) => s + x.d, 0) / het.length : null;
      const atlagSz = atlagD == null ? "" : Math.abs(atlagD) < 1 ? "alig változott" : `${fmt(Math.abs(atlagD))} literrel ${atlagD < 0 ? "csökkent" : "nőtt"}`;
      add({
        id: `szaraz:${szaraz.nev}`, fajta: "szaraz",
        sablon: {
          cim: "{hely}: {mm} víz hiányzik négyzetméterenként a talaj felső 80 centiméteréből",
          szoveg: "A {n} mérőállomás közül itt a legszárazabb a talaj.",
          osszevetes: "Az országos átlag {atlag}" + (atlagSz ? "; egy hét alatt átlagosan {atlag_het} a hiány." : "."),
        },
        ertekek: { hely: szaraz.nev, mm: `${fmt(szaraz.hiany_mm, 1)} liter`, n: fmt(TV.allomas_db || A.length), atlag: `${fmt(TV.atlag_mm, 1)} liter`, ...(atlagSz ? { atlag_het: atlagSz } : {}) },
        p: ritkasag(szaraz.hiany_mm, A.map((a) => a.hiany_mm)), p_forras: `a ${A.length} állomás közül a legnagyobb hiány: p = max(1/N, robusztus z-pont farka)`,
        kor_nap: 30, tau: 10, link: "/talaj", linkSz: "Megnézem, hol a legszárazabb →", reteg: "talaj", terkep_nev: szaraz.nev, adat_ido: TV.datum || "",
      });
      if (het.length >= 10) {
        const x = [...het].sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
        if (Math.abs(x.d) >= 3) {
          add({
            id: `talajhet:${x.a.nev}:${x.d < 0 ? "le" : "fel"}:${TV.datum}`, fajta: "talajhet",
            sablon: {
              cim: "{hely}: egy hét alatt {d} {irany} a talaj vízhiánya",
              szoveg: "Most {mm} víz hiányzik négyzetméterenként a talaj felső 80 centiméteréből.",
              osszevetes: "A {n} állomás közül itt változott a legtöbbet; az országos átlag {atlag}" + (atlagSz ? ", egy hét alatt átlagosan {atlag_het}." : "."),
            },
            ertekek: { hely: x.a.nev, d: `${fmt(Math.abs(x.d), 1)} literrel`, irany: x.d < 0 ? "csökkent" : "nőtt", mm: `${fmt(x.a.hiany_mm, 1)} liter`, n: fmt(het.length), atlag: `${fmt(TV.atlag_mm, 1)} liter`, ...(atlagSz ? { atlag_het: atlagSz } : {}) },
            p: ritkasag(x.d, het.map((y) => y.d)), p_forras: `a ${het.length} állomás heti változásai közül a legnagyobb: p = max(1/N, robusztus z-pont farka)`,
            kor_nap: korNap(TV.datum, most), tau: 3, link: "/talaj", linkSz: "Megnézem a talajt →", reteg: "talaj", terkep_nev: x.a.nev, adat_ido: TV.datum || "",
          });
        }
      }
      // Tartalék: az országos átlag mindig jelölt, így a blokk sosem marad üres.
      add({
        id: `talajatlag:${TV.datum}`, fajta: "talajatlag",
        sablon: {
          cim: "A talaj felső 80 centiméteréből átlagosan {atlag} víz hiányzik négyzetméterenként",
          szoveg: "Ennyi beszivárgó eső kell, hogy a gyökérzóna megteljen. Az érték {n} mérőállomás átlaga ({datum}).",
          osszevetes: "A legszárazabb állomás {szaraz_hely}: {szaraz_mm}.",
        },
        ertekek: { atlag: `${fmt(TV.atlag_mm, 1)} liter`, n: fmt(TV.allomas_db || A.length), datum: nap(TV.datum), szaraz_hely: szaraz.nev, szaraz_mm: `${fmt(szaraz.hiany_mm, 1)} liter` },
        p: 0.5, p_forras: "állapotjelző, p = 0,5", kor_nap: 30, tau: 10, link: "/talaj", linkSz: "Megnézem, hol a legszárazabb →", reteg: "talaj", adat_ido: TV.datum || "",
      });
    });

    // 8. Friss eső útja a talajban (Duna–Tisza köze, szondák).
    proba(() => {
      const B = D.beszivargas, H = B && B.hatsag_osszeg;
      if (!H || !(H.P_atlag >= 8) || !Array.isArray(B.hatsag) || !B.hatsag.length) return;
      const kezdetek = B.hatsag.map((a) => a.kezd).filter(Boolean).sort();
      const vege = kezdetek[kezdetek.length - 1] || (B.ablak || [])[1];
      // Az időszak önálló érték; a dátum („dec. 3.”) a saját pontjával zárul, a cím ezért csak pont nélküli érték után tesz pontot.
      const napok = [...new Set(kezdetek.map(nap).filter(Boolean))];
      const idoszak = !napok.length ? "legutóbbi esőzés" : napok.length === 1 ? `az esőzés kezdete: ${napok[0]}`
        : `${napok[0]} – ${napok[napok.length - 1]} (az esőzések kezdőnapjai)`;
      // A talaj felső 75 cm-ének nettó változása a kijelzett (egész literes) pontossággal; a módszertan külön küszöböt nem rögzít.
      const dSk = Math.round(Math.abs(H.dS_atlag));
      const le = H.legmelyebb_eloszlas || {}, m75 = le["75"] || 0;
      add({
        id: azon("eso", kezdetek[0] || ""), fajta: "eso",
        sablon: {
          cim: "Átlagosan {P} eső hullott négyzetméterenként a Duna–Tisza közén. Időszak: {idoszak}" + (/\.$/.test(idoszak) ? "" : "."),
          szoveg: dSk === 0 ? "A talaj felső 75 centiméterének víztartalma a kijelzett pontosság mellett változatlan maradt."
            : `A talaj felső 75 centiméterében négyzetméterenként {dS_rel} ${H.dS_atlag > 0 ? "nőtt" : "csökkent"} a víz mennyisége.`,
          osszevetes: m75 ? "{n_all} mérőállomás közül {n_75} helyen a víz 75 centiméter mélyre is lejutott." : "{n_all} mérőállomás méri, milyen mélyre jut a víz.",
        },
        ertekek: { idoszak, P: `${fmt(H.P_atlag)} liter`, dS: `${fmt(dSk)} liter`, dS_rel: `${fmt(dSk)} literrel`, n_all: fmt(H.allomas_db || 0), ...(m75 ? { n_75: fmt(m75) } : {}) },
        p: Math.exp(-H.P_atlag / 8), p_forras: "a területi átlagos eső mennyisége 8 mm-es skálájú exponenciális eloszlással becsülve",
        kor_nap: korNap(vege, most), tau: 3, link: "/beszivargas", linkSz: "Megnézem, hogyan haladt lefelé a víz →", reteg: "eso", adat_ido: vege || "",
      });
    });

    // 9. Az ország vízkészlete egy év alatt (GRACE).
    proba(() => {
      const KV = D.keszlet_valtozas; const EA = KV && (KV.ev_atlag || (KV.idotavok || []).find((t) => t.cimke === "egy év"));
      if (!EA || EA.valtozas_km3 == null) return;
      const bal = EA.valtozas_km3 / BAL;
      const E21 = D.egyenleg && D.egyenleg.provenance === "muholdas" ? D.egyenleg.kumulalt_km3 : null;
      const veg = String(EA.most || EA.hova || "").split("–").pop();
      add({
        id: `keszlet:${veg}`, fajta: "keszlet",
        sablon: {
          cim: `Egy év alatt {balaton} vízzel lett ${bal < 0 ? "kevesebb" : "több"} az országban`,
          szoveg: "A két műhold a folyókban, a talajban és a mélyben lévő vizet együtt méri; a legutóbbi adat {honap} hónapjáról való.",
          osszevetes: E21 != null ? `2021 óta összesen kb. {balaton21} ${E21 < 0 ? "kevesebb" : "több"} a víz; egy Balaton kb. {balaton_km3}.` : "Egy Balaton kb. {balaton_km3} víz.",
        },
        ertekek: {
          balaton: `kb. ${fmt(Math.abs(bal), 1)} Balatonnyi`, honap: honap(veg), balaton_km3: `${fmt(BAL, 1)} km³`,
          ...(E21 != null ? { balaton21: `${fmt(Math.abs(E21) / BAL)} Balatonnyival` } : {}),
        },
        p: Math.max(1e-4, 2 * farok(Math.abs(EA.ingadozas_szorosa || 0))), p_forras: "az éves változás az évszakos ingadozás arányában, normális farokkal becsülve",
        kor_nap: korNap(veg + "-28", most), tau: 30, link: "/keszlet", linkSz: "Megnézem a készlet görbéjét →", reteg: "talaj", adat_ido: veg,
      });
    });

    // 10. Hódtavak (az Erdőfigyelő becslése).
    proba(() => {
      const H = D.hodtavak; if (!H || !(H.uj_viz_helyek > 0) || !H.m3) return;
      add({
        id: `hodto:${String(H.keszult || "").slice(0, 10)}`, fajta: "hodto",
        sablon: {
          cim: "{helyek} ismert hódhelyből {uj} helyen jelent meg új nyílt víz a műholdképen {ev0} óta",
          szoveg: "A víz mennyisége a tavak mélységétől függ: {also}–{felso}.",
          osszevetes: "A véletlenszerűen választott patakszakaszokon {kontroll} pontból {kontroll_uj} helyen.",
        },
        ertekek: {
          helyek: fmt(H.helyek), uj: fmt(H.uj_viz_helyek), ev0: String((H.evek || [])[0] || ""),
          also: `${fmt(Math.round(H.m3.also / 100) * 100)} m³`, felso: `${fmt(Math.round(H.m3.felso / 100) * 100)} m³`,
          kontroll: fmt(H.kontroll_pontok || 0), kontroll_uj: fmt(H.kontroll_uj_viz || 0),
        },
        p: 0.1, p_forras: "heti egyszer frissülő becslés, p = 0,1", kor_nap: korNap(H.keszult, most), tau: 7,
        link: "/beszivargas", linkSz: "Megnézem a hódtavakat →", reteg: "talaj", adat_ido: String(H.keszult || "").slice(0, 10),
      });
    });

    return L.sort((a, b) => b.pont - a.pont);
  }

  const kitolt = (sablon, ertekek) => String(sablon || "").replace(/\{([a-zA-Z0-9_]+)\}/g, (t, k) => (ertekek && ertekek[k] != null ? String(ertekek[k]) : t));
  const HELYEK = (s) => [...String(s || "").matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]);
  const HATAR = { cim: 140, szoveg: 360, osszevetes: 260 };

  // Az ügynök szövege akkor jelenhet meg, ha érvényes, a jelöltje él, és minden száma a {kulcs} helyekről jön.
  function ugynokErvenyes(U, lista, most) {
    most = most || Date.now();
    if (!U || U.v !== V) return { ok: false, ok_szoveg: "nincs ügynöki választás" };
    if (!(Date.parse(U.ervenyes_ig) > most)) return { ok: false, ok_szoveg: "lejárt" };
    const j = (lista || []).find((x) => x.id === U.jelolt_id);
    if (!j) return { ok: false, ok_szoveg: "a választott jelölt már nem szerepel" };
    for (const k of ["cim", "szoveg", "osszevetes"]) {
      const s = U[k]; if (s == null) continue;
      if (typeof s !== "string" || s.length > HATAR[k]) return { ok: false, ok_szoveg: `${k}: hossz` };
      if (/[<>]/.test(s)) return { ok: false, ok_szoveg: `${k}: jelölő` };
      if (HELYEK(s).some((h) => !(h in j.ertekek))) return { ok: false, ok_szoveg: `${k}: ismeretlen hely` };
      if (/\d/.test(s.replace(/\{[a-zA-Z0-9_]+\}/g, "").replace(/Natura 2000/g, ""))) return { ok: false, ok_szoveg: `${k}: szám a helyeken kívül` };
    }
    return { ok: true, jelolt: j };
  }

  // Sorrend a lapon: ügynöki választás (×1,2 a legjobb fölé), az ügynök gyanúsnak jelölt jelöltjei kimaradnak,
  // a látott tény ×0,1. Visszatér: [{...jelölt, megjelenik: {cim, szoveg, osszevetes}, forras: "ugynok"|"sablon"}].
  function rangsor(lista, o) {
    o = o || {};
    const most = o.most || Date.now();
    const U = o.ugynok, e = ugynokErvenyes(U, lista, most);
    const gyanus = e.ok && Array.isArray(U.gyanus) ? new Set(U.gyanus) : new Set();
    const max = Math.max(0, ...lista.map((j) => j.pont));
    const latott = o.latott || {};
    return lista.filter((j) => !gyanus.has(j.id) || (e.ok && j.id === U.jelolt_id)).map((j) => {
      const sajat = e.ok && j.id === U.jelolt_id;
      const s = sajat ? { cim: U.cim || j.sablon.cim, szoveg: U.szoveg || j.sablon.szoveg, osszevetes: U.osszevetes || j.sablon.osszevetes } : j.sablon;
      const t = latott[j.id];
      const lat = t && most - t > 36e5 && most - t < 3 * 864e5;
      return { ...j, vegso: (sajat ? max * 1.2 + 0.001 : j.pont) * (lat ? 0.1 : 1), forras: sajat ? "ugynok" : "sablon",
        megjelenik: { cim: kitolt(s.cim, j.ertekek), szoveg: kitolt(s.szoveg, j.ertekek), osszevetes: kitolt(s.osszevetes, j.ertekek) } };
    }).sort((a, b) => b.vegso - a.vegso);
  }

  const API = { V, jeloltek, kitolt, ugynokErvenyes, rangsor, nal, nevelo, telepules };

  return API;
});
