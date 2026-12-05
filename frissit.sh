#!/bin/bash
# frissit.sh — a teljes frissítési ciklus egyetlen belépési ponttal.
#
#   ./frissit.sh oras    -> csak a mércék (óránként)
#   ./frissit.sh napi    -> a légköri és talajtagok is (naponta egyszer)
#   ./frissit.sh         -> automatikus: napi, ha ma még nem futott; egyébként óras
#
# A dátumot EGY helyen számoljuk ki, és minden napi scriptnek átadjuk — így nem
# csúszhatnak szét éjfél körül, és a mérleg tagjai egyetlen naphoz tartoznak.

set -uo pipefail
cd "$(dirname "$0")"

VENV="${VENV:-$HOME/cds-env}"
if [ -f "$VENV/bin/activate" ]; then
  source "$VENV/bin/activate"
fi

MOD="${1:-auto}"
JELZO="archiv/.utolso-napi"
GRACE_JELZO="archiv/.utolso-grace"
NAP=$(date -u -v-1d +%Y-%m-%d 2>/dev/null || date -u -d "yesterday" +%Y-%m-%d)
HONAP=$(date -u +%Y-%m)

mkdir -p archiv

if [ "$MOD" = "auto" ]; then
  # A kapu a FELDOLGOZOTT napot nézi, nem a kértet. Az IMERG Early késése miatt
  # a kért nap gyakran nincs meg; ilyenkor visszalépünk. Ha a kapu a kért napot
  # nézné, minden futás újra feldolgozná ugyanazt a napot, és a mérleg tartósan
  # két nappal lemaradna.
  #
  # Így viszont óránként újrapróbáljuk a friss napot, amíg a termék meg nem
  # érkezik — és amint megvan, a mérleg egy napot lép előre.
  FELDOLGOZOTT=$(cat archiv/.feldolgozott-napi 2>/dev/null || echo "")
  if [ "$FELDOLGOZOTT" = "$NAP" ]; then MOD=oras; else MOD=napi; fi
fi

# Minden napi tag hibáját összegyűjtjük, hogy a futás végén egy helyen látszódjon.
HIBAK=""
NAPLO="archiv/futas-hibak.txt"
: > "$NAPLO"
# A wrangler rögzített verzióval fut, a ~/node_modules megkerülésével (részletek a
# publikal.sh-ban). Csak a helyi publikálás használja; a boton a workflow publikál.
WRANGLER_VERZIO="4.162.0"
wrangler_futtat() {
  mkdir -p "$HOME/.basin-npx"
  npm exec --prefix "$HOME/.basin-npx" --yes --package="wrangler@$WRANGLER_VERZIO" -- wrangler "$@"
}

futtat() {                      # futtat <cimke> <parancs...>
  local cimke="$1"; shift
  echo "-- $cimke"
  local ki
  # A hibaüzenetet is elkapjuk: enélkül az Actionsben csend van, és csak
  # napokkal később derül ki, hogy egy tag megállt.
  if ki=$("$@" 2>&1); then
    echo "$ki"
    return 0
  fi
  echo "$ki"
  echo "!! $cimke ELHASALT"
  HIBAK="$HIBAK $cimke"
  # az utolsó két sor elég a diagnózishoz, és elfér a lapon
  printf '%s: %s\n' "$cimke" "$(echo "$ki" | tail -2 | tr '\n' ' ')" >> "$NAPLO"
  return 1
}

