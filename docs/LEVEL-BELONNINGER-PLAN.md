# PLAN — Level i appen → belønning hos MASCOT ("KORTET ÅBNER RUM")

Skrevet 07-12-2026 af planlæggeren (Fable). Eksekveres af Opus. Tillæg til `docs/PLAN.md`; dens hårde rammer (§0) gælder uændret: intet live, ingen push, ingen credits, mock først, kun `#000000`/`#FFFFFF`, MASCOT uden mund, ingen egne ikon-tegninger, officielle tegninger gengives uændret.

Frederiks ordre: "find på smarte måde at implementere desto højere level i appen = belønning i tamagotchi spillet."

---

## 0. Udgangspunkt (læst 07-12)

**sa-mascot (faktisk kode, ingen commits endnu):** `src/core` (state v2, rules, actions, sim), `src/host/contract.ts` (kontrakt v1 frosset), `src/brain`, `src/render` (sprite + rig), `src/ui` (kun text/tokens/sound). `tests/`, `apps/` og `docs/KONTRAKT.md` er tomme/mangler. Det svarer til midt i F1.
- Kontrakten har allerede: `level: {index, name}`, `unlocks: Unlock[]` (`kind: sticker|backdrop|prop`, `source: level|order|drop|gift`), hændelserne `level.changed`, `unlocks.changed`, `order.paid`, `order.refunded`, `drop.upcoming`, `drop.opened`.
- Kernen har `state.unlocks: string[]` (overlever runaway) og handlingen `unlock`. BOND 1–10 giver 8 stickers (`BOND_STICKERS`).
- Tokens i mascot: `DUR 120/240/600`, `DIM .6/.35/.14`. Brug dem; appens 120/320/720 gælder ikke her.

**SA-appen (`sense-archives-app/docs/PLAN.md` §3):** fire levels, gæst er ikke et level. I VISITOR (konto) · II READER (køb for grænse A, 12 mdr.) · III KEEPER (grænse B) · IV KEY HOLDER (kun invitation, falder ikke). Level beregnes rullende 12 måneder og **kan falde**. Navnene er ikke endelige (alternativ: LISTED/ARCHIVED/VAULT/KEYHOLDER), grænserne er pladsholdere, der ikke må vises. Appens idé: "et level er en nøgle til dybere rum".

**Start-betingelse:** dette arbejde begynder først, når `docs/PLAN.md` F2 er accepteret (arkiv, kontrakt, host-demo og e2e findes). Indtil da røres ingen filer. Opus læser den aktuelle kode igen før start og retter filhenvisninger herunder, hvis noget er flyttet.

---

## 1. Idéen og valget

### 1.1 Én sætning
Appens kort åbner rum hos MASCOT: jo højere level, jo dybere inde i arkivet bor den. Ting, man har købt, bliver indlemmet i dens skuffer. Intet går den anden vej.

### 1.2 Fire kilder, fire slags samleobjekter
Hver kilde giver sin egen slags ting, så brugeren aldrig er i tvivl om, hvor noget kom fra.

| Kilde | Giver | Hvorfor |
|---|---|---|
| **PLEJE** (BOND, som i dag) | Stickers | Uændret. Godkendt balance røres ikke |
| **KORTET** (level) | Rum, segl, vægplads, adfærd | Status = sted. Spejler appens "dybere rum" |
| **STYKKER** (betalte ordrer) | Arkivplade i en skuffe | Ejerskab = et arkivnummer med dato og stempel |
| **ÅBNINGER** (til stede ved et drop) | Datostempel | Erindring, ikke præmie |

### 1.3 Valgt og fravalgt

