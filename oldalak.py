#!/usr/bin/env python3
"""oldalak.py — a hierarchikus lap előállítása a publikálási mappába (2026-11-25).

A lap két rétegű:
  • a főoldal (fooldal.html → /index.html) a kizoomolt nézet laikusoknak: egy kiemelt
    megfigyelés, négy kártya, egy helykereső;
  • az aloldalak (/folyok, /talaj, …) a részletek.

Az aloldalak forrása továbbra is EGYETLEN fájl, a teljes index.html. Minden aloldal ennek a
másolata: a teljes logika lefut, a lap csak a saját szakaszait mutatja. Így a rajzoló kód
egy helyen él, a tesztlap.js ugyanazt ellenőrzi, és két aloldal nem tud szétcsúszni.

Futtatás:  python3 oldalak.py _publish
"""
import html
import pathlib
import re
import sys

FORRAS = pathlib.Path(__file__).with_name("index.html")
FOOLDAL = pathlib.Path(__file__).with_name("fooldal.html")

# Oldal → (cím, bevezető, megjelenő elemek). A „mutat” lista CSS-szelektorokat tartalmaz:
# a .wrap közvetlen gyermekei (szakaszok) és a fejléc gyermekei közül csak ezek látszanak.
# A „rejt” a megjelenő szakaszokon belül tüntet el elemet.
OLDALAK = {
    "folyok": dict(
        cim="A folyók",
        lead="Ami ma Dévénynél érkezik a Dunán, nagyjából egy hét múlva Mohácsnál jár. "
             "Itt megnézheted a 22 kiemelt vízmérce mai adatait és a hatnapos előrejelzést. "
             "A keresőben mind az 507 vízmércét megtalálod.",
        mutat=["#mercek-sec", "#elore-sec"],
        rejt=["#rovid"]),
    "talaj": dict(
        cim="A talaj",
        lead="Az esővíz hetekig is a talajban maradhat. "
             "A talajnedvesség mérésével követhetjük, hogyan változik a talaj víztartalma. "
             "Mélyebben található a talajvíz, amelynek utánpótlása akár évtizedekig is eltarthat.",
        mutat=["header", "#talaj-sec"],
        fej=["#stressz"],
        rejt=["#dobozjel"]),
    "beszivargas": dict(
        cim="Hová jut az eső?",
        lead="Milyen mélyre jut az esővíz, és mennyi marad belőle a talajban? "
             "Ezt a talajnedvesség változásából becsüljük meg. Az állomások óránként mérnek, hat különböző mélységben.",
        mutat=["#beszivargas-sec"]),
    "keszlet": dict(
        cim="Az ország vízkészlete",
        lead="Mennyivel több vagy kevesebb víz van Magyarországon a 2004–2009-es átlagnál? "
             "A két műhold méréseiből a felszíni és a felszín alatti vízkészlet, valamint a talajnedvesség együttes változását becsüljük meg. "
             "A grafikon 2002-től mutatja a változást.",
        mutat=["#panel-sec", "#valt-sec"],
        rejt=["#panel-sec>.sz", "#panel-sec .jelmagy", "#p-pulzus", "#p-hovalett", "#p-kivetel"]),
    "merleg": dict(
        cim="A napi vízmérleg",
        lead="Mennyi víz érkezik naponta az esővel és a folyókon? Mennyi párolog el, és mennyi hagyja el az országot a folyókon? "
             "A napi mérlegből az is kiderül, mekkora az elszámolatlan különbség. Az értékek mellett feltüntetjük a bizonytalanságukat.",
        mutat=["header", "#mdb-sec", "#panel-sec", "#mintazat-sec"],
        fej=[".fejracs"],
        rejt=["#p-egyenleg"]),
    "mi-lenne-ha": dict(
        cim="Mi lenne, ha…?",
        lead="Mikor korlátozhatja a Duna vízállása vagy hőmérséklete a paksi erőmű működését? "
             "Hogyan változna a hűtéshez rendelkezésre álló vízmennyiség, ha a Dunából öntözővizet is kivennénk?",
        mutat=["#paks-sec", "#ontozo-sec"]),
    "modszertan": dict(
        cim="Módszertan és források",
        lead="Nyilvános adatokkal dolgozunk. Itt találod az adatforrásokat, az adatok felbontását "
             "és azoknak a folyamatoknak a leírását, amelyeket a modell egyelőre nem vesz figyelembe.",
        mutat=["#forras-sec", ".alairas"]),
    "reszvetel": dict(
        cim="Közös kutatás",
        lead="Egy vízgyűjtőt, tavat vagy öntözött térséget vizsgálunk közösen. "
             "A helyiek kérdéseit és méréseit az itt elérhető adatokkal együtt használjuk fel.",
        mutat=["#kutatas-sec"]),
}

