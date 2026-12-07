# Jura og butikshensyn — tjekliste

- [x] Ingen indsats, intet køb i spillet, ingen præmier med værdi. ✦ kan ikke købes, udbetales, overføres eller bruges uden for rummet (test: 1000 tilfældige handlinger giver 0 ✦ uden spil).
- [x] Minispil er færdighedsspil; ingen tilfældighed afgør noget af værdi (POLICE-chancen er fjernet).
- [x] Intet købspres: MASCOT beder aldrig om køb; trivsel afhænger aldrig af køb. `request-navigate` kun neutralt (drops/konto).
- [x] Ingen tikkende alarmer, ingen push fra MASCOT.
- [x] Indlejret død = `runaway`; alt låst op af køb/level bevares.
- [x] Intet om rusmidler i pakken (brand-test: ingen PLUG/POLICE/BUD/WEED/JOINT/CBDanmark i `src/`).
- [x] Hjernen får intet konto-id, navn, e-mail, ordre eller SKU (test).
- [ ] Værtens privatlivstekst skal nævne lokal lagring (IndexedDB/localStorage) — værtens opgave.
- [ ] Cloister Black-licens (TODO #9).

## Level-belønninger (kontrakt 1.1)
- [x] Retningen er kun app → spil. Tre envejsventil-tests: 10.000 plejehandlinger rører ikke kortet; værtshandlinger rører ikke ✦/xp/BOND/stats; ingen nye MASCOT → vært-hændelser.
- [x] Ingen tilfældighed i tildeling (statisk test: ingen rng i `src/rewards`). Alt står i THE CARD, før man opnår det.
- [x] Ingen værdi: intet kan udbetales, overføres, handles eller bruges i shoppen.
- [x] Intet købspres: ingen bjælke, intet beløb, ingen købsknap; fald og refusion sker stille (ordliste-test).
- [x] `PieceRef` indeholder ingen kundedata; LOG-kortet viser kun segl, dato, BOND og én linje (test læser tegnekaldene).
- [ ] Appens vilkår skal omtale belønningerne som værdiløs kosmetik (appens opgave).