| Idé | Dom | Begrundelse |
|---|---|---|
| Rum pr. level (gade → hvælving) | **Bygges, bærende** | Føles som arkitektur, ikke som point. Kan laves i ren linjegeometri og meander. Passer 1:1 på appens koncept |
| Arkivplader for købte stykker | **Bygges** | Samlerobjekt med nummer, dato og stempel. Kræver ingen nye tegninger |
| Kuratér væggen (flere pladser pr. level) | **Bygges** | Binder de tre kilder sammen: level giver plads, BOND og køb giver indhold |
| Level-segl på ARCHIVE LOG-kortet | **Bygges** | Billig, flot "flex". Seglet er romertal i keyline-cirkel med meander-ring |
| Oplåsningsceremoni | **Bygges** | Luksus ligger i ritualet, ikke i mængden |
| MASCOT viser dit eget åbningstidspunkt | **Bygges, lille** | Ægte data fra værten (`yourOpensAt`), ingen opfundne teasers |
| Datostempler for Åbninger | **Bygges, lille** | Ingen værdi, ingen køb krævet |
| MASCOT bærer tøj fra drops | **Udskudt (§7, kræver ja)** | Tøj på figuren er en ny tegning af maskotten. Det må kode ikke lave. Pladen i skuffen er den ærlige udgave nu |
| MASCOT-evolution/nyt udseende | **Fravalgt** | Samme grund. Figuren er hellig |
| Nyt minispil pr. level | **Valgfrit sidst (§7)** | Sjovt, men ikke det der føles luksuriøst. Ét spil ("FILE IT") er beskrevet som tilvalg |
| Hemmelige drop-teasers | **Udskudt** | Kræver indhold fra Ludvig/Yousif. Kontrakten får et tomt felt til det |
| Mere ✦ ved level-stigning | **Fravalgt** | Holder reglen "✦ opstår kun af spil" ren og testbar |
| Tilfældige "sjældne" pieces | **Fravalgt** | Ingen tilfældighed nogen steder. Alt står i en synlig tabel |

### 1.4 Luksus-regler for denne del
- Få ting, store øjeblikke. Højst én ceremoni pr. besøg; resten venter i kø.
- Alt, hvad et level giver, står åbent på skærmen THE CARD. Ingen skjulte regler, ingen overraskelsespakker.
- Ingen fremdriftsbjælke mod næste level, ingen beløb, ingen "køb"-knap, ingen "du mangler …". Låst = 1 px hvid kontur + ordet LOCKED + levelnavnet.
- Intet tages fra brugeren med fanfare. Fald og refusion sker stille.
- MASCOT beder aldrig om køb og har det aldrig dårligere af, at man ikke køber.

---

## 2. Belønningsstigen

Stigen er bundet til level-**indeks**, ikke navn. Navnet kommer altid fra værten. Navnene i tabellen er kun demo-værdier.

| Indeks (demo-navn) | Rum | Segl | Vægpladser | Adfærd / ekstra | Kræver |
|---|---|---|---|---|---|
| 0 (gæst, ingen konto) | **THE STREET** — den nuværende gadevæg med graffiti | intet | 3 | Som i dag | intet |
| 1 (VISITOR) | **FRONT DESK** — disk-linje, navneskilt, første skuffevæg (2×3) | I | 5 | Skufferne åbner: købte stykker kan indlemmes. MASCOT stempler ved indlemmelse | konto |
| 2 (READER) | **READING ROOM** — langt bord, pendel med lyskegle (45°-linjer), tomme opslagsrammer | II, meander-kvart | 8 | NIGHT LAMP: om natten sidder MASCOT i lyskeglen (pose `sit`). Tankeboble med dit eget åbningstidspunkt før en Åbning. LOG-kort i "edition"-layout med meander-kant | level |
| 3 (KEEPER) | **THE STACKS** — høje skuffereoler, stige som linjer, meander-gulv | III, meander-halv | 12 | PATROL: MASCOT går runde (pose `walk`) og trækker en skuffe ud; hvilken afgøres af datoen, ikke tilfældighed. Skuffevæg 4×6 | level |
| 4 (KEY HOLDER) | **THE VAULT** — rund dør af koncentriske cirkler og eger, én sokkel | IV, hel meander-ring | 16 | Døren drejer op ved dagens første besøg (600 ms). LOG-kort i inverteret udgave (hvidt kort, sort tekst) | kun invitation |

Købsbundne ting (uafhængigt af level, men kræver konto, altså indeks ≥ 1):

| Hændelse | Belønning | Visning |
|---|---|---|
| Betalt ordre med et stykke | **Arkivplade**: arkivnummer, navn i fed grotesk, farvevej, "ARCHIVED dd.mm.yy", stempel. Har stykket et officielt printmotiv (fx 1312, REAL RECOGNIZE REAL), vises motivet på pladen | Skuffe-ceremoni |
| Betalt STICKER-PAKKE | Pladen + mærket "PRESSED" på de stickers i albummet, som findes i pakken | Stille mærke |
| Refusion | Pladen for den ordre fjernes, medmindre en anden ordre har samme stykke | Ingen animation, ingen tekst |
| Til stede da en Åbning åbner (logget ind, appen synlig) | Datostempel "OPENING · dd.mm.yy" i fanen STAMPS | Lille stempel-lyd/-bevægelse |

