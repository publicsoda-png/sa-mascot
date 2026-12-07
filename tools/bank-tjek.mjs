#!/usr/bin/env node
// tools/bank-tjek — validerer replikbanken (længde, versaler, forbudte ord, kun kendte ikoner, ≥400 pr. sprog).
// Kør: pnpm bank   (bruger samme validering som testene via vite-node-fri import af TS er ikke muligt; derfor via vitest)
import { execFileSync } from 'node:child_process';
execFileSync('npx', ['vitest', 'run', 'tests/unit/brain.test.ts', '-t', 'replikbank'], { stdio: 'inherit' });