if [ "$MOD" = "napi" ]; then
  # A visszalépés átírja a NAP-ot; a kapuhoz az EREDETI kért nap kell.
  KERT_NAP="$NAP"
  echo "== napi frissítés: $NAP"

  # A csapadék és a párolgás egyetlen naphoz tartozik. Az IMERG Early napi terméke
  # 24 óránál többet késik, ezért a legfrissebb nap gyakran hiányzik — ilyenkor
  # visszalépünk. A párolgás CSAK arra a napra fut, amelyikre a csapadék megvan.
  #
  # Az ERA5-Land tartalékot itt szándékosan mellőzzük: öt-hat napos késése miatt
  # egy egy-két napos dátumhoz sosem tud segíteni, viszont minden futásban
  # negyven másodperc CDS-sorbanállást emésztene fel. Visszamenőleges
  # feltöltéshez az era5_precip.py továbbra is kézzel futtatható.
  CSAPNAP=""
  for eltol in 1 2 3; do
    probal=$(date -u -v-${eltol}d +%Y-%m-%d 2>/dev/null \
             || date -u -d "${eltol} days ago" +%Y-%m-%d)
    # A kaput az OMSZ FÖLDI mérése nyitja, nem a műholdas IMERG. Az IMERG csak
    # keresztellenőrzés, mégis ez döntötte el, melyik nap készül el — a v1
    # maradványaként, amikor még ez volt az egyetlen csapadékforrás.
    #
    # 2026-08-24 óta a NASA Earthdata elérhetetlen a bot futójáról ("Network is
    # unreachable"), és emiatt három napig állt a mérleg, pedig az OMSZ-adat
    # végig megvolt.
    if futtat "OMSZ földi csapadék ($probal)" python omsz.py "$probal"; then
      CSAPNAP="$probal"; break
    fi
  done

  if [ -n "$CSAPNAP" ]; then
    NAP="$CSAPNAP"
    # a korábbi napok sikertelen próbái nem hibák, csak a termék késése
    HIBAK=""
    : > "$NAPLO"
    # Az OMSZ földi mérőhálózata az elsődleges csapadék-forrás; az IMERG Early
    # csak tartalék és keresztellenőrzés. Nélküle a műholdas (gyakran
    # felülbecsülő) érték kerülne a mérlegbe.
    # Az IMERG műholdas becslés: keresztellenőrzés, nem elsődleges forrás.
    # Ha nem érhető el, a mérleg nélküle is zár — csak az összevetés marad ki.
    futtat "IMERG műholdas csapadék" python imerg_precip.py "$NAP" || true
    # A referencia-párolgás is földi mérésből: 248 állomás, FAO-56.
    # A sugárzást a többségen a hőmérséklet-ingásból becsüljük — a 39
    # mérő állomáson ellenőrizve az eltérés 0,7%, rendszeres torzítás nélkül.
    futtat "OMSZ referencia-párolgás" python omsz_et0.py "$NAP" || true

    futtat "LSA SAF párolgás" python lsasaf_et.py "$NAP"

    # FUGGETLEN keresztellenorzes: az ERA5-Land parolgasa. Ot-hat napos
    # kesessel jon, ezert het nappal ezelottre kerjuk - a lap kulon
    # panelben mutatja, non a merleg napjatol elterhet.
    ERA5_NAP=$(date -u -v-7d +%Y-%m-%d 2>/dev/null || date -u -d "7 days ago" +%Y-%m-%d)
    futtat "ERA5-Land parolgas keresztellenorzes" python era5_et.py "$ERA5_NAP" || true
  else
    echo "!! a csapadék három napra sem szerezhető meg — a párolgás sem fut,"
    echo "   hogy a mérleg egyetlen napon maradjon"
    HIBAK="$HIBAK csapadék-három-napra-sem"
  fi

  futtat "öntözésigény"      python ontozesigeny.py "$NAP"
  futtat "talaj vízhiány"    python aszaly.py       "$NAP"
  # A talajvíz tízéves összevetése (2026-11-01 óta naponta; előtte kézi futás volt, ezért állt meg augusztus 17-én).
  futtat "talajvíz, tízéves összevetés" python talajviz.py
  futtat "vízkivétel"        python kivetel.py      "$NAP"
  # A Duna napi hozama és a paksi vízhő 1991-től (öntözővíz-szekció). Az utolsó
  # tíz napot frissíti az OVF API-ból; a teljes idősor az archiv/-ban marad.
  futtat "Duna-idősor (öntözővíz)" python ontozoviz.py

  # A teljes medence két fala: SHMÚ Dévény és INHGA Baziás. Napi ritmusú, esőd.
  # A magyar doboz ettől függetlenül működik; kimaradása csak a medence-
  # szekciót hagyja a korábbi állapotában.
  futtat "teljes medence falai" python kulfold.py


  # A GRACE havi termék, a NASA-nál két-három hónapos feldolgozási késéssel.
  # HETENTE ellenőrizzük, nem havonta: a kiadás dátuma kiszámíthatatlan, és egy
  # havi kapuval hetekig nem vennénk észre az új szemcsét. A letöltés úgyis csak
  # akkor történik meg, ha tényleg van új adat.
  UTOLSO_GRACE=$(cat "$GRACE_JELZO" 2>/dev/null || echo "")
  MA_NAP=$(date -u +%Y-%m-%d)
  KELL_GRACE=1
  if [ -n "$UTOLSO_GRACE" ]; then
    HATAR=$(date -u -v-7d +%Y-%m-%d 2>/dev/null || date -u -d '7 days ago' +%Y-%m-%d)
    if [ "$UTOLSO_GRACE" \> "$HATAR" ]; then KELL_GRACE=0; fi
  fi
  if [ "$KELL_GRACE" = "1" ]; then
    if futtat "GRACE készlet-idősor" python grace.py; then
      echo "$MA_NAP" > "$GRACE_JELZO"
    fi
  fi


  # A jelzőbe a KÉRT nap kerül (ma mire próbálkoztunk), nem a feldolgozott.
  # Enélkül a visszalépés beragasztja a ciklust: a kapu sosem látja
  # teljesítettnek a mai napot, viszont a visszalépés mindig ugyanoda jut.
  # A .utolso-napi a kért napot őrzi (mikor próbálkoztunk utoljára),
  # a .feldolgozott-napi azt, ameddig ténylegesen eljutottunk. A kapu ez
  # utóbbit nézi.
  echo "$KERT_NAP" > "$JELZO"
  echo "$NAP" > "archiv/.feldolgozott-napi"

  # A napi ag eredmenyenek naploja. Ha a merleg nem lep tovabb, innen derul ki,
  # melyik termek hianyzott: a GitHub Actions naploja ezt nem mutatja, mert a
  # futtat() elnyeli a hibat, hogy egy hianyzo termek ne allitsa meg az egeszet.
  # 2026-08-19 es 08-21 kozott negyvennyolc futas jelezte magat sikeresnek,
  # kozben a merleg egy napot sem lepett elore.
  {
    echo "kert_nap=$KERT_NAP"
    echo "feldolgozott_nap=$NAP"
    echo "ido=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    if [ -n "${GITHUB_ACTIONS:-}" ]; then echo "hol=bot"; else echo "hol=helyi"; fi
    if [ "$KERT_NAP" != "$NAP" ]; then
      echo "visszalepes=igen"
    else
      echo "visszalepes=nem"
    fi
    echo "--- naplo ---"
    cat "$NAPLO" 2>/dev/null || echo "(ures)"
  } > archiv/napi-diagnosztika.txt
