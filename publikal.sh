#!/bin/bash
# publikal.sh — kézi publikálás úgy, hogy a bot friss adatát NE írjuk felül.
#
# A data.json és a data.js generált fájl: a bot óránként újraírja és kiteszi.
# Ha kézi deploykor a saját, régi példányunkat másoljuk fel, VISSZAÁLLÍTJUK a
# lapot egy korábbi állapotba — pontosan ez történt 2026-08-11-én, kilenc órát
# visszaléptetve az adatot.
#
# Ezért a kézi publikálás mindig az ÉLŐ adatot tölti le, és csak a statikus
# fájlokat cseréli. Ha a saját friss adatunkat akarjuk kitenni, előbb
# ./frissit.sh, ami maga is publikál.

set -euo pipefail

# A wrangler rögzített verzióval fut, a ~/node_modules megkerülésével. Ott egy
# régebbi telepítés ül, amelynek esbuildja ezen a gépen a macOS indítás előtti
# ellenőrzésén megakad (a folyamat a dyld indulásánál áll). Az üres --prefix miatt
# az npm a saját gyorsítótárából futtatja a megadott verziót; a munkakönyvtár
# marad, így a functions/ mappa is a helyén van.
WRANGLER_VERZIO="4.162.0"
wrangler_futtat() {
  mkdir -p "$HOME/.basin-npx"
  npm exec --prefix "$HOME/.basin-npx" --yes --package="wrangler@$WRANGLER_VERZIO" -- wrangler "$@"
}

# ── Frissesség-ellenőrzés ────────────────────────────────────────────────
# A publikal.sh a MEGLÉVŐ data.json-t viszi ki. Ha az régi — mert csak a
# lapot szerkesztettük, és nem futott adatgenerálás —, akkor felülírja a bot
# friss adatát az élő lapon. Ez 2026-08-19-én háromszor megtörtént: a bot
# 07:48-kor kitette a friss mérleget, három kézi publikálás visszaírta a
# tegnapit, és a lap 17 órásnak látszott.
# Előnézeti kitételnél (BASIN_AG=elonezet ./publikal.sh, lásd elonezet.sh) az éles lap adata érintetlen marad,
# ezért ott a kérdés elmarad.
if [ -f data.json ] && [ -z "${BASIN_AG:-}" ]; then
  KOR=$(( $(date +%s) - $(stat -f %m data.json 2>/dev/null || stat -c %Y data.json) ))
  if [ "$KOR" -gt 10800 ]; then          # három óra
    ORA=$(( KOR / 3600 ))
    echo ""
    echo "!! A data.json ${ORA} órája nem frissült."
    echo "   Ha most publikálsz, a bot frissebb adatát írod felül az élő lapon."
    echo "   Adatfrissítéshez:  ./frissit.sh"
    echo ""
    printf "   Mégis folytatod? [i/N] "
    read -r VALASZ
    case "$VALASZ" in
      i|I|igen|y|Y) echo "   Rendben, folytatom." ;;
      *) echo "   Kilépés."; exit 1 ;;
    esac
  fi
fi

cd "$(dirname "$0")"

ELO="https://basin.equora.institute"
# Az angol valtozat a magyar forrasbol generalodik, kozvetlenul publikalas elott,
          # igy a ket nyelv nem tud szetcsuszni.
mkdir -p _publish
cp index.html logo.png logo.svg terkep.json robots.txt sitemap.xml llms.txt googled3302b927f898901.html favicon.ico favicon-32.png apple-touch-icon.png _publish/
cp -R fonts _publish/ && cp _headers _routes.json 404.html impresszum.html adatkezeles.html og.png _publish/
# Egy mérce közelről (2026-11-19): a nézet szkriptje, stílusa és a lapok név → törzsszám táblája.
cp merce.js merce.css mercek_tsz.json _publish/
# A főoldal kiemelt megfigyelése (2026-12-05): a bot (basin.yml) kiteszi, a kézi publikálásból kimaradt (2026-12-21) —
# egy kézi kitétel a kiemelt.js nélkül hagyta volna a főoldalt.
cp kiemelt.js _publish/
# Hierarchikus lap (2026-11-25): a főoldal a fooldal.html, az aloldalak a teljes index.html-ből készülnek.
python3 oldalak.py _publish
# A medence mintázatai (2026-11-22): a publikus bázis, a tanuló réteg teszi a repóba.
if [ -f szerkezet.json ]; then cp szerkezet.json _publish/; fi

