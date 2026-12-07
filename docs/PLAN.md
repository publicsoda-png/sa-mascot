# PLAN — MASCOT (SENSE ARCHIVES tamagotchi, 2. generation)

Skrevet 07-12-2026 af planlæggeren (Fable). Eksekveres af Opus-agenter. Planen er lavet, så en agent kan køre den til ende uden at spørge. Åbne valg har en sikker standard og skrives i `docs/TODO-FREDERIK.md`.

Frederiks ordre: "patch den med det nyeste ai teknologi … enten lav den fra bunden eller bare tilføj og polish en masse … vi skal inkorporere den tamagotchi app ind i sense archives appen."

---

## 0. Hårde rammer (gælder alle faser)

1. **Intet live.** Ingen `git push`, ingen GitHub Pages, ingen deploy, ingen domæner. `sa-mascot` får et lokalt git-repo uden remote. Push og deploy sker kun på Frederiks direkte ord i vinduet.
2. **Rør ikke:**
   - `~/Documents/SENSE ARCHIVES/mummy-tamagotchi/` (den gamle app og dens repo `publicsoda-png/sa-mummy` bliver liggende urørt og live). Der må kun læses og kopieres fra den.
   - `~/Documents/sense-archives-app/` — med én undtagelse: i fase F5 oprettes den nye fil `docs/MASCOT-INTEGRATION.md`. Intet andet oprettes, ændres eller slettes der.
   - `~/Documents/sense-app/` (kun læsning), senseshop.dk, CBDanmark.eu.
3. **Ingen credits og ingen betalte API-kald uden Frederiks ja.** Higgsfield kun via webappen med Unlimited slået til (Nano Banana Pro, 0 credits, skill `higgsfield-generate` + memory `higgsfield-unlimited-web`). Video (Seedance/Wan), lyd-generering og CLI koster credits og ligger i den valgfrie fase F4. Live Claude-kald ligger også i F4.
4. **Mock først.** Klienten indeholder aldrig en API-nøgle. Alle AI-kald går til en mock-proxy og har en lokal reserve, så alt virker uden net.
5. **Brand (BRAND-LOCK §3, REGELKARTOTEK §3):**
   - To værdier på skærmen: `#000000` og `#FFFFFF`. Aldrig `#1A1919`/`#231F20` eller grå tokens. Afdæmpede tilstande laves med opacitet på hvid eller 1 px hvid keyline.
   - Figuren hedder "MASCOT" i al brugervendt tekst. Ordene mummy/mumie må ikke forekomme i synlig tekst.
   - Aldrig mund, næse eller tænder. Altid hvid sticker-kontur. Aldrig farve.
   - Blackletter (Cloister Black) kun til brandlinjen "SENSE ARCHIVES" og SA-monogram. "SENSE ARCHIVES" altid i versaler.
   - Meander, ikke zigzag. Ingen emoji i UI'et (den gamle app bruger 🍪 og 🧹; de skal væk).
   - Officielle tegninger gengives; de gentegnes og omfarves ikke.
   - Ikoner tegnes ikke som egne SVG'er (fast regel 03-11). De genereres i Higgsfield på Unlimited og skæres til alfa-masker (samme metode som skill `sense-app-grafik`). Firtakket sparkle og meander er brandmotiver og må laves i kode.
6. **Maks 3 Opus-agenter ad gangen**, hver i sit eget git-worktree under `~/Documents/sa-mascot/.worktrees/`. Illustrator og Photoshop røres ikke.
7. **Godkendelse:** ordet "godkendt" bruges kun om noget, Frederik har set og sagt ja til i et review-artifact (Ja/Måske/Nej + note pr. punkt + feltet "Skriv til Claude", jf. memory `billedreview-artifact-regel` og `artifact-ui-skriv-til-claude`). Der er kun to gates (A og B), og ingen af dem stopper arbejdet: agenterne fortsætter på standardvalget, mens de venter.
8. Svar og dokumenter på dansk. Brugervendt tekst i appen er engelsk i versaler som i den gamle app, med dansk som andet sprog via en teksttabel.

---

## 1. Vurdering af det gamle (ærligt)

### Kode (`game.js`, 37 KB, ét globalt script)
Godt og værd at bevare som regler:
- Stat-modellen (hunger/energy/mood/hygiene/health), søvnsessioner (nat 22–08 = 9 t, lur = 5 t, nægter at sove når den er sulten/beskidt/ked), offline-simulering i 5-minutters skridt, sygdom, scraps, død, XP/stickers, tre minispil, gem-kode.
- Balancen er afprøvet af Frederik og godkendt 08-08.

Dårligt og grunden til ikke at bygge videre på filen:
- Alt er bundet til globale variabler, DOM-id'er og `setInterval`. Det kan ikke lægges ind i en React-, Next.js- eller React Native-app uden at blive skrevet om.
- Ingen tests. `Math.random()` bruges inde i simuleringen, så den kan ikke efterprøves. Memory-noten beskriver selv, hvor besværlig den er at teste (state overskrives ved `pagehide`, uret kan ikke stilles).
- Kun `localStorage`, ingen konto, intet event-API.
- Brandfejl efter de nye regler: `#1A1919` (style.css, manifest, theme-color), emoji-ikoner, zigzag er rettet, men "MUMMY" lever videre i gemmenøglen `sa_mummy_v1` (det er ikke synligt og er i orden).
- RE-UP-questen (The Plug, POLICE, røg, CBDanmark) kan ikke sidde i en webshop, se afsnit 6.