fi

echo "== mércék"
# A Hernad hatarszelvenye: nyitott fal, mert a magyar Sajopuspoki merce a
# torkolat FOLOTT van, igy a Hernad hozama sehol nem szerepel a bejovo oldalon.
# HTML-tablabol jon, ezert a modul minden futaskor ellenorzi a tabla
# szerkezetet (fejlec, oszlopsorrend, allomas megléte); elteres eseten nem ad
# erteket, es hibat jelez - ez a lapra es az Actions naplojaba is kikerul.
  # Vízállás-előrejelzés az OVSZ-től. A lap első előretekintő adata:
  # nem a mi extrapolációnk, hanem a szolgálat hivatalos modellje,
  # saját bizonytalansági sávval. Token nélkül kihagyjuk.
  if [ -n "${HYDROINFO_TOKEN:-}" ]; then
    futtat "OVSZ vízállás-előrejelzés" python hydroinfo.py || true
  fi

python shmu.py; _shmu=$?
if [ "$_shmu" -eq 2 ]; then
  # Tartós hiba: három egymást követő futás sikertelen. Ezt továbbengedjük,
  # hogy a workflow elbukjon, és a GitHub értesítést küldjön.
  echo "!! a Hernád-szelvény TARTÓSAN nem olvasható — az SHMÚ oldala átalakulhatott"
  exit 2
