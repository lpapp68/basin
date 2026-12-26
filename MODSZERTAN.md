# A Középső-Duna-medence vízmérlege

## Nyílt, provenance-címkézett monitorozási módszer

**Papp László** · EQUORA Institute · ORCID 0009-0005-6329-5808
Élő felület: https://basin.equora.institute

---

## Összefoglalás

A Középső-Duna-medence vízmérlegét mutatjuk be nyilvános, óránként frissülő felületen.
A medence hidrológiailag majdnem zárt doboz: a Duna Dévénynél belép, Baziásnál kilép,
és a Tisza, a Dráva, a Száva meg a Morava vízgyűjtője teljes egészében belül marad.
A mérleg minden tagja **provenance-osztályt** kap — helyszíni mérés, helyszíni adatból
számított, műholdas becslés, számított vagy helyőrző —, és a hiányzó tudás a felületen
külön számként jelenik meg. A módszer központi tervezési döntése, hogy a készletváltozás
**maradéktagként** áll elő: így a mérlegben megjelenő eltérés azt méri, mennyire zárt a
mérési rendszer.

---

## 1. A doboz

| | terület | falak | állapot |
|---|---|---|---|
| `hu` Magyarország | 93 030 km² | 11 belépő és 3 kilépő magyar mérce, órás hozammal | **aktív** |
| `mdb` Középső-Duna-medence | ~445 900 km² | Duna, Dévény (SHMÚ) és Duna, Baziás (INHGA) | falak bekötve, a doboz még nem aktív |

**A terület levezetése és a mért szelvény két különböző dolog.** A ~445 900 km² a
Vaskapu I. vízgyűjtőjéből (577 250 km²) mínusz a Duna dévényi vízgyűjtőjéből
(~131 350 km²) áll elő — ez a szakirodalmi medencehatár. A ténylegesen **mért** kilépő
szelvény ezzel szemben **Baziás** (fkm 1072), amely a Tisza, a Száva és a Velika Morava
torkolata után, a Vaskapu gátja **előtt** van. A kettő közti szakasz hozzáfolyása a
mérlegből kimarad; ez a nyitott tételek között szerepel.

**A magyar doboz azért aktív, mert a területi tagok maszkja országhatárra készült.**
A csapadék és a párolgás területtel skálázódik, ezért a doboz átváltásához a maszkot
vízgyűjtő-poligonra kell cserélni (HydroSHEDS/HydroBASINS). A második akadály a
kadencia: a baziási hozam naponta jön, ezért az `mdb` doboz mérlege napi ütemű lenne.

**A magyar doboz nyitott falai:** Hernád, Kraszna, Fekete-Körös, Berettyó, valamint a
határon átnyúló felszín alatti vízáramlás. Ezek a maradéktagban jelennek meg.

---

## 2. A mérlegegyenlet és az előjelek

    P + Q_be − ET − Q_ki − kivétel_veszteség = ΔS

**Előjel-konvenció:** a dobozba érkező tételek pozitívak, a távozók negatívak. Az öt tag
összege adja a készletváltozást.

**A központi döntés:** a ΔS maradéktagként áll elő. Ez a szokásos vízmérlegek
fordítottja, és szándékos — így a mérlegben megjelenő eltérés megmondja, mennyire
hihető a többi tag.

---

## 3. A tagok és az öt provenance-osztály

| Tag | Forrás | Kadencia | Osztály |
|---|---|---|---|
| Vízállás, vízhő | OVF Országos Vízjelző Szolgálat | órás | helyszíni mérés |
| Vízhozam | OVF, vízállásból vízhozamgörbével | órás | helyszíni adatból számított |
| Talaj vízhiánya | OVF Aszálymonitoring, WD35 és WD80 | napi | helyszíni mérés |
| Csapadék | GPM IMERG Early, 0,1° | napi | műholdas becslés |
| Párolgás | EUMETSAT LSA SAF DMETv3, 0,05° | napi | műholdas becslés |
| Referencia-párolgás | EUMETSAT LSA SAF METREF | napi | műholdas becslés |
| Készlet-anomália | NASA/JPL GRACE és GRACE-FO mascon | havi, 40–60 nap késéssel | műholdas becslés |
| Medence falai | SHMÚ Dévény, INHGA Baziás | napi | helyszíni adatból számított |
| Vízkivétel | éves statisztika × havi profil × veszteséghányad | napi | számított |
| Paks hűtővíz | blokkteljesítményből arányosítva | 30 perc | számított |
| Készletváltozás | maradéktag | napi | számított |

### Az osztályok jelentése