Regler for stigen:
- **Rum følger højeste opnåede level** (`peakIndex`). Falder kortet ved genberegning, beholder man rummene; kun seglet på kort og LOG viser det aktuelle level. Begrundelse: at fjerne et rum ville være købspres ("køb for at beholde hvælvingen"), og det forbyder PLAN §5.4. Alternativet (rum følger aktuelt level) står i §7 som valg for Frederik og er ét flag: `ladder.roomsFollow: 'peak' | 'current'`.
- Arkivplader følger ejerskab. Refusion fjerner pladen.
- Datostempler og BOND-stickers er permanente.
- Har værten flere levels end stigen, bruger de øverste den sidste række. Har den færre, er de øverste rum blot ikke opnåelige og vises ikke i THE CARD.
- KEY HOLDER-rækken vises som "BY INVITATION", aldrig som noget, man kan købe sig til.

### 2.1 Ceremonierne
Alle kan springes over med ét tryk, afspilles højst én pr. besøg, og har en stille udgave ved `prefers-reduced-motion` (120 ms krydsfade + samme tekst). Lyd kun hvis lyd er slået til.

**KEY TURN (nyt rum):**
1. Scenen går i sort (600 ms).
2. En 1 px hvid linje tegner dørens omrids (lige linjer, 45/90°; hvælvingen: cirkel).
3. Romertallet presses ind (skala 1,04 → 1, 120 ms), levelnavnet står under i fed grotesk.
4. MASCOT kigger op (`pose_lookup`), går gennem døren (`walk`).
5. Det nye rum fremkaldes fra sort. Listen over hvad kortet åbnede, står som arkivposter (højst 4 linjer). Én knap: ENTER.
Ved flere spring på én gang (0 → 3) vises kun det højeste rum; listen samler resten.

**INDLEMMELSE (ny plade):** skuffe glider ud (lineært, 240 ms) → pladen lægges i → stempel "ARCHIVED" + dato → skuffen lukker → MASCOT `cheer`. Flere stykker i én ordre: én ceremoni, pladerne lægges i efter tur (højst 3 vist, resten "+N").

**Fald og refusion:** ingen ceremoni. Seglet skifter ved næste visning. I THE CARD står én rolig linje: "CARD: {navn} · ROOMS KEPT".

---

## 3. Datamodel og kontrakt

### 3.1 Princip: værten sender fakta, MASCOT ejer oversættelsen
Appen skal ikke kende MASCOT's belønninger. Den sender kun, hvad serveren ved: level, højeste level, indlemmede stykker, åbninger. MASCOT slår op i sine egne tabeller. Skifter navne, grænser eller antal levels i appen, ændres intet i spillet.

### 3.2 Tabeller (nye filer i `assets/rewards/`, valideres af `tools/rewards-tjek.mjs`)

`ladder.json` — stigen:
```json
{
  "v": 1,
  "roomsFollow": "peak",
  "guest": { "room": "street", "wallSlots": 3 },
  "tiers": [
    { "index": 1, "room": "front-desk",   "seal": { "numeral": "I",   "ring": 0    }, "wallSlots": 5,  "abilities": ["drawers", "stamp"] },
    { "index": 2, "room": "reading-room", "seal": { "numeral": "II",  "ring": 0.25 }, "wallSlots": 8,  "abilities": ["night-lamp", "opening-time", "log-edition"] },
    { "index": 3, "room": "stacks",       "seal": { "numeral": "III", "ring": 0.5  }, "wallSlots": 12, "abilities": ["patrol"] },
    { "index": 4, "room": "vault",        "seal": { "numeral": "IV",  "ring": 1    }, "wallSlots": 16, "abilities": ["vault-door", "log-inverted"], "invitationOnly": true }
  ]
}
```
`rooms.json` — hvert rum som data: `id`, tekstnøgle, `drawers: {cols, rows}`, `wall: [{x,y}]` (pladser), `floor: 'meander'|'line'`, og en liste af primitiver (`line`, `rect`, `circle`, `meander`, `sparkle`) i et 390×300-koordinatsystem. Rum tegnes af én generisk tegner ud fra denne fil. Ingen frihåndsstier.

