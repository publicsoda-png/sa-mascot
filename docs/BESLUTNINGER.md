# Beslutninger (byggeren, 07-12-2026)

1. **Fra bunden, gamle regler som facit.** Ren kerne `apply/step` med seedet rng og test mod den gamle kode.
2. **To skins bag ét renderer-interface.** LEGACY (de godkendte WebP-ark, atlas 5,5 MB i alt; første visning ~160 KB, resten hentes efter 2,5 s) er standard. RIG (Frederiks egne vektordele fra maskot-kit, kun flyttet/drejet/skaleret, SHA-256 pr. del i test, ansigt males sidst) kan vælges med `skin="rig"` / `?skin=rig`. Afgøres i Gate A.
3. **Rig-delene beholder deres originale hvide fyld og sorte 0,5-streg**; den hvide sticker-kontur er en kopi med bred hvid streg bagved. Intet omfarvet.
4. **Ikoner** er typografiske tegn (tekst-præsentation, aldrig emoji) og ord-chips, indtil Higgsfield-ikoner har Frederiks ja. `ICON_MASKS` tager dem automatisk, når de lægges i `assets/icons/`.
5. **F4 sprunget over helt** (ingen credits, ingen live Claude, ingen genererede lyde/stills).
6. **Hjernen**: refleks → lokal replikbank (en/da, 409 linjer hver, ingen gentagelse inden for 30) → fjern proxy kun ved hukommelsesøjeblikke, 2,5 s timeout, 6 kald/døgn, alt via hvidliste-værn. Proxyen er kun mock (`proxy/server.mjs`); `MASCOT_LIVE` findes ikke endnu.
7. **mini/peek er skrivebeskyttede** (gemmer aldrig), så tre indsætninger på én side ikke overskriver hinanden.
8. **Testkrog `el.debug` og `?mascot_now`** findes kun i udviklingsbyg (`import.meta.env.DEV`) — testet: ingen forekomst i `dist/`.
9. **QC-runde**: planens 3 Opus-dommere blev ikke kørt som separate agenter (byggeren må ikke selv starte agenter). Byggeren gennemgik selv alle skærmbilleder i 390/320/1280; fund rettet: søvnpose i RIG (F13 med lukkede låg), meander-data-URL, feed-modal blokeret af tomgangsposer, favicon-404.
10. **"CHEF'S KISS. NO MOUTH"** og lignende replikker fjernet — maskoten har ingen mund, og den skal heller ikke nævnes.
11. **Browserens "Failed to load resource 500"** under de tilsigtede proxy-fejltests filtreres i testen (netværksniveau); JS-fejl tolereres aldrig.
- Mock-proxy flyttet fra 4020 til **4040** (07-12): sense-archives-app bruger 4020 som MOCK_PORT (docs/STACK.md).

## Level-belønninger (L0–L5, 07-12-2026)
12. **Kontrakt 1.1** bygget som rene tilføjelser (`CONTRACT_MINOR = 1`). `entitlements` var et array-udkast i v1 og er nu det objekt, planen beskriver.
13. **Rum i reserve-stil** (Frederiks default via koordinatoren): kun keylines (linjer/rammer i 45/90°), meander og typografi; cirkler kun i THE VAULT. Ingen dør-, lampe- eller figurtegninger. Rumnavnet står på skiltet øverst til venstre (ikke i selve rummet).
14. **Rum følger højeste level (`peak`)**; fald sker stille. Flaget `roomsFollow` i `ladder.json` skifter det.
15. **Kun 1312 og REAL RECOGNIZE REAL** er koblet til officielle motiver; alt andet er typografiske plader. Ingen produktfotos.
16. **Desktop-sidepanel** (planens §4) er ikke bygget: ROOMS / THE CARD / ARKIV er de samme ark i alle bredder, fordi elementet højst er 440 px bredt. Kan tilføjes senere.
17. **Ceremonier** er kode-animationer (linjer tegnes, segl presses, officiel still glider ind) — ingen video, ingen credits. Højst én pr. besøg; kø overlever genindlæsning.
18. **TEST-signeringsnøgle** ligger i `tests/fixtures/TEST-signing-key.json` og bruges af host-demoen. Den er mærket TEST, er ikke en hemmelighed og må aldrig bruges i produktion.
19. **localStorage vinder over IndexedDB**, når den er nyere (lastSeen). Fundet ved test: hurtig genindlæsning kunne læse en forældet IndexedDB-kopi.
20. **Rewards-størrelse**: pakken voksede fra 48,3 til 60,7 KB gzip (+12,4 KB inkl. 120 nye replikker) — under planens +15 KB.
21. **QC-runden** (3 Opus-dommere) blev igen udført af byggeren selv (ingen agenter). Fund rettet: rum beskåret på 390 px (nu `meet` + udsnit), væg-motiver under rumskiltet, LOG-segl over boblen, DAY 0 i udviklingsuret.
