# Regler porteret fra game.js (tal for tal)

Kilde: `~/Documents/SENSE ARCHIVES/mummy-tamagotchi/game.js` (kopi i `tests/fixtures/legacy-game.js`). Alle konstanter står i `src/core/rules.ts` med linjehenvisning.

Facit-test (`tests/unit/core.test.ts`): den gamle `stepStats/sleepingAt/maybeAutoSleep` køres i en vm med samme seedede `Math.random` som den nye kerne:
- 9 timers nat fra 22:00: alle stats inden for ±0,5 (i praksis identiske).
- 6 timer beskidt dag, 4 frø: sygdom, antal scraps og scrap-positioner identiske.
- Chill (SUPPLY RUN) 4 t: samme tal.
- 3 dage offline: samme dødstidspunkt.

Bevidste afvigelser:
- En død figur henfalder ikke videre (gammel kode gjorde, uden synlig effekt).
- LVL hedder BOND (1–10) i brugertekst; XP-grænsen er uændret `bond*40`.
- RE-UP-questen er erstattet af SUPPLY RUN med samme CHILL-tal (mood +35, 4 t). Klassisk quest er ikke porteret (TODO #2).
- Indlejret død = `runaway` (nyt æg, unlocks bevares). Standalone = hård `reset` som før.
- Gammelt gem (`sa_mummy_v1` og base64-gemmekode) migreres: level → bond, stash nulstilles.