`pieces.json` — stykke → plade: `{ "match": {"key": "tee-1312"} | {"category": "tee"}, "motif": "g_1312" | null, "stickers": ["flag", …] }`. Første match vinder; sidste post er `{"match": {"any": true}, "motif": null}` (ren typografisk plade). Demo-fixturen bruger navnene fra `SENSE ARCHIVES/sa-fc-svar-gh/fc-products.json`. Ingen varer, numre eller motiv-koblinger opfindes: en kobling uden bekræftet officiel fil er `null`.

`assets/unlocks.json` (fra PLAN §5.2) bevares for gaver/enkeltstående `Unlock`.

### 3.3 Kontrakt 1.1 (kun tilføjelser; `v: 1` på tråden bevares)
Skrives i `docs/KONTRAKT.md` + `src/host/contract.ts`, med en linje i `docs/BESLUTNINGER.md`. `CONTRACT_MINOR = 1` tilføjes og sendes i `mascot:ready`. En vært, der kun kan v1.0, virker uændret (alle nye felter er valgfri).

```ts
interface LevelInfo { index: number; name: string; invitationOnly?: boolean }

interface PieceRef {
  key: string;            // stabil nøgle for stykket (sku-rod), aldrig kundedata
  orderRef: string;       // uigennemsigtig reference
  at: string;             // ISO-dato for indlemmelse
  number?: string;        // arkivnummer
  title?: string;         // som i shoppen, versaler
  colorway?: string;
  category?: string;
  image?: string;         // valgfri URL til produktfoto (bruges ikke i v1, se §7)
}

interface Entitlements {
  v: 1;
  issuedAt: string;                       // serverens ur
  level: { index: number; name: string; peakIndex: number };
  pieces: PieceRef[];                     // hele listen, ikke en ændring
  openings: { id: string; at: string }[];
  yourOpensAt?: string | null;            // næste Åbning for dette kort
  teaser?: null;                          // reserveret, bruges ikke i v1
  sig?: string;                           // se 3.5
}

// HostConfig får:
//   level.peakIndex?: number
//   levels?: LevelInfo[]          // hele listen fra appens /config, til THE CARD
//   entitlements?: Entitlements
// HostEvent får:
//   { type: 'entitlements.changed'; payload: { entitlements: Entitlements } }
```
- `entitlements` er sandheden, når den findes. `level.changed` og `order.paid` bruges til det øjeblikkelige (jubel, ceremoni i kø) og afstemmes mod næste `entitlements`.
- Uden `entitlements` (v1.0-vært) virker kun level-delen: `peakIndex` = højeste indeks, MASCOT selv har set; `order.paid` giver plader lokalt.
- **Ingen nye MASCOT → vært-hændelser.** Intet i belønningerne kan melde noget tilbage, som værten kunne give værdi for.

### 3.4 Tilstand (`src/core/state.ts`, stadig `v: 2`; `migrate` udfylder standard)
```ts
card: {
  account: string | null;      // hash af konto-id, kun til at opdage kontoskift
  levelIndex: number; levelName: string; peakIndex: number;
  pieces: PieceRef[]; openings: { id: string; at: string }[];
  issuedAt: string | null;
  room: string;                // valgt rum
  wall: (string | null)[];     // kurateret væg: sticker-/plade-id pr. plads
  seen: string[];              // ceremonier der er vist ("room:stacks", "piece:<orderRef>:<key>")
  pending: string[];           // ceremonier i kø
}
```
Nye kerne-handlinger: `card.sync {entitlements}`, `card.level {index,name}`, `card.piece.add/remove`, `card.room.select`, `card.wall.set`, `card.reveal.done`. Ren funktion `resolveRewards(card, ladder) → { rooms, seal, wallSlots, abilities, lockedRooms }` i ny mappe `src/rewards/`.

Regler:
- `card` ændres **kun** af værtshandlinger og af brugerens egne valg (rum, væg). Ingen plejehandling, ✦ eller BOND kan røre `levelIndex`, `peakIndex`, `pieces`, `openings`.
- Værtshandlinger ændrer aldrig `coins`, `xp`, `bond` eller stats.
- `card` overlever `runaway` og `reset`-som-nyt-æg på linje med `unlocks`.
- Falder `wallSlots` (kun ved `roomsFollow: 'current'`), skjules de overskydende pladser; indholdet gemmes og kommer tilbage.