- **helyszíni mérés** — műszer mérte a helyszínen. Példa: a vízállás Paksnál, centiméterben.
- **helyszíni adatból számított** — a folyók vízhozama: helyszíni vízállásból, kalibrált
  vízhozamgörbével. Külön osztályt kap, mert a görbe a mederbevágódással vándorol —
  ugyanaz a jelenség, amely a paksi szivattyúk szívócsonkját víz fölé emelte.
- **műholdas becslés** — műholdas mérésekből modellel visszaszámítva. Példa: a párolgás
  a Meteosat sugárzási adataiból; a GRACE tömeganomália-inverzióból, kb. 300 km-es
  természetes felbontással.
- **számított** — más tételekből, feltételezésekkel. Példa: az augusztusi öntözés az
  éves 154 millió m³ havi eloszlásából.
- **helyőrző** — nagyságrendi becslés, amíg a forrás bekötésre vár.

**Az osztály a forrásnál dől el, és a felület csak megjeleníti.** Az egyes lekérő
scriptek írják be a `params.json`-be; a `fetch_data.py` továbbadja, felülírás nélkül.
Ez a szabály egy korábbi hiba után született (lásd a változásnaplót).

### Három óra a fejlécben

A mérleg három sebességű adatból áll össze: **órás** (vízállás, hozam, vízhő), **napi**
(csapadék, párolgás), **havi** (készletváltozás). A három számlap a fenntartás vizuális
formája. Mindhárom dátum magából az adatból származik, ezért egy forrás leállása a
fejlécben azonnal látszik.

A rendszer hibaként jelzi, ha a csapadék és a párolgás dátuma eltér: egy mérleg tagjai
egyetlen naphoz tartoznak.

---

## 4. Területi átlagolás

A csapadék és a párolgás **országhatár-maszkkal** átlagolódik. A maszk a Natural Earth
10m közigazgatási határából készül, sugárvetéses pont-a-poligon eljárással, cellánként
valódi gömbi területtel súlyozva.

**Ellenőrzés:** a maszkolt terület 0,05°-os rácson 93 218 km², a hivatalos 93 030-hoz
képest 0,2% eltéréssel.

**A korrekció nagysága:** a korábbi befoglaló téglalap 223 000 km², vagyis a maszkolt
terület annak 42%-a. A téglalap-átlag 58%-ban külföldi területet mért. A váltás a
párolgás napi értékét 2,20-ról 1,90 mm-re módosította — 14% szisztematikus eltérés.

---

## 5. A teljes medence két fala

A `kulfold.py` két nyilvános forrásból olvassa a doboz falait:

| Fal | Forrás | Formátum | Példa (2026-08-07) |
|---|---|---|---|
| Belépő — Duna, Dévény | SHMÚ napi jelentés | táblázat: vízállás, hozam, vízhő | 981,0 m³/s |
| Kilépő — Duna, Baziás | INHGA napi bulletin | próza | 1 400,0 m³/s |

**A medence hozzáfolyása 419 m³/s** — ennyit ad hozzá a Tisza, a Dráva, a Száva, a
Morava és minden belső hozzáfolyás együttvéve, nagyjából 446 ezer km²-ről. A kilépő
hozam a sokéves augusztusi átlag (3 900 m³/s) **36%-a**.

**Két fenntartás.** Mindkét forrás operatív, korrekció nélküli adat; a SHMÚ ezt ki is
mondja. A baziási hozam a bulletin *szövegéből* származik, ezért a minta törékeny —
átfogalmazás esetén a script hangosan elhasal, ahelyett hogy csendben rosszat írna.

**A dunai profil és a bősi hatás.** A SHMÚ jelentéséből a magyar szakasz előtti profil
is kiolvasható: Dévény 981 → Medve 722 → Komárom 761 → Párkány 790 m³/s. A Dévény és
Medve közti 259 m³/s-os esés a bősi vízlépcső üzemrendjéből ered — a víz nagy része az
üzemvízcsatornán halad. Üzemeltetési átrendezés, nem vízveszteség.

---

## 6. Paks mint küszöb-csomópont

Paks külön szekciót kap, mert ez az egyetlen pont az országban, ahol néhány centiméter
vízszint és néhány tizedfok hőmérséklet **korlátozhatja a blokkok termelését**. A mérleg
többi tétele mennyiségről szól; ez küszöbökről.

**Két vízoldali fal:** a szivattyúk szívócsonkjának magassága, és a 30 °C-os hőterhelési
korlát a melegvíz-csatorna torkolatától 500 méterre.