### Assets
- 24 stills (1024 px) og 13 sprite-ark (384 px høje, op til 14.976 px brede, 0,9–2,7 MB pr. ark, 22 MB i alt). Hungry/angry/sad mangler som loops.
- Arkene er PNG i én lang række. Det er tungt på mobilnet og tæt på grænsen for billedbredde på ældre telefoner.
- **Figuren afviger fra Frederiks tegneregler fra 30-10** (set på kontaktarket 07-12): stribet krop i mange ringe i stedet for 3 puder, hænder med tommel på flere poser, øjne der ikke fylder masken, vredes-mærker og dråber som ekstra tegn. De er AI-genererede (august), og Frederik har siden afvist AI-billeder af maskotten i andre projekter (30-10 og 01-12). De er dog godkendt til netop denne app 08-08 og er live.
- Stregen er sort på hvidt fyld. De officielle figurer er hvid streg på sort.

### Valg: **fra bunden — med de gamle regler og assets som arv**
- Ny motor i TypeScript, opdelt så den kan indlejres overalt (afsnit 3).
- Spillereglerne porteres tal for tal fra `game.js`, og en test sammenligner ny og gammel simulering på de samme forløb.
- De gamle sprites følger med som skin "LEGACY", så intet går tabt, og gamle gemmekoder kan indlæses.
- Figurens udseende afgøres af Frederik i Gate A (afsnit 5.2), fordi det er et stilvalg, kun han kan træffe.

---

## 2. "Nyeste AI" — hvad der bygges, og hvad der fravælges

Rangeret efter virkning pr. indsats. Nr. 1–5 bygges.

| # | Feature | Hvad brugeren oplever | Pris i drift | Fase |
|---|---|---|---|---|
| 1 | **MASCOT-hjerne** (Claude + hukommelse) | MASCOT husker, hvad der er sket ("3 DAYS. NO FOOD."), reagerer på tidspunkt, vaner og hvad der sker i shoppen. Den taler aldrig: tankebobler med ikoner og højst 40 tegn, emotes over hovedet, gestus. | 0 kr. i mock og offline. Live: ca. 0,1 øre pr. kald med Haiku 5.5 (se 4.4) | F2 |
| 2 | **Levende rig** (Live2D-agtig, uden gentegning) | Pupiller følger fingeren, blink, øjenlåg, hovedhældning, åndedræt, arme der løfter sig. Uendeligt mange udtryk i stedet for 12 faste. Skarp i alle størrelser. | 0 kr. Få KB i stedet for 22 MB | F1 (prototype), F2 |
| 3 | **Manglende og bedre animationer** | Hungry, angry og sad findes endelig. Standard: lavet i rig/kode. Valgfrit: Seedance 2.5-loops. | 0 kr. som standard. Seedance koster credits | F2, F4 |
| 4 | **Shop-bevidste reaktioner** | MASCOT jubler når en ordre er betalt, kigger på nedtællingen før et drop, falder i søvn når appen er stille. Køb låser officielle stickers op i dens arkiv. | 0 kr. (events fra værten) | F2–F3 |
| 5 | **ARCHIVE LOG + adaptiv lyd** | Dagens dagbogskort (kort tekst + MASCOT-tilstand) der kan gemmes som billede og deles. Lyd der følger humøret, bygget i WebAudio. Lyd er slået fra som standard. | 0 kr. i mock. Live: ét Claude-kald pr. dag | F3 |

Fravalgt nu, med begrundelse:
- **3D/GLB:** figuren er ifølge Frederiks egne målinger et fladt 2D-klistermærke, og 3D-ellipsoide-forsøgene blev afvist 30-10. Det giver dårlig stil for mange penge.
- **Fri tekst eller tale til MASCOT:** kræver moderation, persondata-håndtering og en mund-løs figur, der "svarer". Brugeren trykker kun på knapper, og derfor findes der ingen prompt-injektion og ingen persondata i AI-kaldene.
- **Kamera ("vis MASCOT dit outfit"):** persondata og billeder af mennesker. Noteres som senere idé.
- **AI-genererede nye stills af figuren som standard:** strider mod de seneste afgørelser. Kun som valgfrit trin i F4, hvis Frederik vælger LEGACY i Gate A.

---

## 3. Arkitektur

### 3.1 Mappe og stak
`~/Documents/sa-mascot/` — eget git-repo (lokalt). Node 24, pnpm, Vite, TypeScript (strict), Vitest, Playwright med system-Chrome. Ingen UI-ramme i kernen.

```
sa-mascot/
  docs/            PLAN.md · KONTRAKT.md · JURA.md · REGLER-PORT.md · BESLUTNINGER.md · TODO-FREDERIK.md · KOORDINERING.md
  src/
    core/          ren simulering: state, step(), handlinger, migrering, frø-styret tilfældighed. Ingen DOM.
    brain/         intent-skema, lokal hjerne (regler + replikbank), hukommelse, klient til proxy
    render/        Renderer-interface · SpriteRenderer (LEGACY) · RigRenderer (officielle dele)
    ui/            <sa-mascot> custom element (shadow DOM), HUD, bobler, minispil, quest, sticker-arkiv, lyd
    host/          værtskontrakt: typer, events, postMessage-bro, lager-adaptere
    react/         tynd React-indpakning (virker i Next.js og Expo web)
  proxy/           Node-tjeneste: mock (standard) og live (kun F4). Deployes ikke.
  apps/
    standalone/    PWA: efterfølgeren til den gamle side (deployes ikke)
    host-demo/     falsk SA-shop til at teste kontrakten: (1) element direkte, (2) i iframe via postMessage = WebView-simulering
  assets/
    legacy/        kopi af gamle poses/expressions/sheets, konverteret til WebP-atlas
    rig/           dele udtrukket af officielle figurer (genereres af tools/)
    graffiti/ icons/ fonts/
  tools/           asset-pipeline (atlas, rig-udtræk, måling 340/384), bank-validering
  tests/           unit (vitest) · e2e (playwright) · brand-værn
  review/          byggescripts til review-artifacts
```

