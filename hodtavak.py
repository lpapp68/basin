#!/usr/bin/env python3
"""
hodtavak.py — a hódtavak tárolt vize az Erdőfigyelőből (forest.equora.institute).

Az Erdőfigyelő a Sentinel-2 felvételeken méri, hol jelent meg új nyílt víztükör a kisvízfolyások mentén az ismert
hódhelyeken (10 m) és megyei kereséssel (20 m), és a víztükör területéből becsli a tárolt vizet (m³, három mélységgel).
A basin ezt nyílt adatként veszi át: https://forest.equora.institute/adat/hodtavak.json (CC BY 4.0).
Módszertan: https://forest.equora.institute/modszer/#hodtavak

A modul naponta egyszer kér; hibánál az előző érték marad.
Kimenet: params.json → "hodtavak"
Használat:  python hodtavak.py          naponta egyszer dolgozik, közben azonnal kilép
            python hodtavak.py --most   a kapu kihagyásával
"""
import datetime as dt
import json
import pathlib
import sys
import urllib.request

PARAMS = pathlib.Path("params.json")
FORRAS = "https://forest.equora.institute/adat/hodtavak.json"
MODSZER = "https://forest.equora.institute/modszer/#hodtavak"


def main():
    most = dt.datetime.now(dt.timezone.utc)
    p = json.loads(PARAMS.read_text(encoding="utf-8"))
    elozo = p.get("hodtavak") or {}
    if "--most" not in sys.argv and elozo.get("futas_utc"):
        if most - dt.datetime.fromisoformat(elozo["futas_utc"]) < dt.timedelta(hours=24):
            print("hódtavak: a mai adat már megvan")
            return
    req = urllib.request.Request(FORRAS, headers={"User-Agent": "basin.equora.institute (EQUORA Institute)"})
    d = json.load(urllib.request.urlopen(req, timeout=60))
    i = d["ismert_helyek"]
    megyek = {n: {"hodgyanus_to": m["tavak_db"], "terulet_ha": m["terulet_ha"], "m3_kozep": m["m3"]["kozep"],
                  "epitett_kizarva": m["epitett_db"]} for n, m in d.get("megyek", {}).items()}
    p["hodtavak"] = {
        "futas_utc": most.replace(microsecond=0).isoformat(),
        "forras": FORRAS, "modszer": MODSZER, "licenc": d.get("licenc"), "keszult": i.get("keszult") or d.get("keszult"),
        "evek": i["evek"], "helyek": i["helyek"], "uj_viz_helyek": i["uj_viz_helyek"], "uj_viz_m2": i["uj_viz_m2"],
        "m3": i["m3"], "kontroll_pontok": i["kontroll"]["pontok"], "kontroll_uj_viz": i["kontroll"]["uj_viz_pontok"],
        "melyseg_m": d["modszer"]["melyseg_m"], "megyek": megyek,
        # Közelítő hely (2026-12-05): kb. 10 km-es négyzet neve és megyéje; a pontos hely környezetvédelmi okból belső adat.
        "kozelito": [{k: c[k] for k in ("hely", "megye", "fajta", "helyek", "m3_kozep")}
                     for c in (d.get("kozelito") or {}).get("negyzetek", [])],
        "kozelito_leiras": (d.get("kozelito") or {}).get("leiras"),
    }
    PARAMS.write_text(json.dumps(p, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"hódtavak: {i['uj_viz_helyek']}/{i['helyek']} helyen új víz, {i['m3']['kozep']} m³ ({i['m3']['also']}–{i['m3']['felso']})")


if __name__ == "__main__":
    main()