# Az élő adat marad érvényben; helyi másolattal csak akkor pótoljuk, ha a
# letöltés nem sikerül.
#
# A letöltött példányt tartalom szerint is ellenőrizzük. A Cloudflare Pages egy
# hiányzó fájlra az index.html-t adja, 200-as kóddal: a curl ezt sikernek látja.
# 2026-10-31-én így került HTML a duna.json helyére az első kitételnél.
ervenyes() {
  case "$1" in
    *.json) /usr/bin/python3 -c 'import json,sys; json.load(open(sys.argv[1]))' "$1" 2>/dev/null ;;
    *.js)   head -c 40 "$1" | grep -q '^window.BASIN_DATA' ;;
    *)      true ;;
  esac
}
for f in data.json data.js duna.json; do
  if curl -fsSL -m 30 "$ELO/$f" -o "_publish/$f" && ervenyes "_publish/$f"; then
    echo "  $f: az élő példány marad"
  else
    echo "  !! $f nem tölthető le, a helyi másolat megy ki"
    if [ -f "$f" ]; then cp "$f" "_publish/$f"; else echo "  !! $f helyben is hiányzik, kimarad"; fi
  fi
done

# A főoldal JavaScript nélkül is olvasható változata (2026-12-10): a kiemelt megfigyelés, a négy kártya és a
# frissességi tábla a kiadott HTML-be kerül, az imént letöltött élő adatból. Hiba esetén a lap változatlan marad.
node statikus.js _publish || true

# ── Lapteszt ─────────────────────────────────────────────────────────────
# A node --check csak szintaxist néz. Egy nem létező változó vagy elrontott
# blokkhatár szintaktikailag tökéletes, futáskor viszont megállítja az egész
# szkriptet — és a lap üresen marad. 2026-09-07-én ez ötször fordult elő
# egy nap alatt, ezért a publikálás előtt most lefut a teljes logika.
# A mérce-nézet külön fájlban él (merce.js), a továbbító függvény a functions/motor alatt: mindkettőt
# ellenőrizzük, a továbbítót álkérésekkel le is futtatjuk.
if ! node --check merce.js || ! node tesztmotor.mjs; then
  echo "!! A mérce-nézet vagy a /motor továbbító hibás — a publikálás megállítva."
  exit 1
fi
if ! node tesztfooldal.js _publish/data.json; then
  echo "!! A főoldal logikája hibás — a publikálás megállítva."
  exit 1
fi
if [ -f tesztlap.js ]; then
  if ! node tesztlap.js; then
    echo "!! A lap logikája futásidőben elhasal — a publikálás megállítva."
    exit 1
  fi
fi

# A zárt vízszámla (vizszamla.nosync) fájljai ide nem kerülhetnek ki (2026-12-11): a _publish mappa nem ürül
# futások között, és 2026-12-05-ről négy vizszamla* fájl maradt benne; egy kézi publikálás nyilvánossá tette volna.
if ls _publish/vizszamla* >/dev/null 2>&1; then
  echo "!! A _publish mappában vízszámla-fájl van (zárt anyag) — a publikálás megállítva:"; ls _publish/vizszamla*
  exit 1
fi

wrangler_futtat pages deploy _publish \
    --project-name "${BASIN_PAGES_PROJECT:-basin}" --commit-dirty=true ${BASIN_AG:+--branch "$BASIN_AG"}
