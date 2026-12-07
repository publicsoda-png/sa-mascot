#!/usr/bin/env node
// Kopierer assets/ ved siden af lib-pakken (dist/lib/assets) + embed.html, så værten får ét samlet bundt.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = new URL('..', import.meta.url).pathname;
const OUT = join(ROOT, 'dist/lib');
mkdirSync(OUT, { recursive: true });
cpSync(join(ROOT, 'assets'), join(OUT, 'assets'), { recursive: true, filter: s => !/sw\.js$|manifest\.webmanifest$/.test(s) });
writeFileSync(join(OUT, 'embed.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#000000"><title>MASCOT</title>
<style>html,body{margin:0;background:#000000;height:100%}sa-mascot{min-height:100%}</style></head>
<body><sa-mascot asset-base="./assets/"></sa-mascot>
<script type="module">
import { attachInnerBridge } from './sa-mascot.js';
const el = document.querySelector('sa-mascot');
const q = new URLSearchParams(location.search);
for (const k of ['mode', 'lang', 'sound', 'skin']) if (q.get(k)) el.setAttribute(k, q.get(k));
attachInnerBridge(el, { targetOrigin: q.get('origin') || '*' });
</script></body></html>
`);
console.log('assets + embed.html → dist/lib');