elif [ "$_shmu" -ne 0 ]; then
  # Átmeneti hiba: a frissítés megy tovább, a Hernád kimarad ebből a körből.
  echo "!! a Hernád-szelvény most nem elérhető (SHMÚ) — folytatjuk nélküle"
fi

# Beszivárgás: az aszálymonitoring órás talajnedvessége (hat szint) és csapadéka,
# minden állomásra. A modul maga kapuz: hatóránként dolgozik, közben azonnal
# kilép — ezért itt, az órás ágban hívjuk, a fetch_data.py előtt, hogy a
# params.json új tagja már ugyanebben a körben a lapra kerüljön.
futtat "beszivárgás (órás talajprofil)" python beszivargas.py || true

# Talajfagy és hókészlet (2026-12-05): az aszálymonitoring talajhőmérséklete (10–45 cm, háromóránként)
# és az OVF hóvízkészlet-táblája (naponta); a kettőből a visszatartási ablak. A hokeszlet.py a talajfagy
# után fut, mert az ablak a fagyállapotot is olvassa.
futtat "talajfagy (talajhőmérséklet)" python talajfagy.py || true
futtat "hókészlet (OVF)" python hokeszlet.py || true

# Hódtavak (2026-12-05): az Erdőfigyelő nyílt adatából (forest.equora.institute/adat/hodtavak.json) a hódtavak
# tárolt vize. Naponta egyszer kér, hibánál az előző érték marad.
futtat "hódtavak (Erdőfigyelő)" python hodtavak.py || true

python fetch_data.py || { echo "!! a mérce-lekérés elhasalt"; exit 1; }

# A duna.json minden futásban elkészül a gyorsítótárból, hálózat nélkül:
# a publikálás minden fájlt cserél, ami kimarad, az a lapról is eltűnik.
python ontozoviz.py --json || echo "!! a duna.json most nem készült el"

if [ -n "$HIBAK" ]; then
  echo "== FIGYELEM, kimaradt tagok:$HIBAK"
fi

# Publikálás. Csak akkor, ha be van állítva a Cloudflare Pages projekt.
if [ -n "${BASIN_PAGES_PROJECT:-}" ]; then
  echo "== publikálás"
  # Minden publikálandó fájl egy helyen. Ami kimarad, azt a következő
  # botfutás letörli a lapról — ez korábban a logóval megtörtént.
  mkdir -p _publish
  cp index.html data.js data.json logo.png logo.svg terkep.json robots.txt sitemap.xml llms.txt googled3302b927f898901.html favicon.ico favicon-32.png apple-touch-icon.png _publish/
  if [ -f duna.json ]; then cp duna.json _publish/; fi
  cp -R fonts _publish/ && cp _headers _routes.json 404.html impresszum.html adatkezeles.html og.png _publish/
  # Egy mérce közelről (2026-11-19): az index.html hivatkozik rájuk.
  cp merce.js merce.css mercek_tsz.json _publish/
  # A medence mintázatai (2026-11-22): a publikus bázis, a tanuló réteg teszi a repóba.
  if [ -f szerkezet.json ]; then cp szerkezet.json _publish/; fi
# ── Lapteszt ─────────────────────────────────────────────────────────────
# A node --check csak szintaxist néz. Egy nem létező változó vagy elrontott
# blokkhatár szintaktikailag tökéletes, futáskor viszont megállítja az egész
# szkriptet — és a lap üresen marad. 2026-09-07-én ez ötször fordult elő
# egy nap alatt, ezért a publikálás előtt most lefut a teljes logika.
if [ -f tesztlap.js ]; then
  if ! node tesztlap.js; then
    echo "!! A lap logikája futásidőben elhasal — a publikálás megállítva."
    exit 1
  fi
fi

  wrangler_futtat pages deploy _publish \
      --project-name "$BASIN_PAGES_PROJECT" --commit-dirty=true
fi