Porte: mock-proxy 4020, standalone 5180, host-demo 5181 (4010/8081/8082 bruges af Sense-appen; tjek med `lsof` først).

### 3.2 Kerne (`src/core`)
- `step(state, dtMs, nowMs, rng) → state` og `apply(state, action, nowMs, rng) → {state, events[]}` er rene funktioner. Uret og tilfældigheden gives udefra, så tests kan stille tiden og gentage forløb.
- Alle konstanter fra `game.js` samles i `core/rules.ts` og dokumenteres i `docs/REGLER-PORT.md` med linjehenvisning til den gamle fil (decay 9/5/3/5 pr. time, søvn 2,5/1/1/+16, chill 12/2, sygdomschance, health −12/+4, scraps hver 4. vågne time, XP-behov `level*40`, mad-tabellen, søvnkrav 45/35/35, nat 22–08).
- State-version 2 med migrering fra `sa_mummy_v1` (inkl. gammel gem-kode i base64).
- Kernen udsender hændelser (`fed`, `slept`, `woke`, `sick`, `cured`, `leveled`, `sticker_unlocked`, `died`, `neglected_hours`…), som hjernen og værten lytter på.
- Testkrog i udviklingsbyg: `?mascot_now=<ISO>` og `el.debug.advance(ms)`. Krogen findes ikke i produktionsbyg.

### 3.3 Renderer
Ét interface, to implementeringer, så udseendet kan skiftes uden at røre resten:

```
Renderer.setPose(pose)            // idle, walk, sit, sleep, eat, wash, wave, cheer, dance, sick, hatch …
Renderer.setExpression(params)    // { gazeX, gazeY, lid, tilt, arousal, valence }  (-1…1)
Renderer.playGesture(id)          // nod, shake, jump, shrug, point, hide …
Renderer.setScale / mount / destroy
```

- **SpriteRenderer (LEGACY):** de gamle ark, konverteret til WebP-atlas i gitter (højst 4096 px pr. side, 384 px celler, indhold 340 px, justeret mod bund som i dag). Hungry/angry/sad laves af de eksisterende stills med kode-bevægelse (synke sammen, ryste, stampe). `setExpression` kan kun vælge nærmeste still.
- **RigRenderer:** SVG-dukke bygget af Frederiks egne vektordele. Kilde: `~/Documents/SENSE ARCHIVES/punk-redesign-2026-10-30/maskot-kit/kit/tapet_F*.json` og `stil/dele.json`, hvor hver sti allerede er navngivet (hoved, maske, oeje, pupil, haette, ring, armled, luffe, fod, soem). Reglerne:
  - Dele må kun flyttes, drejes, skaleres og maskes. Ingen sti redigeres, og ingen ny form tegnes. `tools/rig-udtraek` kopierer stierne uændret og skriver SHA-256 pr. del, og en test fejler, hvis en sti er ændret.
  - Udtryk = pupilposition og -vinkel + hovedhældning (Frederiks egen regel: "al mimik via pupiller + hovedhældning"). Halvlukkede øjne laves med en maske over øjet, så kun de nederste hvide skiver ses.
  - Hoved, maske og øjne vises altid forfra. Lemmer må aldrig gå hen over ansigtet. Malerrækkefølge: hætte → bagerste arm → puder → forreste arm → ansigt (skill `sa-maskot-tegner`).
  - Hvid streg på sort plus hvid sticker-kontur (kontur laves som udvidet silhuet bag figuren).
  - Brug kun de 7 unikke forside-figurer (F0, 1, 2, 6, 7, 12, 13) som grundstillinger. `mascot2.py` (v7, ikke dømt endnu) bruges ikke som kilde.
- Standard indtil Gate A er afgjort: LEGACY (det er den, der er godkendt).

### 3.4 Lagring
`StorageAdapter { load(), save(state), subscribe? }`. Standard: lokal (IndexedDB med `localStorage` som reserve). Værten kan give sin egen adapter, der gemmer pr. konto på serveren. Konflikt løses med "nyeste `lastSeen` vinder", og simuleringen indhenter tiden. Gem-koden bevares i standalone.

---

## 4. AI-delen i detaljer

### 4.1 Intent-skema (det eneste, hjernen må sende til UI'et)
```
MascotIntent {
  pose?: PoseId                 // fra fast liste
  expression?: { gazeX, gazeY, lid, tilt, arousal, valence }
  gesture?: GestureId           // fra fast liste
  emote?: EmoteId               // spørgsmålstegn, udråbstegn, hjerte, zzz, sparkle, sky, sveddråbe …
  bubble?: { icons: IconId[] (højst 3), text?: string (højst 40 tegn, versaler) }
  memory?: { key: string, value: string (højst 80 tegn) }   // hvad MASCOT vil huske
  ttlMs: number
}
```
UI'et validerer hvert felt mod hvidlister. Alt ukendt kasseres. Boblen er en tankeboble (små cirkler op til en sky), aldrig en taleboble med spids mod en mund.

