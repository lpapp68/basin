#!/usr/bin/env python3
"""
talajfagy.py — fagyott-e a talaj, és mennyi eső jut be a fagyott talajba.

MIT SZÁMOL
  Az OVF aszálymonitoring-állomásai óránként mérik a talaj hőmérsékletét 10, 20, 30 és 45 cm-en
  (varid 2–5; a 60 és 75 cm-es szint Magyarországon ritkán fagy). Állomásonként:
    fagyott 10 cm-en   a legutóbbi órás érték 0 °C vagy alatta
    fagy mélysége      a felszíntől lefelé az utolsó szint, ahol a legutóbbi érték 0 °C vagy alatta
  Országosan: hány állomásnál fagyott most a talaj 10 cm-en (ez a hokeszlet.py visszatartási
  ablakának bemenete), és hánynál volt az elmúlt 24 órában.

A TESZT (rögzítve 2026-12-05, a szabály SHA-256 lenyomata a lapon)
  A beszivárgás-modul eseményeit (archiv/beszivargas_esemenyek.json) a kezdetük körüli talaj-
  hőmérséklettel jelöljük: „fagyott talajra” hullott az eső, ha a 10 cm-es hőmérséklet a kezdet
  előtti 6 és utáni 6 órában legalább egyszer 0 °C vagy alatta volt; „fagymentesre”, ha végig 0 °C
  felett. Várakozás: a fagyott talajra hullott esőből kisebb hányad marad a felső 75 cm-ben
  (a lezárt események talajban maradt hányadának mediánja kisebb). A két csoport mediánja és
  eseményszáma a lapon; a kiértékelés 2027. március 31-én, legalább 10 fagyott eseménnyel.

FUTÁS
  python talajfagy.py          háromóránként dolgozik; közben azonnal kilép
  python talajfagy.py --most   a kapu kihagyásával

KIMENET
  params.json → "talajfagy"            a lap adatai
  archiv/talajfagy_napi.csv            napi minimum állomásonként és szintenként (hozzáfűzés)
  archiv/talajfagy_esemenyek.json      a beszivárgás-események jelölése (kezdet körüli 10 cm-es minimum)
"""
import csv
import datetime as dt
import hashlib
import json
import pathlib
import statistics
import sys

import aszaly_api as API
from beszivargas import orak, _dt