# Mit feltételezünk az egyes oldalakon? (2026-12-11) Laikusnak szóló, konkrét lista a MODSZERTAN.md alapján:
# minden pont egy feltevés vagy egy még egyeztetésre váró kérdés, és azt is megmondja, merre tolhatja el a számot.
# Az oldal alján, nyitható dobozban (<details>), a lábléc előtt.
FELTEVESEK = {
    "folyok": [
        "A vízállás a helyi mérce nullpontjához mért érték, ezért két mérce centimétere közvetlenül nem vethető össze. "
        "Az összevetéshez a mércén belüli változás és a valaha mért szélsőérték a jó viszonyítás.",
        "A „valaha mért legalacsonyabb szint” az Országos Vízügyi Főigazgatóság táblázatából jön. Hogy mikor frissítették "
        "utoljára, azt megkérdeztük; addig a „legalacsonyabb szint alatt” jelzés ennek a táblázatnak a dátumáig érvényes.",
        "A vízhozamot a szolgálat számolja a vízállásból. A meder idővel mélyül, ezért ugyanahhoz a vízálláshoz "
        "évről évre kissé más hozam tartozik.",
        "A hatnapos előrejelzés az Országos Vízjelző Szolgálaté. Minden mércén összevetjük azzal, mintha a mai szint "
        "maradna; az eredmény a „Mennyit ér az előrejelzés?” táblázatban áll.",
    ],
    "talaj": [
        "A vízhiány a felső 80 cm-re szól, az aszálymonitoring állomásainak átlaga. Egy adott tábla a talajától és a "
        "növényzetétől függően ettől eltérhet.",
        "A szondák a talaj hőmérsékletére is reagálnak. Ahol ez a hatás egyértelmű (a napi hőingással való együttmozgás "
        "legalább 0,3-as korrelációjú), ott a hőmérséklet hatását levonjuk.",
        "A talajvíz-süllyedés kutanként a mai szint és a tíz évvel korábbi, ugyanarra a naptári időszakra (±15 nap) eső "
        "szint különbsége; az országos szám ezek mediánja, így néhány szélsőséges kút a számot alig mozdítja.",
    ],
    "beszivargas": [
        "A talajban tárolt vizet hat mélységben mérő szondák adják; egy szonda értéke a körülötte lévő rétegre érvényes "
        "(összesen 0–75 cm). Amíg a nedvesség-front két szonda között jár, a becslés kissé felfelé tér el.",
        "Eseménynek a legalább 10 mm-es esőt számítjuk, amelyben a szünetek 24 óránál rövidebbek.",
        "Ha a talajban maradt víz a lehullott eső 50–110%-a, a szonda és az esőmérő összhangban van. A sávon kívül "
        "felsoroljuk a lehetséges okokat (oldalról befolyó víz, 75 cm alá szivárgás, széltől kevesebbet fogó esőmérő), "
        "és a további események döntik el, melyik a valószínű.",
        "A 75 cm alá jutó vizet a 10 km-en belüli talajvízkutak emelkedése jelzi.",
    ],
    "keszlet": [
        "A két GRACE-műhold kb. 300 km-es foltokat lát: az ország egészére megbízható, egy megyére már kevésbé.",
        "Az adat 40–60 nap késéssel érkezik, és havi átlag. Az évek közötti irányt jól mutatja, egyetlen hónapot kevésbé.",
        "A Balaton-egység: egy Balaton kb. 1,9 km³ víz.",
    ],
    "merleg": [
        "A mérleg doboza Magyarország területe az országhatár mentén. A vízgyűjtők határa szerinti doboz a következő lépés.",
        "A kilépő Duna-szelvény Baziás; a Baziás és a Vaskapu közti szakasz hozzáfolyása a mérlegen kívül esik.",
        "A vízkivétel éves statisztikákból számolt. A havi eloszlás és a veszteség aránya feltevés.",
        "A határon átnyúló felszín alatti áramlás a mérlegen kívül marad; ez az elszámolatlan különbségben jelenik meg.",
        "A párolgásra két független becslés van. A kettő különbségét külön számként mutatjuk: ez a mérés "
        "bizonytalanságának egyik legjobb jelzője.",
    ],
    "mi-lenne-ha": [
        "A Duna-melegedés számítása teljes elkeveredést feltételez, ezért alsó becslés: a hatósági mérőpont "
        "(500 m-re a torkolattól) még a meleg csóván belül van.",
        "Az erőmű hatásfoka 33%, a névleges villamos teljesítmény 2000 MW (feltevés).",
        "Az öntözési igény alapértéke 700 millió m³ évente (350 000 ha × 200 mm); mindkét tényező feltevés, a csúszkával "
        "állítható.",
        "A tárolós változat párolgási és szivárgási veszteség nélkül számol, tehát a szükséges tároló valójában nagyobb.",
    ],
}
FELTEV_CIM = "Mit feltételezünk ezen az oldalon?"


