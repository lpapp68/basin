#!/usr/bin/env python3
"""
hokeszlet.py — a hóban tárolt víz a Duna és a Tisza vízgyűjtőjén, és a visszatartási ablak.

FORRÁS
  OVF Országos Vízjelző Szolgálat, „A Duna és a Tisza vízgyűjtő területén felhalmozódott hóban
  tárolt vízkészlet”: https://www.hydroinfo.hu/tables/hvktab.html
  Vízgyűjtőnként (Duna–Nagymaros, Tisza–Szeged) és magassági sávonként: terület (km²), átlagos
  hóvastagság (cm), sűrűség (g/cm³), vízkészlet (mm és km³). A km³ = mm × km² / 10⁶.

A VISSZATARTÁSI ABLAK (munkaszabály, 2026-12-05)
  Bemenet: a dunai hókészlet (OVF) és a hazai talajfagy (talajfagy.py: az aszálymonitoring-
  állomások aránya, ahol 10 cm-en 0 °C vagy alatta van a talaj).
    zarva     a talajfagy az állomások legalább felénél: az olvadékvíz a fagyott felszínen lefolyik,
              tárolni tavakban, holtágakban, tározókban lehet
    nyitva    a dunai hókészlet az előző észlelés óta legalább 0,05 km³-rel fogyott (olvad),
              és a talaj az állomások több mint felénél fagymentes: a kivezetett víz beszivárog
    keszenlet 1000 m alatt legalább 0,3 km³ hó áll a Duna vízgyűjtőjén (a következő enyhüléskor
              olvad), és a talaj az állomások több mint felénél fagymentes
    nyugalom  minden más eset
  A küszöbök munkaértékek; a lap kiírja őket.

FUTÁS
  python hokeszlet.py          naponta egyszer dolgozik (az OVF a táblát télen naponta frissíti)
  python hokeszlet.py --most   a kapu kihagyásával

KIMENET
  params.json → "hokeszlet"    a legutóbbi észlelés, az előzőhöz mért változás, a visszatartási ablak
  archiv/hokeszlet.csv         észlelésenként egy sor vízgyűjtőnként és sávonként (hozzáfűzés)
"""
import csv
import datetime as dt
import html
import json
import pathlib
import re
import sys
import urllib.request

PARAMS = pathlib.Path("params.json")
ARCHIV = pathlib.Path("archiv") / "hokeszlet.csv"
FORRAS = "https://www.hydroinfo.hu/tables/hvktab.html"
HONAP = ["január", "február", "március", "április", "május", "június", "július",
         "augusztus", "szeptember", "október", "november", "december"]
FAGY_ZAR = 0.5         # az állomások ekkora hányadánál fagyott 10 cm-en: zárva
OLVAD_KM3 = 0.05       # ennyi fogyás az előző észlelés óta: olvad
KESZ_KM3 = 0.3         # 1000 m alatti dunai hókészlet: készenlét


def tabla():
    req = urllib.request.Request(FORRAS, headers={"User-Agent": "basin.equora.institute (EQUORA Institute)"})
    s = urllib.request.urlopen(req, timeout=60).read().decode("iso-8859-2", errors="replace")
    szoveg = lambda c: html.unescape(re.sub(r"<[^>]+>", " ", c)).replace("\xa0", " ").strip()
    m = re.search(r"szlel[^:]*:\s*(\d{4})\.\s*([a-zá-ű]+)\s*(\d{1,2})", html.unescape(re.sub(r"<[^>]+>", " ", s)))
    if not m:
        raise SystemExit("hókészlet: az észlelés dátuma nem olvasható")
    datum = dt.date(int(m.group(1)), HONAP.index(m.group(2)) + 1, int(m.group(3))).isoformat()
    sorok, vgy, ossz = [], None, {}
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", s, flags=re.S | re.I):
        c = [szoveg(x) for x in re.findall(r"<td[^>]*>(.*?)</td>", tr, flags=re.S | re.I)]
        if c and c[0].startswith("Össz") and vgy:
            try:
                ossz[vgy] = {"terulet_km2": int(c[4]), "km3": float(c[-1])}
            except (ValueError, IndexError):
                pass
            continue
        if len(c) == 9 and re.search(r"[A-Za-z]", c[0]) and "-" in c[0]:
            vgy, c = c[0], c[1:]
        if vgy and len(c) == 8 and re.match(r"^\d+\s*-\s*\d+$", c[2]):
            try:
                a, b = (int(x) for x in re.split(r"\s*-\s*", c[2]))
                sorok.append({"vizgyujto": vgy, "sav": f"{a}–{b}", "sav_also": a, "sav_felso": b,
                              "adatok": int(c[0]), "magassag_mbf": int(c[1]), "terulet_km2": int(c[3]),
                              "hovastagsag_cm": float(c[4]), "suruseg": float(c[5]),
                              "mm": float(c[6]), "km3": float(c[7])})
            except ValueError:
                continue
    if not sorok:
        raise SystemExit("hókészlet: a táblázat üres vagy átalakult")
    return datum, sorok, ossz