### 4.2 Tre lag, i denne rækkefølge
1. **Reflekser (altid lokalt):** øjeblikkelige reaktioner på tryk og stat-grænser. Det er den gamle `hintLoop`/`say`, udtrykt som intents.
2. **Lokal hjerne:** regler + replikbank (`src/brain/bank.*.json`, mindst 400 linjer pr. sprog, mærket med situation, humør, tidspunkt og "bond"-niveau). Banken skrives af Opus-agenten selv i F2 som almindelig tekstforfatning, altså uden API-kald. Udvælgelsen er frø-styret og undgår gentagelser (husker de seneste 30).
3. **Fjern hjerne (Claude via proxy):** bruges kun til "hukommelsesøjeblikke": første åbning på dagen, tilbagekomst efter fravær, milepæle og ARCHIVE LOG. Højst 6 kald pr. bruger pr. døgn. Svarer proxyen ikke inden for 2,5 s, eller er den slået fra, tager lag 2 over, og brugeren mærker ingen forskel.

### 4.3 Hukommelse
Lokal, struktureret og lille: tællere (fodringer, lege, forsømte timer, bedste score), favoritmad, vaner (hvornår på døgnet brugeren kommer), seneste 20 hændelser, op til 12 "minder" (`memory`-feltet). Ingen fri tekst fra brugeren. Til proxyen sendes kun et resumé uden konto-id, navn, e-mail eller ordreindhold. Fra værten medsendes højst levelnavn og en grov kategori for seneste køb.

### 4.4 Proxy (skitse — bygges som mock i F2, live først i F4)
- `POST /v1/mascot/intent` og `POST /v1/mascot/log`. Lille Node-tjeneste (Hono eller ren `http`), ingen database.
- Live-udgaven bruger den officielle Anthropic TypeScript-SDK og Messages API. Nøglen ligger kun i serverens miljø (`ANTHROPIC_API_KEY`, eller `ant auth login` lokalt). Den sendes aldrig til klienten og skrives aldrig i repo eller log.
- Model: `MASCOT_MODEL`, standard `claude-haiku-5-5` (mange små kald; ca. $0,10/$0,50 pr. mio. tokens). ARCHIVE LOG kan sættes til `claude-opus-5-5` via `MASCOT_LOG_MODEL`. Modelvalget er et pris/kvalitet-valg og står i TODO-FREDERIK.
- Struktureret svar med `output_config.format` (JSON-skema = MascotIntent), ikke prefill og ikke tvunget tool-valg. Ingen `temperature`/`top_p`. `max_tokens` ca. 400.
- Prompt-caching: fast systemprompt (persona, brandregler, skema, eksempler) først med `cache_control`, de skiftende data til sidst. Systemprompten skal være lang nok til at kunne caches på modellen; tjek `usage.cache_read_input_tokens` i F4.
- Tjek `stop_reason` før svaret læses. `refusal` eller `max_tokens` → svar 204, og klienten bruger lokal hjerne. Fang SDK'ens typede fejl (rate limit, forbindelse) hver for sig.
- Serverens værn efter modellen: hvidlister, længder, versaler, forbudte ord (mummy/mumie, sundheds- og effektudsagn, rusmiddel-ord, bandeord, priser, tal der ligner claims), ingen links.
- Rate limit pr. anonym sessions-id, dagligt kald-loft og et hårdt dagligt kroneloft, der slår live fra.
- **Mock-udgaven** (`pnpm mock`) svarer fra samme replikbank med 200–900 ms ventetid, og med `?fejl=timeout|500|refusal` til tests.

### 4.5 Persona (kort; fuld tekst skrives i `src/brain/persona.md`)
Lille, stolt, lidt fornærmet arkivvogter. Tør humor, få ord, aldrig sød på en barnlig måde. Tænker i ikoner. Taler ikke om produkters virkning, sundhed, rusmidler, priser eller rabatter og opfinder aldrig fakta om varer. Den kender shoppen som "THE ARCHIVE".

### 4.6 Lyd
WebAudio, bygget i kode: blød grundtone og små motiver, der skifter med humør og tid på døgnet, samt korte effektlyde. Lyd er slået fra som standard i indlejret tilstand (councilet for appen fravælger lyd), til i standalone efter første tryk. Respekterer `prefers-reduced-motion` og en lydkontakt. Ingen lydfiler, så ingen licenser.

---

## 5. Integration i SENSE ARCHIVES-appen

### 5.1 Udgangspunkt (læst 07-12 i `sense-archives-app/docs/council/`)
- Stakken er ikke valgt. Kandidaterne er Expo Router (web + app i én kodebase) eller Next.js-web + Expo-app. Begge domme hælder mod WooCommerce som motor.
- **Alle tre forslag og begge domme fravælger point og spil i SA-appen**, og de vil kun vise MASCOT fra officielle filer i tomme tilstande, på 404 og ved låste varer. Levels skal være adgang og status, ikke noget man kan "grinde".
- Frederiks ordre om at lægge tamagotchien ind kommer efter councilet og gælder. Planen løser modsætningen sådan:
  - MASCOT er et **selvstændigt, valgfrit rum** i appen ("MASCOT"), ikke en del af medlemsprogrammet.
  - Pleje og spil giver **aldrig** level, rabat, adgang til drops eller noget andet af værdi. Der er ingen vej fra ✦ til shoppen.
  - Den anden vej er åben: level og køb i shoppen låser kosmetik op hos MASCOT.
  - Tilstanden `peek` giver councilets "MASCOT som vogter" liv: det er brugerens egen MASCOT, der står i den tomme kurv.