### 3.5 Tillid og signatur
- **Indlejret (standard):** værten er appen selv og er betroet. Broen (`src/host/bridge.ts`) får en hvidliste over oprindelser; beskeder fra andre kasseres stille.
- **Signeret (til WebView og standalone-import):** `sig` er en løsrevet ES256-signatur over kanonisk JSON af `Entitlements` uden `sig`. Verificeres med WebCrypto mod en offentlig nøgle i `assets/rewards/pubkey.json`. Ugyldig signatur → pakken kasseres, seneste gyldige tilstand beholdes, `mascot:error {code:'entitlements_sig'}`.
- **Mock:** `tools/sign-entitlements.mjs` laver et testnøglepar (privat nøgle kun i `tests/fixtures/`, mærket TEST). Den rigtige private nøgle skal bo i `sa-core` og er appens opgave (§7).
- Ærligt mål: belønningerne har ingen værdi, så signaturen beskytter oplevelsen, ikke penge. Derfor er den sidste fase og blokerer intet.

### 3.6 Offline, kontoskift, standalone
- **Offline:** seneste `card` ligger i gemt tilstand og bruges fuldt ud. Intet udløber offline, og intet nyt opstår. Ceremonier i kø overlever genstart.
- **Ny konto / kontoskift:** tilstand gemmes pr. konto (lager-adapteren). Skifter `account`-hash, nulstilles `card` til den nye kontos `entitlements`; MASCOT's pleje-tilstand følger PLAN §5.2 (gæst flettes ind én gang ved første login, plader og rum flettes aldrig).
- **Log ud:** tilbage til gæst = THE STREET. Kontoens ting vises igen ved login.
- **Standalone:** ingen konto → gæst. Gem-koden indeholder `card`, men ved import i et produktionsbyg nulstilles `card`, medmindre der medfølger en gyldigt signeret pakke. Dermed kan en gem-kode ikke bruges til at dele rum.
- **Demo med level-vælger** (`apps/host-demo`, og `?card=demo` i standalone-udviklingsbyg, findes ikke i produktionsbyg): vælg gæst/I/II/III/IV, sæt `peakIndex` særskilt, skift levelnavne-sæt (begge navnesæt fra app-planen), tilføj/refundér stykker fra fixturen, udløs Åbning, skift mellem konto A og B, slå net fra, send pakke med ødelagt signatur, afspil hver ceremoni igen.

---

## 4. Skærme og bevægelse

Alt i `<sa-mascot mode="full">`. Tekster i `src/ui/text.ts` på engelsk (versaler) og dansk. Levelnavne i fed grotesk, aldrig blackletter.

| Skærm | 390 px | Desktop (≥ 1024) |
|---|---|---|
| **Rummet** | Scenen øverst som i dag, nu tegnet fra `rooms.json`. Navneskilt øverst til venstre: "READING ROOM · II". Tryk på skiltet åbner ROOMS | Scenen i 16:10 til venstre, fast sidepanel til højre med ROOMS / THE CARD / DRAWERS som faner i stedet for ark |
| **ROOMS** | Ark nedefra. Nummereret liste som appens indeks: THE STREET, I FRONT DESK, II READING ROOM … Låste: kontur + "LOCKED · {levelnavn}". Ingen knap på låste rækker | Fane i sidepanelet |
| **THE CARD** | Seglet stort, levelnavn, derunder hele stigen som tabel: hvad hvert level åbner hos MASCOT. Nederst én linje: "CARE NEVER CHANGES YOUR CARD." Valgfri neutral henvisning "SEE CARD" → `mascot:request-navigate {to:'account'}` | Fane |
| **ARCHIVE** (udvider arkivet fra F2-B) | Tre faner: STICKERS · PIECES · STAMPS. PIECES er skuffevæggen; tryk på skuffe → pladen i fuld bredde | Samme, gitter med flere kolonner |
| **CURATE** | Langt tryk på væggen: pladserne vises som 1 px rammer, stickers og plader vælges fra en række forneden og sættes med tryk (ikke træk — sikrere på telefon). Tastatur: piletaster + Enter | Samme |
| **Ceremoni** | Fuld skærm over rummet | Centreret i scenen, sidepanelet dæmpes (`DIM.faint`) |
| **ARCHIVE LOG-kort** | Segl nederst til højre; layout efter level (standard / edition / inverteret). Ingen medlemsnummer, intet ordreindhold, ingen konto-id på kortet | Samme |