def osszeg(sorok, ovf=None):
    ki = {}
    for r in sorok:
        d = ki.setdefault(r["vizgyujto"], {"terulet_km2": 0, "km3": 0.0, "also_1000_km3": 0.0, "felso_2000_km3": 0.0, "savok": []})
        d["terulet_km2"] += r["terulet_km2"]; d["km3"] += r["km3"]
        if r["sav_felso"] <= 1000: d["also_1000_km3"] += r["km3"]
        if r["sav_also"] >= 2000: d["felso_2000_km3"] += r["km3"]
        d["savok"].append({k: r[k] for k in ("sav", "terulet_km2", "hovastagsag_cm", "mm", "km3")})
    for k, d in ki.items():
        if ovf and k in ovf:            # az OVF saját összesítő sora az irányadó
            d["terulet_km2"], d["km3"] = ovf[k]["terulet_km2"], ovf[k]["km3"]
        d["km3"] = round(d["km3"], 3); d["also_1000_km3"] = round(d["also_1000_km3"], 3)
        d["felso_2000_km3"] = round(d["felso_2000_km3"], 3)
        d["atlag_mm"] = round(d["km3"] * 1e6 / d["terulet_km2"], 1) if d["terulet_km2"] else None
    return ki


def archiv_ir(datum, sorok):
    ARCHIV.parent.mkdir(exist_ok=True)
    regi = set()
    if ARCHIV.exists():
        with ARCHIV.open(encoding="utf-8") as f:
            regi = {(r["datum"], r["vizgyujto"], r["sav"]) for r in csv.DictReader(f)}
    uj = not ARCHIV.exists()
    with ARCHIV.open("a", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        if uj:
            w.writerow(["datum", "vizgyujto", "sav", "terulet_km2", "hovastagsag_cm", "suruseg", "mm", "km3"])
        for r in sorok:
            if (datum, r["vizgyujto"], r["sav"]) not in regi:
                w.writerow([datum, r["vizgyujto"], r["sav"], r["terulet_km2"], r["hovastagsag_cm"], r["suruseg"], r["mm"], r["km3"]])


def elozo_osszeg(datum):
    """Az archívum legutóbbi, a mostaninál korábbi észlelése: {vízgyűjtő: km³}."""
    if not ARCHIV.exists():
        return None, {}
    with ARCHIV.open(encoding="utf-8") as f:
        sor = [r for r in csv.DictReader(f) if r["datum"] < datum]
    if not sor:
        return None, {}
    d0 = max(r["datum"] for r in sor); ki = {}
    for r in sor:
        if r["datum"] == d0:
            ki[r["vizgyujto"]] = ki.get(r["vizgyujto"], 0) + float(r["km3"])
    return d0, {k: round(v, 3) for k, v in ki.items()}


def idosor():
    if not ARCHIV.exists():
        return {}
    ki = {}
    with ARCHIV.open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            d = ki.setdefault(r["vizgyujto"], {})
            d[r["datum"]] = d.get(r["datum"], 0) + float(r["km3"])
    return {k: [[d, round(v, 3)] for d, v in sorted(s.items())][-120:] for k, s in ki.items()}


def ablak(osz, valt, fagy):
    duna = next((v for k, v in osz.items() if k.startswith("Duna")), None)
    fa = (fagy or {}).get("arany_10cm")
    dv = next((v for k, v in valt.items() if k.startswith("Duna")), None)
    if fa is not None and fa >= FAGY_ZAR:
        a = "zarva"
    elif dv is not None and dv <= -OLVAD_KM3 and (fa is None or fa < FAGY_ZAR):
        a = "nyitva"
    elif duna and duna["also_1000_km3"] >= KESZ_KM3 and (fa is None or fa < FAGY_ZAR):
        a = "keszenlet"
    else:
        a = "nyugalom"
    return {"allapot": a, "fagy_arany_10cm": fa, "duna_valtozas_km3": dv,
            "duna_also_1000_km3": duna and duna["also_1000_km3"],
            "kuszobok": {"fagy_zar": FAGY_ZAR, "olvad_km3": OLVAD_KM3, "keszenlet_km3": KESZ_KM3}}


def main():
    most = dt.datetime.now(dt.timezone.utc)
    p = json.loads(PARAMS.read_text(encoding="utf-8"))
    regi = p.get("hokeszlet") or {}
    if "--most" not in sys.argv and regi.get("futas_utc"):
        if most - dt.datetime.fromisoformat(regi["futas_utc"]) < dt.timedelta(hours=20):
            # az ablak a talajfagyot óránként követi, ezért ezt akkor is frissítjük
            regi["ablak"] = ablak(regi.get("vizgyujtok", {}), regi.get("valtozas_km3", {}), p.get("talajfagy"))
            p["hokeszlet"] = regi
            PARAMS.write_text(json.dumps(p, ensure_ascii=False, indent=2), encoding="utf-8")
            print("hókészlet: a mai tábla már megvan; az ablak frissítve:", regi["ablak"]["allapot"])
            return
    datum, sorok, ovf = tabla()
    d0, elozo = elozo_osszeg(datum)
    archiv_ir(datum, sorok)
    osz = osszeg(sorok, ovf)
    valt = {k: round(v["km3"] - elozo[k], 3) for k, v in osz.items() if k in elozo}
    p["hokeszlet"] = {
        "futas_utc": most.replace(microsecond=0).isoformat(), "eszleles": datum, "elozo_eszleles": d0,
        "forras": FORRAS, "forras_nev": "OVF Országos Vízjelző Szolgálat",
        "vizgyujtok": osz, "valtozas_km3": valt, "idosor": idosor(),
        "ablak": ablak(osz, valt, p.get("talajfagy")),
    }
    PARAMS.write_text(json.dumps(p, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"hókészlet {datum}: " + ", ".join(f"{k} {v['km3']} km³ (1000 m alatt {v['also_1000_km3']})" for k, v in osz.items())
          + f"; ablak: {p['hokeszlet']['ablak']['allapot']}")


if __name__ == "__main__":
    main()