### 5.2 Kontrakt v1 (fryses i `docs/KONTRAKT.md` i F0; samme typer i `src/host/contract.ts`)

**Leverance til værten:** én ESM-pakke (`sa-mascot.js`, mål højst 150 KB gzip uden assets) + en `assets/`-mappe + `embed.html`.

**Tre måder at sætte den ind på — samme kontrakt:**
| Vært | Sådan |
|---|---|
| Next.js / React på web | `import { Mascot } from 'sa-mascot/react'` (klientkomponent, indlæses uden SSR) |
| Expo web | samme React-indpakning |
| Expo native (iOS/Android) | `react-native-webview` der viser `embed.html`; samme beskeder over `postMessage` |
| Alt andet (WP-tema, nødfront) | `<script type="module">` + `<sa-mascot>` |

**Element:** `<sa-mascot mode="full|mini|peek" lang="en|da" sound="off|on" asset-base="…">`
- `full`: hele rummet (skærm, stats, handlinger, spil, arkiv).
- `mini`: lille kort til konto-siden (figur + humør + ét tryk for at åbne).
- `peek`: kun figuren i sin aktuelle tilstand, uden HUD (tom kurv, 404, låst vare). Ingen lyd, ingen spil.

**Vært → MASCOT** (`el.configure(cfg)` og `el.host(event)`; over bro: `{v:1, ns:'sa-mascot', type, payload, id}`):
- `configure`: `{ account: { id: string|null, ageConfirmed: boolean }, level: { index: number, name: string }, unlocks: Unlock[], storage?: StorageAdapter, brain: { endpoint: string|null }, features: { minigames: boolean, quest: 'safe'|'off', death: 'runaway'|'reset' } }`
- hændelser: `account.changed`, `level.changed`, `unlocks.changed`, `order.paid {orderRef, lines:[{sku, category}]}`, `order.refunded`, `drop.upcoming {startsAt}`, `drop.opened`, `cart.changed {count}`, `app.visibility {visible}`.
- `Unlock = { id, kind: 'sticker'|'backdrop'|'prop', source: 'level'|'order'|'drop'|'gift' }`. Hvilke id'er der findes, står i `assets/unlocks.json`.

**MASCOT → vært** (CustomEvent på elementet, og samme navn over broen):
- `mascot:ready {version}`, `mascot:state {stage, mood, needs[], bond}` (højst hvert 30. s), `mascot:milestone {id}` (fx 7 dages pleje), `mascot:request-navigate {to:'drops'|'product'|'account', ref?}` (værten bestemmer selv, om den følger den), `mascot:resize {height}`, `mascot:error {code}`.
- Værten må vise et `milestone` som en bedrift uden værdi. Værten må ikke give level, rabat, adgang eller varer for det. Det står i kontrakten som et krav.

**Regler i kontrakten:**
- Uden `account.id` kører MASCOT som gæst med lokal lagring. Ved login flettes gæstetilstanden ind én gang (nyeste vinder, stickers lægges sammen).
- MASCOT kalder aldrig værtens API selv og læser aldrig cookies eller tokens.
- Versionsfelt `v` i alle beskeder. Ukendte typer ignoreres stille.
- En kontrakt-testpakke (`tests/contract/`) køres mod både direkte element og iframe-broen i `host-demo`, så den samme pakke senere kan køres af SA-appens byggere.

### 5.3 Navne, så intet forveksles med appens levels
- MASCOT's egen "LVL" omdøbes til **BOND** (1–10) i brugervendt tekst. "Level" betyder kun kontoens level.
- ✦ beholdes som legetøjsvaluta inde i MASCOT-rummet. Den kan ikke købes, udbetales, overføres eller bruges uden for rummet.
- "Sticker Vault" bliver MASCOT's arkiv: stickers fra BOND (som før) plus stickers, baggrunde og ting låst op af køb og level. Alle motiver kommer fra officielle filer (de 6 graffiti-motiver findes allerede; flere udtrækkes fra SA-sticker-PDF'erne med samme metode: hvid på transparent, QR og cutlines fjernet).

### 5.4 Jura og butikshensyn (skrives ud i `docs/JURA.md`)
- Ingen indsats, intet køb i spillet, ingen præmier med værdi, ingen tilfældighed der afgør noget af værdi. Minispillene er færdighedsspil om ✦, som er værdiløs uden for rummet. Dermed er der hverken spil efter spilleloven eller en pointordning, der kan udbetales.
- Intet købspres: MASCOT beder aldrig om køb, og dens trivsel afhænger aldrig af køb. `request-navigate` bruges kun til neutrale henvisninger ("DROP 18:00").
- Ingen tikkende alarmer og ingen push fra MASCOT i v1 (værten ejer push).
- Død: i indlejret tilstand er standarden `runaway` — MASCOT forlader arkivet og kan hentes tilbage som nyt æg. BOND og stats nulstilles, men alt der er låst op af køb og level bliver. Standalone beholder den hårde `reset` som i dag.
- App Store/Play: intet indhold om rusmidler i den indlejrede udgave (se afsnit 6).
- Persondata: se 4.3. Lokal lagring nævnes i værtens privatlivstekst (står i integrationsnoten).