`mode="mini"`: seglets romertal vises ved siden af humøret. `mode="peek"`: uændret (ingen rum, intet segl).

Bevægelse: kun `DUR.fast/base/slow` og de to kurver fra `tokens.ts`. Lige linjer, 45/90°, ingen fjeder. Rum fremkaldes fra sort, aldrig grå skeletter. Dæmpning kun via `DIM`. 320 px må ikke knække. Fokus fanges i ark og ceremoni; `aria-live` annoncerer "NEW ROOM: …".

Rummenes tegneregler (håndhæves af test, se §5): kun primitiverne fra 3.2, streg 1 px hvid, fyld kun `#000`/`#FFF`, alle linjer i multipla af 45°, cirkler kun i `vault`. Ingen genstande tegnet som figurer eller ikoner. Graffiti og stickers på væggen er de officielle filer, uændrede.

Hjernen: nye situationer i replikbanken (`room_new`, `piece_new`, `opening_stamp`, `opening_time`, `card_lower`), mindst 12 linjer pr. situation pr. sprog, valideret af `tools/bank-tjek`. `card_lower` må aldrig nævne køb eller tab. Til proxyen sendes fortsat kun levelnavn og grov kategori.

---

## 5. Faser for Opus

Fælles accept i hver fase (som PLAN §7): `pnpm typecheck`, `pnpm test`, `pnpm e2e` grønne; brand-værnet grønt; playwriter i Frederiks egen Chrome (egen fane) i 390×844, 320×640 og 1280×800 med 0 konsolfejl og 0 fejlede netværkskald; agenten ser selv alle skærmbilleder igennem. Kører Frederik noget tungt: headless først, playwriter bagefter. Lokale commits med eksplicitte stier. Ingen push. Maks 3 agenter, hver i eget worktree; ejerskab skrives i `docs/KOORDINERING.md`.