def feltev_doboz(nev: str) -> str:
    lista = FELTEVESEK.get(nev)
    if not lista:
        return ""
    li = "".join(f"<li>{html.escape(x, quote=False)}</li>" for x in lista)
    return (f'<details class="feltev" id="feltevesek"><summary>{FELTEV_CIM}</summary><ul>{li}</ul>'
            f'<p class="feltev-lab">A teljes lista a <a href="/modszertan">módszertanban</a> áll.</p></details>')


NAV = [("folyok", "Folyók"), ("talaj", "Talaj"), ("beszivargas", "Az eső útja"),
       ("keszlet", "Vízkészlet"), ("mi-lenne-ha", "Mi lenne, ha…?"),
       ("merleg", "Vízmérleg (szakmai)"), ("modszertan", "Módszertan")]

# Melyik horgony melyik oldalon él — a lapon belüli hivatkozások ehhez igazodnak.
HORGONY = {"talaj-sec": "talaj", "stressz": "talaj", "beszivargas-sec": "beszivargas",
           "valt-sec": "keszlet", "p-egyenleg": "keszlet", "elore-sec": "folyok",
           "mercek-sec": "folyok", "kutatas-sec": "reszvetel", "forras-sec": "modszertan",
           "paks-sec": "mi-lenne-ha", "ontozo-sec": "mi-lenne-ha", "mdb-sec": "merleg",
           "mintazat-sec": "merleg", "panel-sec": "merleg", "p-pulzus": "merleg",
           "p-hovalett": "merleg", "p-kivetel": "merleg"}