**A hűtővízkivétel állapotfüggő.** A névleges üzem kondenzátorhűtése kb. 100 m³/s, a
leállított blokkok fenntartó hűtése kb. 100 m³/**perc** — hatvanszoros különbség. A
blokkteljesítmény kizárólag ezt az arányosítást szolgálja.

---

## 7. Vízkivétel: teljes kivétel és veszteség

Az éves statisztikai mennyiség havi profillal napi értékké alakul, majd
veszteséghányaddal szorzódik.

| Tétel | Éves mennyiség | Forrás | Augusztusi kivétel | Ebből veszteség |
|---|---|---|---|---|
| Halastavak | 356 millió m³ | ÁSZ, 2019–2023 átlag | 22,6 m³/s | 15,8 |
| Mezőgazdasági öntözés | 154 millió m³ | ÁSZ, 2019–2023 átlag | 13,8 m³/s | 12,4 |
| Lakossági ivóvíz | 38,7 m³/fő/év | KSH, 2022 | 12,9 m³/s | 3,2 |
| Ipar, Paks nélkül | 290 millió m³ | származtatott | 9,0 m³/s | 1,4 |
| Paks hűtővíz | állapotfüggő | blokkteljesítményből | 13,0 m³/s | 0,0 |
| **Összesen** | | | **71,3 m³/s** | **32,8** |

**A megkülönböztetés lényegi.** A halastavakhoz vezetett víz bruttó szolgáltatott
mennyiség: egy része leeresztéskor visszatér, más része talajvizet táplál. A mérlegbe
kizárólag a veszteségrész számít — ami a vizsgált időszakon belül kívül marad a magyar
vízrendszeren.

**A veszteséghányadok feltételezések:** öntözés 90%, halastavak 70%, ivóvíz 25%,
ipar 15%. Mérési alapjuk hiányzik; a vízkészletjárulék-bevallások adnának helyettük
tényadatot.

**Az öntözési statisztika hiányos.** A KSH kimondja, hogy az engedély nélküli
vízkivételek kimaradnak belőle, és tanulmányok ezeket a bejelentett mennyiség
duplájára becsülik.

---

## 8. A talaj rekesze és a tartózkodási idő

Az OVF aszálymonitoring-hálózata adja a talaj rekeszét: óránkénti talajnedvesség hat
mélységben (10–75 cm), és napi vízhiány **milliméterben** (WD35, WD80).

**Példa, 2026. augusztus 5.:** a 80 cm-es rétegben Kiskunfélegyházán 35,0 mm,
Apajon 34,7 mm, Csólyospáloson 18,3 mm hiányzik; öt állomás átlaga 26,6 mm.

**Három rekesz, három nagyságrend:**

- **napok** — a folyó. A Duna nagyjából egy hét alatt halad át az országon.
- **hetek** — a talaj. A fenti hiány ennyi idő alatt épült fel, és esőből ennyi alatt
  tölthető vissza.
- **évtizedek** — a talajvíz. A Duna–Tisza közi hátságon 2–5 méterrel süllyedt az
  1970-es évek óta, helyenként 10 méterrel.

**A módszer egyik érdemi állítása ebből következik:** a folyón átfolyó víz és az aszály
két külön rekeszben van. A Duna vize a gyors rekeszben forog, a szárazság a lassúban
mélyül.

**A hiány és a napi párolgás hányadosa pótlási időegyenérték**, nem tartózkodási idő:
azt mondja meg, mekkora csapadék töltené vissza a gyökérzónát.

---

### Beszivárgás: nedvesedési front és zárási teszt (`beszivargas.py`, 2026-11-14)

Forrás: az OVF aszálymonitoring hivatalos API-ja (`api.php`, `getmeas`), órás
adatok minden állomásra — talajnedvesség 10, 20, 30, 45, 60 és 75 cm-en (varid 8–13,
V/V %, kalibrált), csapadék (varid 15). Az időbélyegek helyi idő szerintiek.

- **Esemény:** a 0,2 mm/óra feletti esős órák, 24 óránál rövidebb szünetekkel
  összefűzve; legalább 10 mm.
- **Alapállapot:** szintenként az első esős óra előtti hat óra átlaga.
- **Front-érkezés:** az első óra, amikor a szint legalább 0,4 százalékponttal az
  alap fölé megy, és utána négy órán át 0,3 pont fölött marad. Sebesség: a
  szomszédos szintek érkezési idejének különbségéből, cm/nap.
- **Tárolt víz:** ΔS = Σ Δθ × rétegvastagság, a szondák köré osztott
  rétegekkel: 0–15, 15–25, 25–37,5, 37,5–52,5, 52,5–67,5, 67,5–75 cm
  (150/100/125/150/150/75 mm, összesen 750 mm). Ahol a front két szonda között
  jár, a réteg egésze a szonda értékét kapja — a frissen nedvesedő rétegnél
  ez felfelé torzít.
- **Talajban maradt hányad:** ΔS / P, ahol P az eső kezdete óta lehullott
  csapadék. Példa: 20 mm esőből 14 mm többlet a 0–75 cm-ben, ez 70%. A lefolyási
  tényező (lefolyt víz / csapadék) párja a talaj oldalán. Osztályok (zárójelben
  a belső kulcs):
  - 50–110%: a szonda és az esőmérő összhangban van (`zaro`);
  - 110% fölött: a talaj többet mutat, mint amennyi esett (`tobblet`). Lehetséges
    okok: oldalról befolyó víz, mélyedés, víz a szondacső mentén, a szél miatt
    keveset fogó esőmérő, a frissen nedvesedő réteg felfelé torzító becslése;
  - 50% alatt: a víz nagyobb része továbbment (`hiany`). Lehetséges okok:
    75 cm alá szivárgás, a szondát megkerülő áramlás, párolgás, felszíni
    lefolyás, a növényzet által felfogott víz.
- **Zárási teszt:** a talajban maradt hányad a szondát és a mellette álló
  csapadékmérőt együtt teszteli; az események sorozata állomásonkénti
  megbízhatósági jelet ad. A név a vízmérleg zárásának (water balance closure)
  gondolatára utal, amely a mérleg egymástól függetlenül meghatározott tagjait
  illeszti egymáshoz (lásd pl. Pan et al. 2017, HESS 21, 5401,
  doi:10.5194/hess-21-5401-2017). Ez a teszt a mérlegnek a csapadék- és a
  készletváltozás-tagját veti össze; a párolgást és a 75 cm alá szivárgást az
  50–110%-os sáv szélessége fogadja be.
- **Szóhasználat:** a hidrogeológiában a „tárolási tényező” a víztartó réteg
  tárolási tényezőjét (S), a „beszivárgási tényező” a csapadék talajvízig jutó
  hányadát jelöli. Ez a mutató ezért leíró nevet kapott: talajban maradt
  hányad (2026-11-19-ig a lapon: zárási arány).
- **Talajvíz:** a hátsági állomások 10 km-es körzetében a legközelebbi
  működő kutak (OVF nyílt adat-API, adatfajta 69). Távolság EOV-koordinátában.
  Emelkedés az eső kezdete óta, és ugyanez a megelőző tíz nap Theil–Sen-trendjéhez
  mérve. A 15 cm-nél nagyobb egylépéses ugrást mutató kutak kimaradnak
  (adatszakadás, új nullpont).
- **Előzetes rögzítés:** `elozetes_rogzites.json`. A várakozás SHA-256 hash-t kap
  a tartalmából; a modul minden futáskor ellenőrzi, a célidő után kiértékeli, az
  eredményt az `archiv/beszivargas_rogzites_eredmeny.json` őrzi.

Kimenet: `params.json` → `beszivargas`; `archiv/beszivargas_napi.csv` (napi
profil állomásonként); `archiv/beszivargas_esemenyek.json` (esemény-összegzések).
A modul hatóránként dolgozik; a Hátság állomáslistája munkadefiníció (a hátság
és peremei), a talajtípust az adat mutatja meg.

### Tanuló réteg (2026-11-14)

Három mennyiséget saját fejlesztésű tanuló algoritmus becsül (az i-Tango Tanácsadó
Kft. szellemi tulajdona). A tanulás a nyilvános repón kívül fut; a repóba és a lapra
csak az eredmény kerül (`tanulo.json`). Itt a bemenetek, a kimenetek és az
érvényesítés szabálya áll.

- **Párolgási állapot.** Bemenet: az aszálymonitoring 0–75 cm-es tárolt vize és
  felső rétege (állomásonként a saját 5–95%-os tartományában), az évszak és a
  referencia-párolgás; cél: a tényleges / referencia-párolgás aránya (LSA SAF
  DMETv3 és METREF, az állomás cellájában). A tanult összefüggésből állomásonként:
  a mért arány, az ugyanerre az évszakra nedves talajjal várható arány, és a kettő
  hányadosa, vagyis amennyit a víz hiánya elvesz. Négy állapot: vízkorlátozott,
  nyugalmi (évszak-korlátozott), aktív, mélyről táplált. Kiinduló tanítókészlet:
  augusztusi napok 2016–2025, 2025 tavasz–nyár és ősz ritkított mintája, 2026 ősze;
  utána naponta bővül. **Érvényességi feltétel:** a vízkorlátozott és a mélyről
  táplált állapot, valamint a víz miatti levonás százaléka csak akkor kerül a lapra,
  ha a július közepére számolt tanult görbe a száraz és a nedves vég között
  legalább 0,10-dal emelkedik. Amíg ez nem teljesül, csak a nyugalmi és az aktív
  állapot különül el.
- **Hőmérséklet-korrekció.** A kapacitív szondák értéke a talaj hőmérsékletével
  együtt mozog. Szondánként és szintenként az esőmentes órák napi ciklusából
  (24 órás mozgóátlagtól való eltérés) becsüljük az érzékenységet (V/V% / °C),
  elfelejtő súlyozással folyamatosan frissítve; 0,3 alatti korrelációnál nem
  korrigálunk. Ezzel az esemény ΔS-e korrigálva is megjelenik.
- **Vízállás-előrejelzés.** Az OVSZ minden kiadott előrejelzését (a `params.json`
  git-történetéből 2026-09-04-től, utána minden futásból) összevetjük a mért
  vízállással (OVF nyílt adat-API). Mércénként a hibát tanuljuk az
  előretekintés, az előrejelzett változás és a megelőző 24 óra trendje
  függvényében. **Érvényesítés:** időrendi szétválasztás, a legutóbbi 20% kiadás a
  tanításból kimarad. A javítás csak akkor kerül a lapra, ha ezen a részen a
  négyzetes középhibája legalább 5%-kal kisebb a szolgálatinál. A tanult sáv a
  kihagyott részen mért hibák 10–90%-a; mellé kerül, hogy a mért érték az esetek
  hány százalékában esett a szolgálat saját sávjába.

## 9. Öntözésigény kontra tényleges kivétel

`ETc = Kc × ET_ref`, `hiány = max(0, ETc − ET_act)`, Kc tartományként (0,8–1,2).

**Példa, 2026. augusztus 4.:** referencia-párolgás 5,30 mm/nap, tényleges 1,92 mm/nap,
vízstressz-index 0,36. A 4,3 millió hektár szántó vízhiánymentes ellátásához naponta
100–191 millió m³ víz kellene — nagyjából annyi, amennyi a folyókon beérkezik az
országba.

Figyelemre méltó egybeesés: a vízstressz-index 36%, és a baziási hozam is a sokéves
augusztusi átlag 36%-a. Két független mérés, azonos irány.

### Öntözővíz a Dunából: egy szivattyútelep forgatókönyve

A szekció egy elképzelt mezőföldi szivattyútelepet tesztel a dunaújvárosi szelvény
fölött, 1991. január 1-jétől napi léptékben. Három paraméter állítható: az éves
öntözési igény (alapérték 700 millió m³ = 350 000 ha × 200 mm, mindkettő
feltételezés), a szivattyú-kapacitás (alapérték 81 m³/s = 700 millió m³ / 100 nap)
és a B üzemmód küszöbe (alapérték a napi hozamok mediánja).

**Adat.** `ontozoviz.py` → `archiv/duna_napi.csv` (gyorsítótár) és `duna.json` (a lap ebből számol).

- Vízhozam: OVF nyílt adat-API, Duna–Dunaújváros (547), a negyedórás és órás hozam
  napi átlaga, CET-napra. A paksi szelvény hozama 2021–2025-ben hiányos az API-ban,
  ezért Dunaújváros a referencia; ez a mezőföldi szakasz maga.
- Vízhő: OVF, Duna–Paks (549). Elsődleges a reggeli felszíni észlelés (85-ös
  adatfajta, 1991-től); ahol hiányzik — 2026-ban teljes egészében —, a mederfenéki
  szonda (89-es, 2002-től) napi átlaga. A 2002–2025-ös közös napokon a két sor
  átlagos eltérése 0,01 °C, a 23 °C fölötti napokon viszont a szonda napi átlaga
  0,4 °C-kal alacsonyabb; a pótolt napok a meleg napokat inkább alulbecsülik.

**Igény.** Az éves mennyiség a `kivetel.py` havi profilja szerint oszlik el (április
3%, május 12%, június 22%, július 28%, augusztus 24%, szeptember 9%, október 2%),
hónapon belül egyenletesen.

**A üzemmód — kivétel az igény szerint.** A napi kivétel `w = min(kapacitás, igény)`.
Paks-nap: a paksi vízhő legalább 25 °C, és a dunaújvárosi hozam a Q20 alatt jár (az
1991–2025-ös napi hozamok 20%-os percentilise, 1 480 m³/s). A melegedés teljes
elkeveredéssel:

    ΔT = H/(ρc) · (1/(Q − w) − 1/Q),   H = P · (1/η − 1)

ahol P = 2 000 MW névleges villamos teljesítmény, η = 0,33 (feltételezés),
ρc = 4,19 MJ/(m³·K). Alsó becslés: a hatósági pont (500 m) a csóván belül van.

**B üzemmód — csak a küszöb fölötti vízből.** A napi kivétel
`v = min(kapacitás, max(0, Q − küszöb))`, egész évben; a vízgazdálkodási év
november 1-jén indul üres tárolóval. A szükséges tároló hátrafelé haladó
szekvens-csúcs számításból jön: a legnagyobb előre feltöltendő készlet, amely a
későbbi hiányokat fedezi. Párolgási és szivárgási veszteség nélkül.

**Eredmény az alapértékekkel (a 2026-10-31-i futás).**

- Dunaújváros havi medián hozama március–júliusban 2 230–2 665 m³/s,
  október–januárban 1 585–1 760 m³/s. A szabad víz ablaka az alpesi olvadás;
  a tél a szárazabb időszak.
- Paks-napok: 1991–2008 között 27, 2009–2026 között 114, ebből 2026-ban 44. Ezeken
  a napokon az A üzemmód 2026-ban a Duna átlag 7,8%-át, legfeljebb 11,2%-át vinné el,
  teljes elkeveredéssel legfeljebb +0,19 °C-kal. A Paks-napok 91%-a júliusra és
  augusztusra esik.
- B üzemmód, 1991/92–2024/25: 31/34 évben teljesül az igény; tárolás nélkül medián
  463 millió m³ jut a földekre; a szükséges tároló medián 209 millió m³ (350 000 ha-on
  60 mm), minden ötödik évben legalább 372 millió m³. Paks-napon a telep áll, amíg a
  küszöb a Q20 fölött van.
- 2025/26-ban a B üzemmódban kivehető víz 122 millió m³, korlátlan tárolóval is
  578 millió m³ hiányzik: a küszöbszabály a száraz években a tavaszi ablakban is szűkös.

---

## 10. A számok érvényességi köre

1. **A doboz Magyarország területe.** A teljes medence falai bekötve, a váltás a maszkon
   és a kadencián múlik.
2. **A mért kilépő szelvény Baziás, a területi levezetés a Vaskapué.** A köztes szakasz
   hozzáfolyása a mérlegből kimarad.
3. **A vízkivétel számított.** Az éves mennyiségek hivatkozott statisztikák; a havi
   eloszlás és a veszteséghányad feltételezés.
4. **Az ipari kivétel származtatott** — a teljes nettó kivételből levonással.
5. **Az LKV frissessége tisztázásra vár.** A „mérce a mindenkori kisvíz alatt" állítás
   azon áll, mikor frissítette az OVF ezeket az értékeket.
6. **A GRACE 300 km-es felbontású**, 40–60 napos késéssel. Trendre alkalmas, egyetlen
   hónapra kevésbé. Tízéves meredekség: −1,30 km³/év, 257 havi pontból, 2002 áprilisától.
7. **A maszk országhatár.** A vízgyűjtő-poligon a következő lépés.
8. **Az aszálymonitoring végpontja visszafejtett** a lap JavaScriptjéből.
9. **A baziási hozam prózából származik**, ezért a minta törékeny.
10. **A vízhozamgörbék a mederbevágódással vándorolnak.**
11. **A két párolgásbecslés eltér.** A különbség a felületen külön számként szerepel, és
    a mérési rendszer nyitottságát méri.
12. **A meder és a felszín alatti víz cseréje a dobozon belüli átrendezés**, ezért a
    maradéktagot nem növeli — a határon átnyúló felszín alatti áramlás viszont igen,
    és azt nem mérjük.

---

## 11. Licencek

| Elem | Licenc |
|---|---|
| A kód | MIT |
| A dokumentáció | CC BY 4.0 |
| Copernicus / ERA5-Land | Copernicus-licenc, hivatkozási kötelezettséggel |
| EUMETSAT LSA SAF | CC BY 4.0, Trigo et al. (2011) hivatkozással |
| NASA GPM IMERG, GRACE-FO | nyílt, hivatkozási kötelezettséggel |
| holadelej.hu (paksi üzemállapot) | CC BY 4.0 |
| **OVF, SHMÚ, INHGA adat** | **tisztázás alatt — adatigénylés folyamatban** |

---

## 12. Reprodukálhatóság

    ./frissit.sh napi      # a teljes napi ciklus, hét forrásból
    ./frissit.sh oras      # csak a mércék

vagy egyenként:

    python maszk.py            # határvonal és maszk
    python imerg_precip.py     # csapadék (tartalék: era5_precip.py)
    python lsasaf_et.py        # párolgás
    python ontozesigeny.py     # referencia-párolgás, vízstressz
    python aszaly.py           # talaj vízhiánya
    python kivetel.py          # vízkivétel modell
    python ontozoviz.py        # Duna-idősor 1991-től → duna.json (öntözővíz)
    python kulfold.py          # a teljes medence két fala
    python grace.py            # készlet-anomália idősor, havonta
    python fetch_data.py       # mércék és mérleg → data.json

A hitelesítés a `~/.netrc` és a `~/.cdsapirc` fájlokból érkezik; a kód kulcsot mellőz.
A ciklus GitHub Actionsben óránként fut. Az `archiv/` mappa a saját napi idősort gyűjti
— ez az egyetlen adat, amely újraelőállításra alkalmatlan.

---

## 13. Változásnapló

**Fogalmi pontosítás (2026-11-19)** — A beszivárgás-modul ΔS / P mutatójának
neve a lapon *talajban maradt hányad* (korábban: zárási arány), az osztályok
leíró nevet kaptak: összhangban (50–110%), többet mutat, mint amennyi esett
(110% fölött), a víz nagyobb része továbbment (50% alatt). A *zárási teszt*
név a szonda és a csapadékmérő együttes megbízhatósági vizsgálatát jelöli
(8. szakasz vége). Az adatmezők neve (`arany`, `osztaly`: `zaro` / `tobblet` /
`hiany`) változatlan.

**A Homokhátság talajvize évről évre (2026-12-26)** — `hatsag_talajviz.py`, hetente.

- **Lehatárolás:** a négy hivatalos sekély porózus hátsági víztest (HUAIQ529, 531, 533, 535; összesen
  6604 km², OVF geoportál, INSPIRE), egyszerűsített határral.
- **Adat:** az OVF nyílt API talajvízkútjai (69-es kód, terepszint alatti mélység, cm). Napi, majd havi
  medián; éves átlag legalább 10 hónapnyi adatból. Havi értékek: `archiv/hatsag_kutak.json`.
- **Változás:** két év átlagának különbsége kutanként, a közölt szám a kutak mediánja. A grafikon állandó
  kútkörrel készül (2002-től minden évben van átlaguk); a folyó év az azonos kutak mediánváltozása.
- **Eredmény:** 2005–2015: 0,07 m (124 kút); 2015–2025: 1,98 m süllyedés (121 kút, középső fele
  1,31–2,62 m). A 2010-es, 966 mm-es csapadék után két év alatt kb. 1,1 m volt az emelkedés.
- **Hivatalos határ:** a Duna-részvízgyűjtő JVK4 vitaanyaga (2026, 26. o.) szerint a hatéves időszakra 0,3 m
  a kritikus süllyedés, és gyenge az állapot, ha ez a víztest területének több mint felét érinti. 2019–2024
  között a kutak 88%-a (106/121), 2020–2025 között 96%-a (127/132) volt e fölött. A kutak aránya a területi
  arány közelítése, a kutak eloszlása egyenlőtlen.
- **Eltérés a vitaanyagtól:** a vitaanyag a magasabb térszínekre 1,8–2,2 m-t ad 2019–2024-re; a mi mediánunk
  az összes hátsági kútra 0,98 m, és 1,8 m fölött néhány kút van. A vitaanyag a legerősebben süllyedő
  területet jellemzi, a medián a hátság egészét.
- **Eső-teszt:** öt HungaroMet-állomás (Kiskunmajsa, Kakucs, Kecskemét K-puszta, Baja, Kelebia) havi
  csapadéka. Az évközi szintváltozást a két év háromszög-súlyú csapadékösszege magyarázza; tanítás
  2003–2015 (R² = 0,85). A 2016–2025-ös esőből becsült süllyedés 0,96 m, a mért 2,01 m; a 95%-os előrejelzési
  sáv −0,70 … +2,62 m, tehát a mért érték a sávon belül van. A teszt az esőn túli okok arányát ezért csak
  jelzi; a vízkivétel, a párolgás, a növényzet és a vízelvezetés szétválasztásához további adat kell.

**Tanuló réteg (2026-11-14)** — Párolgási állapot (vízkorlátozott / nyugalmi /
aktív / mélyről táplált) a talajnedvesség és a párolgási arány tanult összefüggéséből;
a vízstressz-lámpa ezt követi. Hőmérséklet-korrekció szondánként. Az OVSZ
vízállás-előrejelzésének tanult hibája, javítás csak kimutatott javulásnál (8. szakasz).

**Beszivárgás-modul (2026-11-14)** — Az aszálymonitoring órás, hatszintű
talajnedvességéből eseményenként: nedvesedési front és sebessége, a 0–75 cm-ben
tárolt víz, zárási arány minden állomásra; a hátságon a közeli talajvízkutak
trendhez mért mozgása; előzetesen rögzített, hash-elt várakozások automatikus
kiértékeléssel (8. szakasz vége, `beszivargas.py`).

**v1.3.0 (2026-11-01)** — Öntözővíz a Dunából: egy mezőföldi szivattyútelep két
üzemmódban, 35 év napi adatán (`ontozoviz.py`, `duna.json`); új adatsor a dunaújvárosi
vízhozamról és a paksi vízhőről 1991-től, az OVF nyílt API-jából (részletek a 9. szakasz
végén). A talajvíz tízéves összevetése naponta újraszámolódik, a panel dátummal. Félórás
indítás Durable Object riasztással; a paksi blokkteljesítmény közvetítővel. Saját tárhelyes
betűtípus, szerveroldali álnevesített statisztika, CSP és HSTS, impresszum és adatkezelési
tájékoztató, valódi 404, strukturált adat mindkét adatfájllal. Kiadási jegyzet:
`RELEASE-v1.3.0.md`.

**v1.2.0** — a csapadék földi mérésre váltása, és két új keresztellenőrzés.

- **A csapadék elsődleges forrása az OMSZ (HungaroMet) földi mérőhálózata**, 269
  automata állomás, rácsos területi súlyozással. Korábban a GPM IMERG Early
  műholdas becslése adta a fő értéket. Az indok mérhető: 2026-08-17-re a műhold
  3,92 mm/nap-ot adott, a földi hálózat 1,43-at — a váltás a mérleg le nem zárt
  tagját 4186-ról 1505 m³/s-ra vitte le. A műholdas becslés keresztellenőrzésként
  megmarad, mert az eltérés maga is adat.
- **Talajvíz-panel**: 487 kút, a mai szint és a tíz évvel korábbi azonos naptári
  időszak (±15 nap) medián szintjének különbsége. Az eredmény 1,44 m medián
  süllyedés; 487 kútból 480 mélyült, 5 emelkedett. Az adat előjelét független
  forrással igazoltuk: az aszálymonitoring vízhiánya 46 párosított helyszínen
  együtt mozog a kútadattal, hatban ellentétesen.
- **Párolgás-keresztellenőrzés** az ECMWF ERA5-Land reanalízisével. Ez csak akkor
  jelenik meg numerikusan, ha mindkét becslés ugyanarra a napra vonatkozik: az
  ERA5-Land öt-hat napos késéssel érkezik, és két különböző nap összevetése a
  becslések eltérése helyett az időbeli csúszást mérné.
- **Fogalmi pontosítás.** A napi maradéktag neve *napi zárási maradék* (ΔS\*),
  megkülönböztetve a GRACE műholdas készletanomáliájától. A kettő korábban
  ugyanazt a nevet viselte, pedig az egyik a mérleg zárásának maradéka, a másik
  mért mennyiség.

**v1.1.0** — a mérleg egynapos konzisztenciája.

A mérleg korábban a mai órás vízhozamot adta össze a tegnapi csapadékkal és
párolgással. Ez formálisan lefutott, fizikailag viszont értelmetlen. A javítás után
minden tag a legutóbbi teljes napból származik; a beérkező hozamnál ez 1 337 helyett
1 034 m³/s-ot jelentett, a készletváltozásnál 1 679 helyett 1 392-t.

**v1.0.0** — első nyilvános verzió.

Öt javítás érdemel említést, mert mindegyik nagyságrendi vagy bizalmi hibát szüntetett
meg:

- **A területi átlagolás maszkra váltása.** A befoglaló téglalap 58%-ban külföldi
  területet mért; a párolgás napi értéke 2,20-ról 1,90 mm-re módosult.
- **A veszteség-összegzés javítása.** A mérleg korábban a teljes kivételt vonta le, és
  kizárólag az 50% fölött veszteséges tételeket vette figyelembe. A javított összeg
  32,8 m³/s, és minden tétel veszteséghányada beleszámít.
- **A paksi hűtővíz állapotfüggővé tétele.** A korábbi 100 m³/s a névleges üzem értéke;
  a mai, arányosított érték 226 MW mellett 13 m³/s.
- **A provenance-osztályok felülírásának megszüntetése.** A `fetch_data.py` a vízkivétel
  osztályát `helyőrző`-re írta felül, holott a `kivetel.py` már `számított`-ként adta
  át. Innen a szabály: az osztályt a forrás írja, a felület csak megjeleníti.
- **Az ötödik osztály bevezetése.** A folyók vízhozama korábban `helyszíni mérés`
  címkét kapott, holott vízállásból származik. Az új `helyszíni adatból számított`
  osztály ezt a különbséget teszi láthatóvá.

---

## Hivatkozás

> Papp L. (2026). *Water balance of the Middle Danube Basin: an open,
> provenance-labelled monitoring method.* EQUORA Institute. Zenodo.
> https://doi.org/10.5281/zenodo.21852060

Angol nyelvű kivonat: `METHODOLOGY.md`