### L0 — Data, kontrakt, kerne (1 agent, før resten)
1. Linje i `docs/BESLUTNINGER.md`; kontrakt 1.1 i `docs/KONTRAKT.md` + `contract.ts` (§3.3).
2. `assets/rewards/ladder.json`, `rooms.json` (kun skeletter med mål), `pieces.json`; `tools/rewards-tjek.mjs` (skema, unikke id'er, alle rum i stigen findes, alle motiver findes som fil).
3. `src/rewards/resolve.ts` + `state.card` + handlinger (§3.4) + migrering.
4. Fixtures `tests/fixtures/reward-vectors.json` (level, peak, stykker → forventet resultat).

Accept-tests (unit):
- Hver række i `reward-vectors.json` giver forventet rum, segl, vægpladser og adfærd.
- Level 3 → 1 med `roomsFollow: 'peak'`: rum uændret, segl = I. Med `'current'`: rum følger, væggens indhold bevaret.
- Vært med 6 levels og vært med 2 levels giver gyldigt resultat uden fejl.
- **Envejsventil 1:** 10.000 frø-styrede tilfældige plejehandlinger ændrer ikke ét felt i `card` ud over `room`/`wall`.
- **Envejsventil 2:** enhver værtshandling efterlader `coins`, `xp`, `bond` og stats uændrede.
- **Envejsventil 3:** `MASCOT_EVENTS` er uændret i forhold til v1.0 (snapshot-test).
- En gammel v2-gemmekode uden `card` indlæses og får standard-`card`.
- `order.refunded` fjerner pladen; to ordrer med samme stykke → pladen bliver efter én refusion.
- Ingen kald til `rng` i `src/rewards/` (statisk test).

### L1–L3 — parallelt (3 agenter)

**L1 · Rum.** Generisk rumtegner fra `rooms.json`; de fem rum færdige; navneskilt, ROOMS, THE CARD; desktop-sidepanel; adfærd NIGHT LAMP, PATROL, VAULT DOOR.
- Geometri-test: hver primitiv i `rooms.json` er på hvidlisten; hver linjes vinkel er et multiplum af 45°; cirkler kun i `vault`.
- Pixeltest pr. rum i 390 og 1280: kun to farveværdier uden for officielle billedfiler (kantudjævning tolereres).
- e2e: gæst ser 1 åbent rum og ingen låste rækker med knap; level 2 ser 3 åbne og resten LOCKED; rumvalg huskes efter genindlæsning.
- THE CARD viser værtens navne (testes med begge navnesæt) og aldrig et tal fra appens grænser.
- PATROL vælger samme skuffe for samme dato (stillet ur).

**L2 · Stykker, stempler, væg.** ARCHIVE-faner, skuffevæg, plade, PRESSED-mærke, STAMPS, CURATE.
- e2e: `order.paid` med stykke fra fixturen → plade med rigtigt navn og dato; ukendt stykke → typografisk plade uden motiv og uden fejl.
- Gæst kan ikke få plader (skufferne findes ikke i THE STREET).
- CURATE virker med tryk og med tastatur; antal pladser = stigens `wallSlots`.
- Åbning mens appen er skjult (`app.visibility false`) giver intet stempel.
- Ingen tekst i pladen kommer andre steder fra end `PieceRef` og teksttabellen (ingen opfundne materialer/tal).

**L3 · Ceremonier, segl, hjerne.** KEY TURN, INDLEMMELSE, kø, segl i kode (romertal + meander-ring), LOG-layouts, `mini`-segl, replikbank.
- e2e med stillet ur: 0 → 2 viser én KEY TURN (READING ROOM), listen nævner begge rum; genindlæsning midt i ceremonien → den vises igen; efter ENTER vises den aldrig igen.
- To ventende ceremonier → kun én pr. besøg.
- Level-fald og refusion: ingen ceremoni, ingen boble med ordene buy/lost/expired (ordliste-test på begge sprog).
- `prefers-reduced-motion`: ingen transform-animationer under ceremoni (måles på computed style), tekst og knap identiske.
- LOG-PNG indeholder segl; indeholder ikke konto-id, `orderRef` eller arkivnummer (testen læser tegnekaldene).

### L4 — Samling: demo, signatur, offline, QC (1–2 agenter)
1. `host-demo`: level-vælger og alle knapper fra §3.6; samme i iframe-broen.
2. Signatur (§3.5) + oprindelses-hvidliste i broen.
3. Kontrakt-testpakken udvides og køres mod direkte element og iframe.
4. Brand-værnet udvides: ordliste for nye tekster (`discount`, `rabat`, `points`, `point`, `win`, `vind`, `prize`, `præmie`, `free`, `gratis`, `lucky`, `buy`, `køb`, `%`); levelnavne aldrig i `.brandline`; ingen grænsetal i UI.
5. Ydelse: `rewards`-koden højst +15 KB gzip; rum uden billedfiler ud over de officielle; 60 billeder/s under ceremoni på demo-siden.
6. QC-runde: 3 Opus-dommere (luft og linjer / tekst og konsekvens / tilstande og fejlveje) på segment-skærmbilleder af alle rum × 3 bredder, alle ark, begge ceremonier. Fund rettes eller begrundes.

Accept-tests:
- Hel rejse i e2e: gæst → login I → køb → II → Åbning → III → refusion → fald til I → log ud → konto B. Efter hvert trin stemmer rum, segl, plader og stempler med fixturen.
- Net slået fra midt i rejsen: alt allerede opnået vises; intet nyt; ingen konsolfejl.
- Ødelagt signatur: pakken kasseres, tilstand uændret, én `mascot:error`.
- Besked fra fremmed oprindelse over broen ændrer intet.
- v1.0-vært (uden nye felter) kører hele den gamle kontraktpakke grønt.
- Gem-kode med `card` importeret i produktionsbyg af standalone → gæst.

### GATE C — Frederik (arbejdet venter ikke)
Ét privat review-artifact efter QC: de fem rum i 390 og 1280, begge ceremonier som korte loops, THE CARD, skuffevæg med plader, CURATE, LOG-kort i tre layouts, og en spilbar demo med level-vælger hvis bygget kan ligge i artifactet (ellers `http://localhost:5181`). Ja/Måske/Nej + note pr. punkt + "Skriv til Claude". Spørgsmålene er listen i §7. Intet kaldes godkendt før hans svar.

### L5 — Overdragelse
- Er `sense-archives-app/docs/MASCOT-INTEGRATION.md` endnu ikke skrevet (PLAN F5), tages dette med dér: `Entitlements`-formatet, hvilke felter `sa-core`/mock-serveren skal levere (`peakIndex`, `pieces` fra `sa_archive_entries`, `openings`, `yourOpensAt`), signaturnøglen, og kravet om at spil-belønninger omtales i appens vilkår som værdiløs kosmetik.
- Findes filen allerede: rør den ikke. Skriv tillægget som `sa-mascot/docs/MASCOT-INTEGRATION-TILLAEG-BELONNINGER.md` og nævn det i slutrapporten.
- Opdatér `docs/JURA.md` (tjekliste nedenfor), `docs/TODO-FREDERIK.md` og memory.

**Jura-tjekliste (designregler, ikke rådgivning; jurist før lancering):**
- Retningen er kun app → spil. Tre envejsventil-tests står vagt.
- Ingen tilfældighed i tildeling. Alt står i THE CARD før man opnår det.
- Ingen værdi: intet kan udbetales, overføres, handles eller bruges i shoppen.
- Intet købspres: ingen bjælke, intet beløb, ingen købsknap, intet tab med fanfare, MASCOT's trivsel er uafhængig af køb.
- Ingen sundheds- eller rus-udsagn i nye tekster (eksisterende ordliste i `bank-tjek` gælder også her).
- Persondata: `PieceRef` indeholder ingen kundedata; intet af det sendes til proxyen; delekortet viser kun segl, dato, BOND og én linje.

---

## 6. Hvad der bevidst ikke bygges nu
Tøj på MASCOT, nye poser eller udseender, produktfotos i plader, hemmelige teasers, ekstra ✦ fra level, nye MASCOT → vært-hændelser, push, noget som helst i `sense-archives-app` ud over den ene integrationsfil.

---

## 7. Kræver Frederiks ja (samles i TODO-FREDERIK og Gate C)

| # | Spørgsmål | Standard der bygges |
|---|---|---|
| 1 | Rummenes udseende som ren linjegeometri — er det i orden under reglen "ingen egne ikon-tegninger"? | Ja, med hvidliste af primitiver. Reserve: rum kun af meander, keylines og typografi |
| 2 | Level-fald: beholder man rummene? | Ja (`peak`). Ét flag skifter det |
| 3 | Rumnavne (FRONT DESK / READING ROOM / THE STACKS / THE VAULT) | Som skrevet; ligger i teksttabellen |
| 4 | Endelige levelnavne og antal | Kommer fra værten; demo viser begge navnesæt |
| 5 | Kobling stykke → officielt motiv (hvilken printfil hører til hvilken vare) | Kun 1312 og REAL RECOGNIZE REAL koblet i demo; resten typografisk plade. Endelige SKU'er: Ludvig/Yousif |
| 6 | Produktfotos på pladerne (mange nuværende billeder er udkast/AI-mockups) | Nej, kun typografi + motiv |
| 7 | Datostempler for Åbninger — skal de med? | Ja |
| 8 | LOG-kort med segl må deles ud af appen | Ja, uden persondata |
| 9 | **MASCOT bærer tøj fra drops.** Kræver nye tegninger af figuren: enten Frederiks egne dele til riggen eller AI (NB Pro på Unlimited, 0 credits, men AI-billede af maskotten) | Bygges ikke |
| 10 | Minispillet "FILE IT" (sortér plader i skuffer efter arkivnummer; låses op i THE STACKS; giver ✦ som de andre spil). 0 kr., ca. én agent-dag | Bygges ikke |
| 11 | Drop-teasers som MASCOT afslører for højere levels (kræver indhold fra Ludvig/Yousif; feltet `teaser` er reserveret) | Bygges ikke |
| 12 | Animerede ceremonier som video (Seedance/Wan, credits) | Nej — han har sagt nej til credits på animationer |
| 13 | Rigtig signaturnøgle i `sa-core` og omtale i appens vilkår | Appens session; kun beskrevet i integrationsnoten |
| 14 | SA-sticker 2–4 er ikke dybsort i kildefilen; må de bruges som de er på skærm? | Bruges uændret (skærm er `#000` bag) |

## 8. Risici
- **Rum kan ligne "selvtegnet".** Derfor data-drevne primitiver, geometri-test og reserve-udgaven i punkt 1.
- **Appens levels ændres.** Stigen er indeksbaseret, navne kommer udefra, og for mange/få levels er testet.
- **To byggere i samme repo.** Arbejdet starter efter F2 og holder sig til `src/rewards/`, `assets/rewards/` og de navngivne berøringspunkter i `core`, `host` og `ui`.
- **Købspres ad bagvejen.** Ordliste-test, ingen bjælker, `peak`-reglen og stille fald.
- **Kontrakten er frosset.** Kun valgfri tilføjelser; v1.0-pakken skal stadig være grøn.