STILUS = """
/* Aloldal (oldalak.py): a teljes lap logikája fut, csak ennek az oldalnak a szakaszai látszanak. */
.wrap>:is(section,header,.alairas):not(%(mutat)s){display:none}
%(fej)s
%(rejt)s
.alfej{padding:22px 0 18px;border-bottom:2px solid var(--tinta)}
.alfej .vissza{font-family:var(--mono);font-size:12px;letter-spacing:.06em;color:var(--viz);text-decoration:none}
.alfej .vissza:hover{text-decoration:underline}
.alfej h1{margin:.35em 0 .15em}
.alfej .alcim-l{max-width:70ch;color:var(--halvany);font-size:16px;margin:0}
.alnav{display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:16px;padding-top:10px;border-top:1px solid var(--vonal);
  font-size:13.5px}
.alnav a{color:var(--halvany);text-decoration:none}
.alnav a:hover{color:var(--viz);text-decoration:underline}
.alnav a[aria-current]{color:var(--tinta);font-weight:600}
.alfej+section .sz,.alfej+header+section .sz{margin-top:30px}
%(laikus)s
.feltev{margin-top:36px;border:1px solid var(--vonal);background:var(--papir-2,transparent);padding:10px 16px}
.feltev summary{cursor:pointer;font-weight:600;font-size:15px}
.feltev ul{margin:10px 0 4px;padding-left:20px;font-size:14.5px;max-width:78ch}
.feltev li{margin:0 0 7px}
.feltev-lab{font-size:13px;color:var(--halvany);margin:6px 0 2px}
.feltev-lab a{color:var(--halvany)}
.allab{margin-top:40px;padding-top:12px;border-top:1px solid var(--vonal);font-size:13px;color:var(--halvany)}
.allab a{color:var(--halvany)}
"""
# A laikus aloldalakon a szakmai sáv (#warn) és a módszertani lábjegyzet (#lab) helyett egy rövid lábléc áll.
SZAKMAI = {"merleg", "modszertan"}
ALLAB = ('<div class="allab">Kutatási felület · EQUORA Institute · <a href="/modszertan">Módszertan és források</a> · '
         '<a href="/data.json">nyers adat</a> · <a href="/impresszum">Impresszum</a> · <a href="/adatkezeles">Adatkezelés</a></div>')


def rovid(s: str, n: int = 158) -> str:
    """A bevezető a keresők leírásához: legfeljebb n karakter, lehetőleg mondathatáron."""
    s = " ".join(s.split())
    if len(s) <= n:
        return s
    v = s[:n]
    p = max(v.rfind(". "), v.rfind("? "))
    return v[:p + 1] if p > 60 else v.rsplit(" ", 1)[0] + "…"