---

## 6. RE-UP-questen — vurdering og sikker udgave

Den gamle quest: køb paper i SA-shop → køb "bud" hos The Plug → 35 % risiko for POLICE → CBDanmark sælger "legal bud" → rul → røgringe → CHILL MODE 4 t med munchies.

Problemer, når den sidder i en webshop og en app:
- Den viser køb hos en ulovlig sælger og forbrug. Det er uegnet i markedsføring for en butik, der sælger papir og grindere, og det kan give afvisning i App Store/Play og problemer hos betalingsudbyderen.
- CBDanmark optræder inde i SENSE ARCHIVES. Brandene skal holdes adskilt (Yousif 04-12: hvert brand sit eget).
- 35 % tilfældighed er harmløs her (kun ✦), men den fjernes for at holde linjen "ingen tilfældighed" ren.

**Sikker udgave (standard, `quest: 'safe'`): "SUPPLY RUN"**
- Samme gadescene og samme gå-mekanik. Tre stop: **SENSE ARCHIVES** (sticker pack, −5 ✦) → **KIOSK** (snacks, −10 ✦) → hjem.
- Hjemme: MASCOT sætter sig, sparkles i stedet for røg, derefter **CHILL MODE 4 t** med præcis de samme tal som før (mood +35, langsommere mood-fald, hurtigere sult, ingen poke-vrede). Teksten "MUNCHIES" bliver "SNACK MODE".
- Ingen Plug, ingen POLICE, ingen røg, intet "bud", ingen CBDanmark, ingen tilfældighed. SMOKE-knappen hedder **RUN**.
- Den gamle udgave slettes ikke: den ligger som `quest: 'classic'` bag et byggeflag, der kun kan slås til i standalone-bygget, og som aldrig kommer med i den pakke, appen får. Om den overhovedet skal leve videre, står i TODO-FREDERIK.

---

## 7. Faseplan for Opus

Fælles for alle faser:
- Læs først: denne plan, `docs/KONTRAKT.md` (når den findes), memory `mummy-tamagotchi-projekt` og `sense-archives-maskot-design`, BRAND-LOCK §3, REGELKARTOTEK §3.
- Koordinering mellem parallelle agenter i `docs/KOORDINERING.md` (hvem ejer hvilke mapper; ingen retter i andres mapper). Egne valg skrives i `docs/BESLUTNINGER.md`.
- **Accept i hver fase** (ud over de fasespecifikke): `pnpm typecheck`, `pnpm test`, `pnpm e2e` grønne; brand-værnet grønt; playwriter-gennemgang i Frederiks egen Chrome (egen fane, `onThisComputer`) i 390×844 og 1280×800 med **0 konsolfejl og 0 mislykkede netværkskald**; agenten ser selv skærmbillederne igennem for huller, klippet tekst og ting der rører hinanden, også i 320 px. Kører Frederik selv noget tungt, brug den skånsomme test (headless Playwright) og tag playwriter-runden bagefter.
- Commit lokalt efter hver delopgave med eksplicitte stier. Ingen push.

### F0 — Fundament (1 agent, skal være færdig før resten)
1. `git init`, pnpm/Vite/TS/Vitest/Playwright, mappestruktur, `.gitignore` (rå klip og frames kopieres ikke med).
2. Kopiér gamle assets til `assets/legacy/` og `CloisterBlack.ttf` til `assets/fonts/` (notér i TODO: fontlicens til web er ikke afklaret; brandlinjen kan leveres som billede).
3. `tools/atlas`: sprite-ark → WebP-gitteratlas + `meta.json`; mål indhold mod 340/384 og rapportér afvigelser over 5 %.
4. Design-tokens: `#000`, `#FFF`, tre varigheder, to kurver.
5. **Brand-værn som tests:** tredje farve i CSS/SVG/tokens; `#1A1919`/`#231F20`; "mummy"/"mumie" i brugervendte tekster; "Sense Archives" i blandet skrift; blackletter uden for `.brandline`/monogram; emoji i UI-tekster; ordet "zigzag"/zigzag-klasser.
6. Skriv `docs/KONTRAKT.md` + `src/host/contract.ts` (afsnit 5.2) og `MascotIntent` (4.1). Herefter er de frosne; ændringer kræver en linje i BESLUTNINGER.
7. `apps/host-demo` som tom skal med to faner (direkte / iframe-bro).

Accept: demo-siden viser LEGACY-idle fra atlas på ren sort i begge størrelser; værn og typecheck grønne; samlet legacy-atlas under 6 MB.