PARAMS = pathlib.Path("params.json")
NAPI = pathlib.Path("archiv") / "talajfagy_napi.csv"
JELOLES = pathlib.Path("archiv") / "talajfagy_esemenyek.json"
ESEMENYEK = pathlib.Path("archiv") / "beszivargas_esemenyek.json"
SZINT = {10: 2, 20: 3, 30: 4, 45: 5}
KAPU_ORA = 3
ABLAK_NAP = 3
VISSZA_TOLT = dt.date(2026, 11, 1)     # első futáskor innen tölti vissza a napi archívumot
SZABALY = {
    "rogzites": "2026-12-05",
    "jeloles": "fagyott: a 10 cm-es talajhőmérséklet az eső kezdete előtti 6 és utáni 6 órában legalább egyszer <= 0 °C; fagymentes: végig > 0 °C",
    "mutato": "a lezárt beszivárgás-események talajban maradt hányada (dS/P), medián csoportonként",
    "varakozas": "a fagyott csoport mediánja kisebb, mint a fagymentesé",
    "kiertekeles": "2027-03-31, legalább 10 fagyott eseménnyel",
}
SZABALY_HASH = hashlib.sha256(json.dumps(SZABALY, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def napi_archiv(H, nevek, ma):
    """Napi minimum állomásonként és szintenként, a lezárt napokra (ma előtt)."""
    NAPI.parent.mkdir(exist_ok=True)
    regi = set()
    if NAPI.exists():
        with NAPI.open(encoding="utf-8") as f:
            regi = {(r["datum"], r["statid"]) for r in csv.DictReader(f)}
    nap = {}
    for lv, adat in H.items():
        for sid, sor in adat.items():
            for h, v in sor.items():
                d = h[:10]
                if d >= ma.isoformat():
                    continue
                k = (d, sid); m = nap.setdefault(k, {})
                m[lv] = min(v, m.get(lv, 99.0))
    uj = not NAPI.exists()
    with NAPI.open("a", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        if uj:
            w.writerow(["datum", "statid", "nev", "min10", "min20", "min30", "min45"])
        for (d, sid), m in sorted(nap.items()):
            if (d, sid) not in regi and 10 in m:
                w.writerow([d, sid, nevek.get(sid, ""), *(round(m[lv], 1) if lv in m else "" for lv in SZINT)])


def jelol(H10):
    """A beszivárgás-események jelölése a kezdet körüli 10 cm-es minimummal; a meglévő jelölés marad."""
    jel = json.loads(JELOLES.read_text(encoding="utf-8")) if JELOLES.exists() else {}
    if not ESEMENYEK.exists():
        return jel
    for kulcs, e in json.loads(ESEMENYEK.read_text(encoding="utf-8")).items():
        if kulcs in jel:
            continue
        sor = H10.get(e.get("statid"), {})
        k = _dt(e["kezd"])
        ertekek = [sor[h] for h in (f"{(k + dt.timedelta(hours=i)):%Y-%m-%d %H}" for i in range(-6, 7)) if h in sor]
        if len(ertekek) >= 6:
            jel[kulcs] = {"min10": round(min(ertekek), 1), "fagyott": min(ertekek) <= 0}
    JELOLES.write_text(json.dumps(jel, ensure_ascii=False, indent=0), encoding="utf-8")
    return jel


def teszt(jel):
    es = json.loads(ESEMENYEK.read_text(encoding="utf-8")) if ESEMENYEK.exists() else {}
    cs = {"fagyott": [], "fagymentes": []}
    for kulcs, j in jel.items():
        e = es.get(kulcs)
        if e and e.get("allapot") == "lezart" and e.get("arany") is not None:
            cs["fagyott" if j["fagyott"] else "fagymentes"].append(e["arany"])
    ki = {k: {"esemeny": len(v), "arany_median": round(statistics.median(v), 3) if v else None} for k, v in cs.items()}
    return ki | {"szabaly": SZABALY, "sha256": SZABALY_HASH}


def main():
    most = dt.datetime.now(dt.timezone.utc)
    p = json.loads(PARAMS.read_text(encoding="utf-8"))
    elozo = p.get("talajfagy") or {}
    if "--most" not in sys.argv and elozo.get("futas_utc"):
        if most - dt.datetime.fromisoformat(elozo["futas_utc"]) < dt.timedelta(hours=KAPU_ORA):
            print("talajfagy: a kapu zárva")
            return
    ma = dt.date.today()
    kezd = VISSZA_TOLT if not NAPI.exists() else ma - dt.timedelta(days=ABLAK_NAP)
    H = {lv: orak(v, kezd, ma) for lv, v in SZINT.items()}
    nevek = {x["statid"]: x["name"].replace(" (aszálymonitoring)", "") for x in API.allomasok()}
    allomasok = []
    for sid, sor in H[10].items():
        if not sor or sid is None:
            continue
        utolso = max(sor)
        if _dt(utolso) < _dt(max(max(s) for s in H[10].values() if s)) - dt.timedelta(hours=24):
            continue                                   # 24 óránál régebbi adat: kimarad
        most_t = {lv: H[lv].get(sid, {}).get(utolso) for lv in SZINT}
        melyseg = None
        for lv in SZINT:
            if most_t[lv] is not None and most_t[lv] <= 0:
                melyseg = lv
            else:
                break
        nap_min = min(v for h, v in sor.items() if _dt(h) >= _dt(utolso) - dt.timedelta(hours=24))
        allomasok.append({"nev": nevek.get(sid, sid), "ido": utolso, "t10": most_t[10], "t20": most_t[20],
                          "fagy_cm": melyseg, "min10_24h": round(nap_min, 1)})
    n = len(allomasok)
    fagy = [a for a in allomasok if a["fagy_cm"]]
    fagy24 = [a for a in allomasok if a["min10_24h"] <= 0]
    leg = max(fagy, key=lambda a: (a["fagy_cm"], -a["t10"]), default=None)
    napi_archiv(H, nevek, ma)
    jel = jelol(H[10])
    p["talajfagy"] = {
        "futas_utc": most.replace(microsecond=0).isoformat(),
        "adat_ido": max((a["ido"] for a in allomasok), default=None),
        "allomas": n, "fagyott_10cm": len(fagy), "fagyott_10cm_24h": len(fagy24),
        "arany_10cm": round(len(fagy) / n, 3) if n else None,
        "legmelyebb": {"cm": leg["fagy_cm"], "nev": leg["nev"]} if leg else None,
        "leghidegebb": sorted(allomasok, key=lambda a: a["t10"])[:8],
        "median_t10": round(statistics.median(a["t10"] for a in allomasok), 1) if n else None,
        "teszt": teszt(jel),
        "forras": "OVF aszálymonitoring (aszalymonitoring.vizugy.hu), talajhőmérséklet 10–45 cm, órás",
    }
    PARAMS.write_text(json.dumps(p, ensure_ascii=False, indent=2), encoding="utf-8")
    t = p["talajfagy"]["teszt"]
    print(f"talajfagy: {n} állomás, most fagyott 10 cm-en {len(fagy)}, 24 órán belül {len(fagy24)}; "
          f"teszt: fagyott {t['fagyott']['esemeny']}, fagymentes {t['fagymentes']['esemeny']} esemény")


if __name__ == "__main__":
    main()