def aloldal(src: str, nev: str, o: dict) -> str:
    mutat = ",".join(o["mutat"])
    fej = ""
    if o.get("fej"):
        fej = ("header{padding:0;border:0}header>:not(" + ",".join(o["fej"]) + "){display:none}"
               + ".fejracs{margin-top:18px}.stressz{margin-top:22px}")
    rejt = (",".join(o["rejt"]) + "{display:none}") if o.get("rejt") else ""
    if nev == "keszlet":
        rejt += "#panel-sec .racs{grid-template-columns:1fr}"
    laikus = "" if nev in SZAKMAI else "#warn,#lab{display:none}"
    css = STILUS % {"mutat": mutat, "fej": fej, "rejt": rejt, "laikus": laikus}

    akt = ' aria-current="page"'
    nav = "".join(f'<a href="/{k}"{akt if k == nev else ""}>{c}</a>' for k, c in NAV)
    fejlec = (f'<div class="alfej"><a class="vissza" href="/">← Mennyi víz van Magyarországon, és hol?</a>'
              f'<h1>{o["cim"]}</h1><p class="alcim-l">{o["lead"]}</p>'
              f'<nav class="alnav" aria-label="Aloldalak">{nav}</nav></div>')

    out = src
    # Az aloldal címsora a saját címe (az .alfej <h1>-e). A teljes lap főcíme itt rejtve marad, ezért címsor helyett
    # sima blokk: egy oldalon egy <h1> áll (2026-12-10).
    out, n = re.subn(r"<h1>(.*?)</h1>", r'<div class="focim-rejtett">\1</div>', out, count=1, flags=re.S)
    if n != 1:
        raise SystemExit(f"oldalak.py: a teljes lap <h1> címe hiányzik ({nev})")
    # Saját leírás és megosztási cím az aloldal bevezetőjéből (addig mind a nyolc aloldal a teljes lap leírását vitte).
    leiras = html.escape(rovid(o["lead"]), quote=True)
    cim = html.escape(o["cim"], quote=True)
    for minta, ertek in ((r'(<meta name="description" content=")[^"]*(")', leiras),
                         (r'(<meta property="og:description" content=")[^"]*(")', leiras),
                         (r'(<meta name="twitter:description"\s+content=")[^"]*(")', leiras),
                         (r'(<meta property="og:title" content=")[^"]*(")', cim + " — Mennyi víz van Magyarországon?"),
                         (r'(<meta name="twitter:title" content=")[^"]*(")', cim + " — Mennyi víz van Magyarországon?")):
        out, n = re.subn(minta, lambda m, e=ertek: m.group(1) + e + m.group(2), out, count=1)
        if n != 1 and "description\" content" in minta:
            raise SystemExit(f"oldalak.py: a leírás helye hiányzik ({nev}): {minta}")
    out = out.replace("</style>", css + "</style>", 1)
    out, n = re.subn(r'(<div class="wrap">\s*)', lambda m: m.group(1) + fejlec + "\n", out, count=1)
    if n != 1:
        raise SystemExit(f"oldalak.py: a .wrap nyitótagja hiányzik ({nev})")
    out = re.sub(r"<title>.*?</title>", f"<title>{o['cim']} — Mennyi víz van Magyarországon? — EQUORA Institute</title>", out, count=1, flags=re.S)
    out = out.replace('href="https://basin.equora.institute/"', f'href="https://basin.equora.institute/{nev}"')
    out = out.replace('content="https://basin.equora.institute/"', f'content="https://basin.equora.institute/{nev}"')
    out = out.replace('<body>', f'<body data-nezet="{nev}">', 1)
    doboz = feltev_doboz(nev)
    if doboz:
        out, n = re.subn(r'(<footer id="lab"></footer>)', lambda m: doboz + m.group(1), out, count=1)
        if n != 1:
            raise SystemExit("oldalak.py: a lábléc (#lab) hiányzik a feltevésdoboz előtt")
    if nev not in SZAKMAI:
        out, n = re.subn(r'(<footer id="lab"></footer>)', lambda m: m.group(1) + ALLAB, out, count=1)
        if n != 1:
            raise SystemExit("oldalak.py: a lábléc (#lab) hiányzik")
    # Hivatkozások más oldal szakaszára.
    ide = {h for h, lap in HORGONY.items() if lap == nev}

    def athelyez(m):
        h = m.group(1)
        if h in ide or h not in HORGONY:
            return m.group(0)
        return f'href="/{HORGONY[h]}#{h}"'
    out = re.sub(r'href="#([\w-]+)"', athelyez, out)
    return out


def main():
    cel = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "_publish")
    cel.mkdir(exist_ok=True)
    src = FORRAS.read_text(encoding="utf-8")
    for kell in ('id="mercek-sec"', 'id="panel-sec"', 'id="talaj-sec"', 'id="beszivargas-sec"',
                 'id="forras-sec"', 'id="kutatas-sec"', 'id="paks-sec"', 'id="valt-sec"'):
        if kell not in src:
            raise SystemExit(f"oldalak.py: az index.html-ből hiányzik: {kell}")
    for nev, o in OLDALAK.items():
        (cel / f"{nev}.html").write_text(aloldal(src, nev, o), encoding="utf-8")
    (cel / "index.html").write_text(FOOLDAL.read_text(encoding="utf-8"), encoding="utf-8")
    print(f"  oldalak: főoldal + {len(OLDALAK)} aloldal → {cel}/")


if __name__ == "__main__":
    main()