### F1 — Motor, skal og rig-prøve (3 agenter parallelt)
- **A · Kerne:** portér reglerne (3.2), `REGLER-PORT.md`, migrering, hændelser, lagringsadaptere. Tests: hver regel; 9 timers nat giver samme stats som gammel kode inden for 0,5 point (gammel `stepStats` køres i Node med samme frø som facit); søvn-nægtelse; død; offline 3 dage; migrering af en rigtig `sa_mummy_v1`-gemmekode.
- **B · Skal:** `<sa-mascot>` med `full`/`mini`/`peek`, HUD (BOND, ✦, 5 stats, 5 handlinger), nat/dag, scraps, graffiti-baggrund, meander, modal, SpriteRenderer, React-indpakning. Handlingsikoner genereres i Higgsfield NB Pro på Unlimited (hvid på sort, ét 2×3-ark, skæres til alfa-masker); indtil de er klar bruges rene tekstknapper. Layout: 390 px først, desktop som centreret "enhed" med luft, 320 px må ikke knække.
- **C · Rig-prøve:** `tools/rig-udtraek` + RigRenderer for én grundfigur: åndedræt, blink, pupiller der følger pegeren, øjenlåg, hovedhældning, vink, hop, og tilstandene idle/hungry/angry/sad/sleepy/happy. Test: SHA-tjek af dele; ingen del over ansigtet i nogen tilstand (pixeltest af maskeområdet).

Accept: man kan klække, fodre, vaske, sove og vække i demoen med kernen bag; `mini` og `peek` virker; riggen kører 60 billeder/s på demo-siden; alt det fælles.

### GATE A — Figurens udseende (Frederik; arbejdet fortsætter imens)
Review-artifact (privat) med tre ting side om side på ren sort, hver som kort video-loop + stillbilleder:
1. **LEGACY** (de gamle AI-sprites, som de er live i dag).
2. **RIG** (hans egne dele, bevæget i kode).
3. Samme seks tilstande i begge, så de kan sammenlignes direkte.
Spørgsmål med Ja/Måske/Nej + note: "RIG som standard?", "Behold LEGACY som valgfrit skin?", pr. tilstand: "ser rigtig ud?". Agenten gennemgår selv siden for fejl, før linket gives (memory `qc-council-foer-visning`).
**Standard uden svar:** LEGACY er standardskin, RIG bygges færdig bag kontakten `?skin=rig`. Siger han ja til RIG, bliver den standard, og LEGACY bliver valgfri.

### F2 — Hjerne, spil og liv (3 agenter parallelt)
- **A · Hjerne:** `src/brain` (4.1–4.3, 4.5), replikbank en+da (mindst 400 pr. sprog, valideret af `tools/bank-tjek`: længde, versaler, forbudte ord, kun kendte ikoner), tankebobler og emotes i UI, mock-proxy på 4020, klient med 2,5 s timeout og reserve. Tests: samme frø → samme replik; ingen gentagelse inden for 30; proxy nede/timeout/refusal/ugyldigt JSON → lokal hjerne uden konsolfejl; intet konto-id i kaldet (testen læser request-kroppen).
- **B · Spil og kontrakt:** portér de tre minispil ("MASCOT SAYS", "SCRAP JUMP", "TAP 'EM") med fælles ramme; SUPPLY RUN (afsnit 6); arkiv med unlocks; hele værtskontrakten inkl. iframe-bro og gæst→konto-fletning; `host-demo` med knapper for alle værtshændelser. Tests: kontraktpakken grøn mod begge indsætninger; `order.paid` låser den rigtige sticker op; `milestone` udsendes én gang; ingen ✦ kan opstå uden spil; pakken til appen indeholder ikke strengen "PLUG" eller "POLICE".
- **C · Animation og lyd:** færdiggør den valgte renderer for alle poser; hungry/angry/sad i begge skins; gestus-biblioteket; shop-reaktioner (ordre → jubel, drop → kigger på uret, stille app → døser); WebAudio-lyd (4.6); `prefers-reduced-motion` = rolig udgave uden hop og rystelser.

Accept: en hel "dag" kan spilles igennem i e2e med stillet ur (klæk → mad → spil → supply run → nat → morgen); alle tre fejlveje for proxyen er dækket; alt det fælles.

### F3 — Samling og finish (1–2 agenter)
1. ARCHIVE LOG: dagskort (canvas → PNG, sort/hvidt, brandlinje, dato, BOND, én linje fra hjernen) med "gem billede"/del.
2. `apps/standalone` som PWA (manifest med `#000000`, service worker network-first for kernefiler som den gamle), gem-kode ind/ud, import af gammelt gem.
3. Tilgængelighed: tastatur, fokus, `aria-live` for bobler, kontrast (hvid på sort), ingen information kun i bevægelse.
4. Ydelse: JS højst 150 KB gzip; første visning højst 1,5 MB med LEGACY (resten hentes i baggrunden i prioriteret rækkefølge) og højst 300 KB med RIG; ingen lange opgaver over 50 ms i tomgang; test på simuleret langsom 4G.
5. **QC-runde:** 3 Opus-dommere (luft og linjer / tekst og konsekvens / tilstande og fejlveje) ser segment-skærmbilleder af alle skærme i 390, 320 og 1280. Alle fund rettes eller begrundes i BESLUTNINGER.
6. Testlink til Frederik: lokalt (`http://localhost:5180` og LAN-adresse til telefonen). Passer bygget i et privat artifact (RIG gør), lægges en spilbar udgave også dér. Det er ikke en deploy.

### GATE B — Færdigt resultat (Frederik)
Ét review-artifact: spilbar udgave eller link, 60–90 s skærmoptagelse af en hel dag, skærmbilleder af alle tilstande i mobil og desktop, de tre indsætninger (`full`/`mini`/`peek`) vist i host-demoen, SUPPLY RUN, ARCHIVE LOG, og listen fra TODO-FREDERIK som Ja/Nej-spørgsmål. Før linket gives, er QC-runden kørt. Intet kaldes godkendt før hans svar.

### F4 — Valgfrit, kræver Frederiks ja pr. punkt (koster credits eller API-penge)
| Trin | Hvad | Skøn |
|---|---|---|
| F4a | Seedance 2.5-loops til LEGACY: hungry, angry, sad (kun hvis LEGACY beholdes). Opskriften fra august: minimal prompt + referencestill, hvid baggrund, 4–5 s, 1:1, uden lyd; derefter `tools/atlas` + sticker-kontur i ImageMagick. | ca. 35 credits pr. klip ifølge CLI-skøn 17-11 → ca. 105 + omskud. Spørg CLI'en om aktuel pris før start. Wan 720p er billigere (ca. 9 pr. klip) |
| F4b | Nye LEGACY-stills, der følger 30-10-reglerne (ingen tommel, store øjne, 3 puder) i NB Pro på Unlimited | 0 credits, men det er AI-billeder af maskotten og kræver derfor hans udtrykkelige ja |
| F4c | Live-prøve af proxyen lokalt mod Claude (Haiku 5.5), 200 kald, måling af cache-træf, svartid og andel kasseret af værnet | få kroner; kræver API-adgang, han selv sætter op |
| F4d | Udvid replikbanken med et engangsløb på Opus 5.5 | få kroner |
| F4e | Genererede effektlyde (Higgsfield Seed Audio) i stedet for WebAudio | credits |

Uden ja springes F4 over, og produktet er stadig komplet.

### F5 — Overdragelse (1 agent, til sidst)
1. Læs den **aktuelle** tilstand i `~/Documents/sense-archives-app/docs/` (især en eventuel `PLAN.md` og den valgte stak). Rør intet.
2. Opret **kun** `~/Documents/sense-archives-app/docs/MASCOT-INTEGRATION.md` (findes filen allerede, så stop og skriv det i rapporten). Indhold: hvad MASCOT er og ikke er (ikke en del af levels); kontrakt v1 i kort form med henvisning til `sa-mascot/docs/KONTRAKT.md`; opskrift for den valgte stak og for alternativet (Next.js-klientkomponent, Expo web, Expo native med WebView + bro); hvor rummet og `mini`/`peek` foreslås placeret i forhold til appens skærme; hvilke værtshændelser appens mock-server skal kunne udsende; unlock-tabellen (hvilke køb/levels låser hvad — med pladsholdere, ingen opfundne varer eller grænser); jura-kravene fra 5.4 som tjekliste; hvordan kontrakt-testpakken køres; hvad der kræver Frederik/Ludvig/Yousif.
3. `docs/OVERDRAGELSE.md` i sa-mascot: sådan får en ny agent det hele op lokalt.
4. Opdatér memory `mummy-tamagotchi-projekt` (ny mappe, status, gates, hvad der venter) og tilføj én linje i MEMORY.md.
5. Kort slutrapport i chatten. Ingen push.

---

## 8. Hvad koster hvad

| Gratis | Kræver Frederiks ja |
|---|---|
| Al kode, rig, kode-animationer, WebAudio | Seedance/Wan-video (credits) |
| Handlingsikoner og evt. nye motiver i NB Pro på Unlimited (webappen) | Alt via `higgs`-CLI (credits) |
| Replikbank skrevet af agenten | Live Claude-kald (proxy-prøve, bank-udvidelse) |
| Mock-proxy, alle tests | Genererede lyde |
| Udtræk af officielle stickers fra PDF'er | AI-stills af selve maskotten (0 credits, men stilspørgsmål) |
| | Push, GitHub Pages, deploy af proxy, indsætning i den rigtige app |

---

## 9. TODO-FREDERIK (oprettes i F0, vises som Ja/Nej i Gate B)
1. Skin: RIG eller LEGACY som standard (Gate A).
2. Skal den klassiske RE-UP leve videre i standalone, eller slettes helt?
3. Må den gamle side (`publicsoda-png.github.io/sa-mummy`) senere erstattes af den nye standalone?
4. Død i appen: `runaway` (standard) eller hård nulstilling?
5. Unlock-tabel: hvilke varer og levels giver hvilke stickers (afhænger af appens endelige levels; Ludvig/Yousif).
6. Må en plejemilepæl vises som en bedrift uden værdi på kontokortet?
7. Lyd: fra som standard i appen (standard) eller til?
8. F4-punkterne enkeltvis.
9. Cloister Black-licens til web/app (samme åbne punkt som i app-councilet).
10. Sprog: engelsk som standard i rummet med dansk som valg (standard), eller omvendt?

## 10. Risici
- **Stil:** riggen kan blive afvist som "dine tegninger flyttet rundt" (det skete for print-poser 30-10). Derfor findes LEGACY som godkendt reserve, og renderer-interfacet gør skiftet billigt.
- **Appens retning:** councilet vil ikke have spil. Kontrakten holder MASCOT ude af levels, og `peek`/`mini` gør, at appen kan nøjes med lidt, hvis Ludvig/Yousif vil det.
- **WebView på native:** lyd og ydelse skal prøves på en rigtig telefon, når appen findes; `host-demo`'s iframe er kun en tilnærmelse.
- **AI-tekst:** selv med værn kan en linje ramme skævt. Derfor hvidlister, korte tekster, ingen fri tekst ind, og live er slået fra som standard.
- **To sessioner samtidig:** en anden session arbejder i `sense-archives-app`. Denne plan skriver kun én ny fil dér, til sidst.
