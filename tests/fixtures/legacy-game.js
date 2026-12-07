/* SENSE ARCHIVES — MASCOT · tamagotchi-motor */
'use strict';

const A = 'assets/';
const SPR = {
  idle: A+'expressions/expr_neutral.png',
  sit: A+'poses/pose_sit.png',
  walk: A+'poses/pose_walk.png',
  sleep: A+'poses/pose_sleep.png',
  eat: A+'poses/pose_eat.png',
  dance: A+'poses/pose_dance.png',
  sickly: A+'poses/pose_sick.png',
  wash: A+'poses/pose_wash.png',
  wave: A+'poses/pose_wave.png',
  lookup: A+'poses/pose_lookup.png',
  cheer: A+'poses/pose_cheer.png',
  hatch: A+'poses/pose_hatch.png',
  hungry: A+'expressions/expr_hungry.png',
  sleepy: A+'expressions/expr_sleepy.png',
  angry: A+'expressions/expr_angry.png',
  happy: A+'expressions/expr_happy.png',
  sad: A+'expressions/expr_sad.png',
  sickface: A+'expressions/expr_sick.png',
  bored: A+'expressions/expr_bored.png',
  love: A+'expressions/expr_love.png',
  surprised: A+'expressions/expr_surprised.png',
  dirty: A+'expressions/expr_dirty.png',
  critical: A+'expressions/expr_critical.png',
};
// Animations-loops (sprite-sheets) — meta indlæses fra anim/sheets/meta.json
let ANIM = {};
let animTimer = null;
// Preload af sheets så figuren aldrig forsvinder mens et ark hentes
const SHEETS = {};
function ensureSheet(name){
  let s = SHEETS[name];
  if(s) return s;
  s = SHEETS[name] = {loaded:false, img:new Image()};
  s.img.onload = ()=>{ s.loaded = true; if(!busy) render(); };
  s.img.src = `${A}anim/sheets/${name}.png`;
  return s;
}
function preloadSheets(){
  const prio = ['idle','walk','sleep','eat','wave','wash','love','hatch','sit','dance','cheer','sick','sleepy'];
  const names = prio.filter(n=>ANIM[n]).concat(Object.keys(ANIM).filter(n=>!prio.includes(n)));
  let i = 0;
  const next = ()=>{                      // sekventielt, så mobilnettet ikke drukner
    if(i >= names.length) return;
    const s = ensureSheet(names[i++]);
    if(s.loaded) next();
    else{
      s.img.addEventListener('load', next, {once:true});
      s.img.addEventListener('error', next, {once:true});
    }
  };
  next();
}
function playAnim(name, loop = true){
  const a = ANIM[name];
  if(!a) return false;
  if(!ensureSheet(name).loaded) return false;   // fald tilbage til statisk sprite til arket er klar
  stopAnim();
  const el = ui.petAnim;
  el.style.backgroundImage = `url(${A}anim/sheets/${name}.png)`;
  el.style.backgroundSize = `${a.frames * 100}% 100%`;
  el.style.backgroundPosition = '0% 0';
  el.style.display = 'block';
  ui.pet.style.display = 'none';
  let f = 0;
  animTimer = setInterval(() => {
    f++;
    if(f >= a.frames){
      if(loop) f = 0;
      else { stopAnim(); render(); return; }
    }
    el.style.backgroundPosition = `${(f / (a.frames - 1)) * 100}% 0`;
  }, 1000 / a.fps);
  return true;
}
function stopAnim(){
  clearInterval(animTimer); animTimer = null;
  ui.petAnim.style.display = 'none';
  ui.petAnim.classList.remove('flip');
  ui.pet.style.display = 'block';
}

const FOODS = [
  {id:'cookie',  name:'COOKIE',  sub:'+30 FOOD',          hunger:+30, mood:+5,  energy:0},
  {id:'ramen',   name:'RAMEN',   sub:'+45 FOOD −5 CLEAN', hunger:+45, mood:+8,  hygiene:-5},
  {id:'snack',   name:'MUNCHIES',sub:'+15 FOOD +15 MOOD', hunger:+15, mood:+15, energy:+5},
];
const STICKERS = [
  {lvl:2, id:'cowboy',  name:'COWBOY'},
  {lvl:3, id:'spray',   name:'SPRAY CAN'},
  {lvl:4, id:'real',    name:'REAL RECOGNIZE REAL'},
  {lvl:5, id:'flag',    name:'RACE FLAG'},
  {lvl:6, id:'vitruv',  name:'VITRUVIUS'},
  {lvl:7, id:'sa',      name:'SA MONOGRAM'},
  {lvl:8, id:'1312',    name:'1312'},
  {lvl:10,id:'king',    name:'KING SIZE'},
];
const SAVE_KEY = 'sa_mummy_v1';
const NIGHT_FROM = 22, NIGHT_TO = 8;

let S = null;          // state
let ui = {};           // dom refs
let busy = false;      // action-animation i gang
let walkTimer = null, tickTimer = null, zzzTimer = null, speechTimer = null;

/* ---------- state ---------- */
function freshState(){
  return {
    v:1, stage:'egg', born:Date.now(), lastSeen:Date.now(),
    stats:{hunger:80, energy:80, mood:80, hygiene:80, health:100},
    sick:false, scraps:[], level:1, xp:0,
    coins:0, stash:{paper:false, bud:false}, chillUntil:0, smoked:0,
    sleepStart:null, sleepDur:0, awakeUntil:0,
    stickers:[], sound:true, lastPoop:Date.now(),
  };
}
function save(){ S.lastSeen = Date.now(); localStorage.setItem(SAVE_KEY, JSON.stringify(S)); }
function migrate(v){
  if(!v) return v;
  if(v.coins === undefined) v.coins = 0;
  if(!v.stash) v.stash = {paper:false, bud:false};
  if(v.chillUntil === undefined) v.chillUntil = 0;
  if(v.smoked === undefined) v.smoked = 0;
  if(v.sleepStart === undefined){ v.sleepStart = null; v.sleepDur = 0; v.awakeUntil = 0; }
  delete v.lights; delete v.lightsSetAt; delete v.lightsOff;
  return v;
}
function load(){
  try{ const raw = localStorage.getItem(SAVE_KEY); if(raw) return migrate(JSON.parse(raw)); }catch(e){}
  return null;
}
function isNightAt(t){ const h = new Date(t).getHours(); return h >= NIGHT_FROM || h < NIGHT_TO; }
/* Soevnmodel: eksplicitte sessioner. Nat (22-08) = automatisk 9 timers soevn,
   manuel lur om dagen = 5 timer; den vaagner selv naar sessionen udloeber. */
function nightStartAt(t){
  const d = new Date(t);
  if(d.getHours() >= NIGHT_FROM){ d.setHours(NIGHT_FROM,0,0,0); return d.getTime(); }
  d.setDate(d.getDate()-1); d.setHours(NIGHT_FROM,0,0,0); return d.getTime();
}
function sleepingAt(t){ return !!S.sleepStart && t >= S.sleepStart && t < S.sleepStart + S.sleepDur; }
function maybeAutoSleep(t){
  if(S.stage !== 'alive' || sleepingAt(t) || !isNightAt(t)) return;
  if(S.awakeUntil && t < S.awakeUntil) return;
  if(S.sleepStart && S.sleepStart >= nightStartAt(t)) return; // allerede sovet/vaekket i denne nat
  S.sleepStart = t; S.sleepDur = 9*3600000;
}
function sleeping(){ const t = Date.now(); maybeAutoSleep(t); return sleepingAt(t); }

/* Offline/online decay — kaldes i 5-min skridt */
function stepStats(ms, t){
  const h = ms/3600000, st = S.stats;
  maybeAutoSleep(t);
  const asleep = sleepingAt(t);
  const chill = t < (S.chillUntil||0);
  st.hunger  = Math.max(0, st.hunger - (asleep? 2.5 : (chill? 12 : 9))*h);   // munchies under chill
  st.mood    = Math.max(0, st.mood   - (asleep? 1 : (chill? 2 : 5))*h);
  st.hygiene = Math.max(0, st.hygiene - (asleep? 1 : 3 + S.scraps.length*2.5)*h);
  st.energy  = asleep ? Math.min(100, st.energy + 16*h) : Math.max(0, st.energy - 5*h);
  // sygdom
  if(!S.sick && (st.hygiene < 30 || st.hunger <= 5)){
    if(Math.random() < 0.12*h*10) S.sick = true;
  }
  if(S.sick || st.hunger<=0 || st.energy<=0){
    st.health = Math.max(0, st.health - 12*h);
  }else if(st.hunger>50 && st.mood>50 && st.hygiene>50){
    st.health = Math.min(100, st.health + 4*h);
  }
  if(st.health<=0 && S.stage==='alive'){ S.stage='dead'; S.diedAt=t; return; }
  // scraps: efter mad, ca. hver 4. vågne time
  if(!asleep && t - S.lastPoop > 4*3600000 && st.hunger > 20){
    S.lastPoop = t;
    if(S.scraps.length < 4) S.scraps.push({x: 12+Math.random()*66, y: 4+Math.random()*14});
  }
}
function simulateOffline(){
  let t = S.lastSeen; const now = Date.now();
  const step = 5*60000;
  while(t < now){ const d = Math.min(step, now-t); stepStats(d, t); t += d; }
  S.lastSeen = now; // ellers dobbelt-simuleres perioden ved næste kald
}

/* ---------- lyd (1-bit bip) ---------- */
let AC = null;
function bip(freq=880, dur=0.06, when=0){
  if(!S.sound) return;
  try{
    AC = AC || new (window.AudioContext||window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type='square'; o.frequency.value=freq;
    g.gain.setValueAtTime(0.04, AC.currentTime+when);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime+when+dur);
    o.connect(g).connect(AC.destination);
    o.start(AC.currentTime+when); o.stop(AC.currentTime+when+dur+0.02);
  }catch(e){}
}
const jingle = ()=>{ bip(660,.07,0); bip(880,.07,.09); bip(1320,.1,.18); };
const sadbip = ()=>{ bip(440,.09,0); bip(330,.12,.11); };

/* ---------- sprite-valg ---------- */
function currentSprite(){
  const st = S.stats;
  if(S.stage==='dead') return SPR.critical;
  if(S.stage==='egg') return SPR.hatch;
  if(sleeping()) return SPR.sleep;
  if(st.health < 25) return SPR.critical;
  if(S.sick) return SPR.sickface;
  if(st.hunger < 25) return SPR.hungry;
  if(st.energy < 25) return SPR.sleepy;
  if(st.hygiene < 25) return SPR.dirty;
  if(st.mood < 25) return SPR.sad;
  if(st.mood < 45) return SPR.bored;
  if(st.mood > 85 && st.hunger > 60) return SPR.happy;
  return SPR.idle;
}
function setPet(src, cls){
  ui.pet.src = src;
  ui.pet.className = cls || '';
}

/* ---------- render ---------- */
function currentIdleAnim(){
  const st = S.stats;
  if(S.stage!=='alive') return null;
  if(sleeping()) return ANIM.sleep ? 'sleep' : null;
  if(st.health<25) return ANIM.sick ? 'sick' : null;
  if(S.sick) return null;
  if(st.hunger<25) return ANIM.hungry ? 'hungry' : null;
  if(st.energy<25) return ANIM.sleepy ? 'sleepy' : null;
  if(st.mood<25) return ANIM.sad ? 'sad' : null;
  return ANIM.idle ? 'idle' : null;
}
let idleLoop = null;
function setIdleLoop(name){
  if(idleLoop === name) return;
  idleLoop = name;
  if(!name) stopAnim();
  else if(!playAnim(name, true)) idleLoop = null;
}
function render(){
  const st = S.stats;
  document.querySelectorAll('.stat').forEach(el=>{
    const k = el.dataset.stat, v = Math.round(st[k]);
    el.querySelector('.fill').style.width = v+'%';
    el.classList.toggle('low', v < 25);
  });
  ui.level.textContent = 'LVL '+S.level;
  ui.coins.textContent = '\u2726 '+(S.coins||0);
  ui.go.classList.toggle('hidden', S.stage!=='dead');
  ui.smokeBtn.classList.toggle('hidden', S.stage!=='alive' || sleeping());
  if(!busy){
    const ia = currentIdleAnim();
    if(ia) setIdleLoop(ia);
    else { setIdleLoop(null); setPet(currentSprite(), sleeping()?'flat':''); }
  }
  // nat
  ui.night.classList.toggle('hidden', !sleeping());
  ui.sky.classList.toggle('night', sleeping() || isNightAt(Date.now()));
  // scraps
  ui.props.innerHTML='';
  S.scraps.forEach((p,i)=>{
    const d = document.createElement('div');
    d.className='scrap'; d.style.left=p.x+'%'; d.style.bottom=p.y+'%';
    d.innerHTML = SCRAP_SVG; d.title='CLEAN';
    d.onclick = ()=> sweepScrap(i);
    ui.props.appendChild(d);
  });
  ui.medBtn.disabled = !S.sick;
  ui.soundBtn.textContent = 'SOUND: '+(S.sound?'ON':'OFF');
}

/* SVG-småting (1-farve hvid) */
const SCRAP_SVG = `<svg viewBox="0 0 46 34"><g fill="none" stroke="#FFF" stroke-width="2.4" stroke-linecap="round"><path d="M4 26 Q10 14 22 18 T42 14"/><path d="M8 30 Q18 24 30 27 T44 22"/><path d="M14 10 q4 -6 9 -2"/></g></svg>`;
const SPARK_SVG = `<svg viewBox="0 0 24 24"><path d="M12 1 L14.2 9.8 L23 12 L14.2 14.2 L12 23 L9.8 14.2 L1 12 L9.8 9.8 Z" fill="#FFF"/></svg>`;

/* ---------- talebobler ---------- */
function say(txt, ms=2600){
  ui.speech.textContent = txt;
  ui.speech.classList.remove('hidden');
  clearTimeout(speechTimer);
  speechTimer = setTimeout(()=> ui.speech.classList.add('hidden'), ms);
}
function hintLoop(){
  if(busy || sleeping() || S.stage!=='alive') return;
  const st = S.stats;
  if(st.health<25) say('!!! CRITICAL !!!');
  else if(S.sick) say('NEED MEDS…');
  else if(st.hunger<25) say('FEED ME');
  else if(st.hygiene<25) say('SO DIRTY…');
  else if(st.energy<25) say('SLEEPY…');
  else if(st.mood<25) say('PLAY WITH ME?');
}

/* ---------- xp/level ---------- */
function gainXP(n){
  S.xp += n;
  const need = S.level*40;
  if(S.xp >= need){
    S.xp -= need; S.level++;
    jingle();
    const nyt = STICKERS.filter(s=>s.lvl===S.level && !S.stickers.includes(s.id));
    nyt.forEach(s=>S.stickers.push(s.id));
    busyAnim(SPR.cheer,'bounce',2600,'cheer');
    say('LEVEL '+S.level+'!'+(nyt.length? ' NEW STICKER: '+nyt[0].name : ''), 3400);
  }
}

/* ---------- handlinger ---------- */
function busyAnim(src, cls, ms, anim){
  busy = true; idleLoop = null;
  if(!(anim && playAnim(anim, true))) { stopAnim(); setPet(src, cls||''); }
  setTimeout(()=>{ busy=false; stopAnim(); render(); }, ms);
}
function sparkleAt(xPct, yPct){
  const s = document.createElement('div');
  s.className='sparkle'; s.style.left=xPct+'%'; s.style.bottom=yPct+'%';
  s.innerHTML = SPARK_SVG;
  ui.fx.appendChild(s); setTimeout(()=>s.remove(), 950);
}

function openFeed(){
  if(guard()) return;
  const grid = document.createElement('div'); grid.className='food-grid';
  FOODS.forEach(f=>{
    const b = document.createElement('button');
    b.className='food'; b.innerHTML = f.name+'<small>'+f.sub+'</small>';
    b.onclick = ()=>{ closeModal(); eat(f); };
    grid.appendChild(b);
  });
  openModal('Feed', grid);
}
function eat(f){
  const st=S.stats;
  if(st.hunger>95){ say('NOT HUNGRY'); sadbip(); return; }
  ['hunger','mood','energy','hygiene'].forEach(k=>{
    if(f[k]) st[k] = Math.min(100, Math.max(0, st[k]+f[k]));
  });
  bip(520,.05); bip(700,.05,.1);
  busyAnim(SPR.eat,'',3000,'eat');
  say('NOM NOM');
  gainXP(6); save(); render();
}
function sweepScrap(i){
  S.scraps.splice(i,1);
  S.stats.hygiene = Math.min(100, S.stats.hygiene+6);
  bip(300,.05); sparkleAt(20+Math.random()*60, 10+Math.random()*20);
  gainXP(2); save(); render();
}
function doCleanAll(){
  if(guard()) return;
  if(!S.scraps.length && S.stats.hygiene>90){ say('ALREADY FRESH'); return; }
  S.scraps = [];
  S.stats.hygiene = Math.min(100, S.stats.hygiene+35);
  busyAnim(SPR.wash,'',3200,'wash');
  for(let i=0;i<6;i++) setTimeout(()=>sparkleAt(25+Math.random()*50, 8+Math.random()*30), i*350);
  jingle(); say('SCRUB SCRUB');
  gainXP(5); save(); render();
}
function toggleLights(){
  if(S.stage!=='alive') return;
  const now = Date.now();
  if(sleeping()){
    // vaek den: session slut + hold den vaagen resten af natten
    S.sleepStart = null; S.sleepDur = 0;
    if(isNightAt(now)){
      const end = new Date(now);
      if(end.getHours() >= NIGHT_FROM) end.setDate(end.getDate()+1);
      end.setHours(NIGHT_TO,0,0,0);
      S.awakeUntil = end.getTime();
    }
    bip(880,.08); save(); render();
    busyAnim(SPR.wave,'',2600,'wave'); say('RISE & SHINE');
  }else{
    // den vil kun sove hvis den er passet
    const st = S.stats;
    if(st.hunger<45){ say('TOO HUNGRY TO SLEEP'); sadbip(); return; }
    if(st.hygiene<35){ say('TOO DIRTY TO SLEEP'); sadbip(); return; }
    if(st.mood<35){ say('TOO UPSET TO SLEEP'); sadbip(); return; }
    S.awakeUntil = 0;
    S.sleepStart = now;
    S.sleepDur = (isNightAt(now)? 9 : 5)*3600000;
    bip(330,.08); say('GOODNIGHT');
    save(); render();
  }
}
function giveMeds(){
  if(!S.sick) return;
  S.sick=false; S.stats.health=Math.min(100,S.stats.health+25);
  jingle(); busyAnim(SPR.surprised,'',1600); say('ALL BETTER');
  gainXP(8); save(); render();
}
function guard(){
  if(S.stage==='dead') return true;
  if(S.stage==='egg'){ say('TAP THE WRAP…'); return true; }
  if(sleeping()){ say('SHHH… SLEEPING'); sadbip(); return true; }
  if(busy) return true;
  return false;
}

/* ---------- minigames: SCRAP JUMP · MASCOT SAYS · TAP 'EM ---------- */
let mg = null;
function startGame(){
  if(guard()) return;
  if(S.stats.energy<15){ say('TOO TIRED…'); sadbip(); return; }
  const games = [runnerGame, simonGame, whackGame];
  games[Math.floor(Math.random()*games.length)]();
}

/* Fælles ramme: HUD med score/info/EXIT + titel-splash. */
function mgOpen(title, sub, info){
  const el = ui.mg; el.classList.remove('hidden');
  el.innerHTML =
    `<div class="mg-hud"><span id="mg-score">0</span><span class="mg-title">${title}</span>`+
    `<span class="mg-right"><span id="mg-info">${info||''}</span><button id="mg-exit" aria-label="exit">✕</button></span></div>`+
    `<div id="mg-stage"></div>`+
    `<div class="mg-splash"><b>${title}</b><span>${sub}</span></div>`;
  mg = {score:0, alive:true, timers:[], raf:null};
  document.getElementById('mg-exit').onpointerdown = (e)=>{ e.stopPropagation(); mgFinish(true); };
  const sp = el.querySelector('.mg-splash');
  mg.timers.push(setTimeout(()=>sp.remove(), 1500));
  bip(880,.06);
  return document.getElementById('mg-stage');
}
function mgScore(n){ mg.score = Math.max(0, n); const e = document.getElementById('mg-score'); if(e) e.textContent = mg.score; }
function mgInfo(html){ const e = document.getElementById('mg-info'); if(e) e.innerHTML = html; }
function mgFinish(quit){
  if(!mg || !mg.alive) return;
  mg.alive = false;
  mg.timers.forEach(id=>{ clearTimeout(id); clearInterval(id); });
  if(mg.raf) cancelAnimationFrame(mg.raf);
  ui.mg.classList.add('hidden'); ui.mg.innerHTML='';
  const sc = mg.score; mg = null;
  if(quit && sc<=0){ bip(440,.06); render(); return; }   // smuttede uden point — ingen belønning
  S.stats.mood = Math.min(100, S.stats.mood + Math.min(35, 8+sc*2));
  S.stats.energy = Math.max(0, S.stats.energy-10);
  gainXP(4+Math.min(12,sc));
  S.coins = (S.coins||0) + sc;
  jingle();
  busyAnim(SPR.dance,'bounce',3000,'dance');
  say('SCORE: '+sc+' \u00b7 +'+sc+'\u2726');
  save(); render();
}

/* 1 · SCRAP JUMP — endless runner: hop over scraps, 3 liv, stigende fart */
function runnerGame(){
  const st = mgOpen('SCRAP JUMP','TAP TO JUMP OVER THE SCRAPS','♥♥♥');
  st.className = 'mg-run';
  st.innerHTML = `<div class="mg-ground"></div><div id="mg-runner"></div>`;
  const pet = document.getElementById('mg-runner');
  const a = ANIM.walk;
  if(a && ensureSheet('walk').loaded){
    pet.style.backgroundImage = `url(${A}anim/sheets/walk.png)`;
    pet.style.backgroundSize = `${a.frames*100}% 100%`;
    let f = 0;
    mg.timers.push(setInterval(()=>{ f=(f+1)%a.frames; pet.style.backgroundPosition = `${(f/(a.frames-1))*100}% 0`; }, 1000/a.fps));
  }else{
    pet.style.backgroundImage = `url(${SPR.walk})`;
    pet.style.backgroundSize = 'contain'; pet.style.backgroundRepeat='no-repeat'; pet.style.backgroundPosition='center';
  }
  let lives = 3, y = 0, vy = 0, obstacles = [], speed = 3.4, inv = 0, spawnIn = 1400;
  const RX = 36, RW = 88, OW = 46;
  let last = performance.now();
  st.onpointerdown = ()=>{ if(mg && mg.alive && y<=0){ vy = 13.2; bip(700,.05); } };
  const step = (now)=>{
    if(!mg || !mg.alive) return;
    const dt = Math.min(40, now-last)/16.7; last = now;
    if(y>0 || vy>0){ y += vy*dt; vy -= 0.62*dt; if(y<=0){ y=0; vy=0; } }
    pet.style.transform = `translateY(${-y}px)`;
    if(inv>0){ inv -= dt*16.7; pet.classList.toggle('hit', Math.floor(now/90)%2===0); if(inv<=0) pet.classList.remove('hit'); }
    spawnIn -= dt*16.7;
    if(spawnIn<=0){
      spawnIn = 800 + Math.random()*900;
      const o = document.createElement('div'); o.className='mg-runscrap'; o.innerHTML=SCRAP_SVG;
      const w = st.clientWidth; o.style.left = w+'px'; st.appendChild(o);
      obstacles.push({el:o, x:w, counted:false});
    }
    speed += 0.0006*dt*16.7;   // rolig fartstigning
    for(const o of obstacles){
      o.x -= speed*dt;
      o.el.style.left = o.x+'px';
      if(!o.counted && o.x+OW < RX){ o.counted = true; mgScore(mg.score+1); bip(1150,.04); }
      if(o.x < -70){ o.el.remove(); continue; }
      if(inv<=0 && o.x < RX+RW-20 && o.x+OW > RX+20 && y < 32){
        inv = 900; lives--; mgInfo('♥'.repeat(Math.max(0,lives))); sadbip();
        o.el.remove(); o.x = -999;
        if(lives<=0){ mgFinish(false); return; }
      }
    }
    obstacles = obstacles.filter(o=>o.x>-70);
    mg.raf = requestAnimationFrame(step);
  };
  mg.raf = requestAnimationFrame(step);
}

/* 2 · MASCOT SAYS — husk og gentag den blinkende rækkefølge */
function simonGame(){
  const st = mgOpen('MASCOT SAYS','WATCH THE ORDER — REPEAT IT','RND 1');
  st.className = 'mg-simon';
  const GLYPHS = ['✦','☾','♥','★'], TONES = [523,659,784,988];
  st.innerHTML = GLYPHS.map((g,i)=>`<button class="mg-pad" data-i="${i}">${g}</button>`).join('');
  const pads = [...st.querySelectorAll('.mg-pad')];
  let seq = [], pos = 0, accepting = false, round = 0;
  const flash = (i, d=320)=>{
    pads[i].classList.add('lit'); bip(TONES[i], Math.min(.22, d/1000*.8));
    mg.timers.push(setTimeout(()=>pads[i].classList.remove('lit'), d));
  };
  const playback = ()=>{
    accepting = false; mgInfo('RND '+(round+1));
    const gap = Math.max(340, 620-round*35);
    seq.forEach((v,k)=> mg.timers.push(setTimeout(()=>flash(v), 700+k*gap)));
    mg.timers.push(setTimeout(()=>{ accepting = true; pos = 0; }, 700+seq.length*gap));
  };
  const next = ()=>{ seq.push(Math.floor(Math.random()*4)); playback(); };
  pads.forEach(p=> p.onpointerdown = ()=>{
    if(!accepting || !mg || !mg.alive) return;
    const i = +p.dataset.i; flash(i, 200);
    if(i === seq[pos]){
      pos++;
      if(pos === seq.length){ round++; mgScore(round); accepting = false; mg.timers.push(setTimeout(next, 900)); }
    }else{
      accepting = false; sadbip();
      pads[seq[pos]].classList.add('lit');           // vis hvad der var rigtigt
      mg.timers.push(setTimeout(()=>mgFinish(false), 1000));
    }
  });
  mg.timers.push(setTimeout(next, 1600));
}

/* 3 · TAP 'EM — whack-a-mole: ram mumierne, undgå scraps, 25 sek. */
function whackGame(){
  const st = mgOpen("TAP 'EM",'TAP MASCOTS ✦ AVOID SCRAPS','25');
  st.className = 'mg-whack';
  st.innerHTML = Array.from({length:9}, (_,i)=>`<div class="mg-hole" data-i="${i}"></div>`).join('');
  const holes = [...st.querySelectorAll('.mg-hole')];
  let t = 25, pace = 950;
  mg.timers.push(setInterval(()=>{
    if(!mg || !mg.alive) return;
    t--; mgInfo(t);
    if(t<=0) mgFinish(false);
  }, 1000));
  const pop = ()=>{
    if(!mg || !mg.alive) return;
    const free = holes.filter(h=>!h.firstChild);
    if(free.length){
      const h = free[Math.floor(Math.random()*free.length)];
      const isM = Math.random() < 0.7;
      const d = document.createElement('div');
      d.className = 'mg-mole' + (isM ? '' : ' scrap');
      d.innerHTML = isM ? `<img src="${SPR.happy}" alt="">` : SCRAP_SVG;
      h.appendChild(d);
      const ttl = setTimeout(()=>d.remove(), Math.max(560, pace+180));
      mg.timers.push(ttl);
      d.onpointerdown = (e)=>{
        e.stopPropagation(); clearTimeout(ttl);
        if(isM){ mgScore(mg.score+1); bip(1200,.05); } else { mgScore(mg.score-2); sadbip(); }
        d.classList.add('pop');
        mg.timers.push(setTimeout(()=>d.remove(), 130));
      };
    }
    pace = Math.max(470, pace-13);
    mg.timers.push(setTimeout(pop, pace*(0.7+Math.random()*0.6)));
  };
  mg.timers.push(setTimeout(pop, 1600));
}

/* ---------- modal ---------- */
function openModal(title, node){
  ui.modalTitle.textContent = title;
  ui.modalBody.innerHTML='';
  ui.modalBody.appendChild(node);
  ui.modal.classList.remove('hidden');
}
function closeModal(){ ui.modal.classList.add('hidden'); }

function openSave(){
  const wrap = document.createElement('div');
  const code = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
  wrap.innerHTML = `<p style="font-size:10px;letter-spacing:.15em;margin-bottom:6px">COPY THIS CODE TO MOVE YOUR MASCOT — OR PASTE A CODE AND PRESS LOAD</p>
  <textarea id="savecode">${code}</textarea>`;
  const row = document.createElement('div');
  row.style.cssText='display:flex;gap:8px;margin-top:8px';
  const loadB = document.createElement('button'); loadB.className='act'; loadB.textContent='LOAD'; loadB.style.flex='1';
  loadB.onclick=()=>{
    try{
      const v = JSON.parse(decodeURIComponent(escape(atob(document.getElementById('savecode').value.trim()))));
      if(v && v.stats){ S=migrate(v); save(); closeModal(); render(); jingle(); say('WELCOME BACK'); }
    }catch(e){ sadbip(); alert('INVALID CODE'); }
  };
  const stB = document.createElement('button'); stB.className='act'; stB.textContent='STICKERS'; stB.style.flex='1';
  stB.onclick=()=>{ closeModal(); openStickers(); };
  row.append(loadB, stB); wrap.appendChild(row);
  openModal('Archive', wrap);
}
function openStickers(){
  const g = document.createElement('div'); g.className='sticker-grid';
  STICKERS.forEach(s=>{
    const d = document.createElement('div');
    d.className = 'sticker'+(S.stickers.includes(s.id)?' owned':'');
    d.textContent = S.stickers.includes(s.id)? s.name : 'LVL '+s.lvl;
    g.appendChild(d);
  });
  openModal('Sticker Vault', g);
}

/* ---------- vandring + zzz ---------- */
function wanderLoop(){
  walkTimer = setInterval(()=>{
    if(busy || sleeping() || S.stage!=='alive' || Math.random()<0.55) return;
    if(Math.random()<0.25){ busyAnim(SPR.sit, '', 6000, 'sit'); return; }
    const goRight = Math.random()<0.5;
    const target = goRight? (58+Math.random()*16) : (26+Math.random()*16);
    if(ANIM.walk){ playAnim('walk', true); ui.petAnim.classList.toggle('flip', !goRight); } else setPet(SPR.walk, 'walking'+(goRight?'':' flip'));
    ui.petWrap.style.left = target+'%';
    busy = true;
    setTimeout(()=>{ busy=false; stopAnim(); render(); }, 1350);
  }, 6000);
  zzzTimer = setInterval(()=>{
    if(!sleeping()) return;
    const z = document.createElement('div');
    z.className='zzz'; z.textContent='z';
    const r = ui.petWrap.getBoundingClientRect(), sr = ui.screen.getBoundingClientRect();
    z.style.left = (r.right-sr.left-20)+'px'; z.style.top=(r.top-sr.top+10)+'px';
    ui.fx.appendChild(z); setTimeout(()=>z.remove(), 2700);
  }, 1400);
}


/* ---------- SMOKE-quest: RE-UP (gadescene) ---------- */
let ss = null;
function ssHint(t){ const e = document.getElementById('ss-hint'); if(e) e.textContent = t; }
function ssCoins(){ const e = document.getElementById('ss-coins'); if(e) e.textContent = '✦ '+S.coins; render(); }
function ssWalkTo(pctLeft, cb){
  if(!ss || ss.walking) return;
  ss.walking = true;
  const w = document.getElementById('ss-walker');
  const goRight = pctLeft > ss.pos;
  w.classList.toggle('flip', !goRight);
  const a = ANIM.walk;
  if(a && ensureSheet('walk').loaded){
    w.style.backgroundImage = `url(${A}anim/sheets/walk.png)`;
    w.style.backgroundSize = `${a.frames*100}% 100%`;
    ss.walkFrames = setInterval(()=>{ ss.f=((ss.f||0)+1)%a.frames; w.style.backgroundPosition = `${(ss.f/(a.frames-1))*100}% 0`; }, 1000/a.fps);
  }else{
    w.style.backgroundImage = `url(${SPR.walk})`; w.style.backgroundSize='contain';
  }
  w.style.left = pctLeft+'%';
  setTimeout(()=>{
    if(!ss) return;
    clearInterval(ss.walkFrames);
    ss.pos = pctLeft; ss.walking = false;
    cb();
  }, 2300);
}
function ssClose(){
  if(ss){ clearInterval(ss.walkFrames); ss.timers?.forEach(clearTimeout); }
  ss = null;
  document.getElementById('smokescene')?.remove();
  render();
}
function startSmoke(){
  if(guard()) return;
  const now = Date.now();
  if(now < S.chillUntil){ say('ALREADY CHILL…'); return; }
  const scene = document.createElement('div');
  scene.id = 'smokescene';
  scene.innerHTML =
    `<div class="mg-hud"><span id="ss-coins">✦ ${S.coins}</span><span class="mg-title">RE-UP</span>`+
    `<span class="mg-right"><button id="mg-exit" aria-label="exit">✕</button></span></div>`+
    `<div class="ss-hint" id="ss-hint"></div>`+
    `<div class="ss-street"></div>`+
    `<div class="ss-shop" id="ss-shop" style="left:5%"><div class="sign">Sense Archives</div><div class="sub">PAPER + TIPS −5✦</div><div class="door"></div></div>`+
    `<div class="ss-shop hiddenshop" id="ss-cbd" style="left:50%;transform:translateX(-50%)"><div class="sign">CBDanmark</div><div class="sub">LEGAL BUD −15✦</div><div class="door"></div></div>`+
    `<div class="ss-shop" id="ss-plug" style="right:5%"><div class="sign">The Plug</div><div class="sub">BUD −10✦</div><div class="door"></div></div>`+
    `<div id="ss-walker" style="left:44%"></div>`;
  ui.screen.appendChild(scene);
  ss = {pos:44, walking:false, police:null, timers:[]};
  document.getElementById('mg-exit').onpointerdown = (e)=>{ e.stopPropagation(); ssClose(); };
  const shopEl = document.getElementById('ss-shop');
  const plugEl = document.getElementById('ss-plug');
  const cbdEl  = document.getElementById('ss-cbd');
  const sync = ()=>{
    shopEl.classList.toggle('done', S.stash.paper);
    plugEl.classList.toggle('done', S.stash.bud);
    cbdEl.classList.toggle('done', S.stash.bud);
    if(S.stash.paper && S.stash.bud) ssHint('YOU GOT IT ALL — ROLL UP');
    else if(!S.stash.paper) ssHint('1 · BUY PAPER + TIPS AT SENSE ARCHIVES');
    else ssHint('2 · GET BUD FROM THE PLUG');
    if(S.stash.paper && S.stash.bud){ ss.timers.push(setTimeout(rollUp, 800)); }
  };
  const rollUp = ()=>{
    if(!ss) return;
    ssWalkTo(44, ()=>{
      ssHint('ROLLING…');
      const w = document.getElementById('ss-walker');
      clearInterval(ss.walkFrames);
      w.style.backgroundImage = `url(${SPR.sit})`; w.style.backgroundSize='contain'; w.style.backgroundPosition='center';
      // roegringe
      for(let i=0;i<7;i++){
        ss.timers.push(setTimeout(()=>{
          if(!ss) return;
          const r = document.createElement('div'); r.className='ss-smokefx';
          const wr = w.getBoundingClientRect(), sr = ui.screen.getBoundingClientRect();
          r.style.left = (wr.left-sr.left+wr.width*0.62)+'px';
          r.style.top = (wr.top-sr.top+8)+'px';
          document.getElementById('smokescene').appendChild(r);
          r.animate([{transform:'translate(0,0) scale(.5)',opacity:.8},{transform:`translate(${12+Math.random()*20}px,-70px) scale(${1.4+Math.random()}) `,opacity:0}],{duration:1900,easing:'ease-out'});
          ss.timers.push(setTimeout(()=>r.remove(), 1900));
          bip(200+i*30,.04);
        }, 600+i*420));
      }
      ss.timers.push(setTimeout(()=>{
        if(!ss) return;
        S.stash.paper = false; S.stash.bud = false;
        S.chillUntil = Date.now() + 4*3600000;
        S.smoked = (S.smoked||0)+1;
        S.stats.mood = Math.min(100, S.stats.mood+35);
        gainXP(6);
        save();
        ssClose();
        jingle();
        busyAnim(SPR.sit,'',3200,'sit');
        say('CHILL MODE · 4H · MUNCHIES INCOMING', 3600);
      }, 4200));
    });
  };
  shopEl.onpointerdown = ()=>{
    if(!ss || ss.walking || S.stash.paper) return;
    ssWalkTo(9, ()=>{
      if(S.coins < 5){ ssHint('NOT ENOUGH ✦ — PLAY MINIGAMES TO EARN'); sadbip(); return; }
      S.coins -= 5; S.stash.paper = true; save(); jingle(); ssCoins(); sync();
    });
  };
  plugEl.onpointerdown = ()=>{
    if(!ss || ss.walking || S.stash.bud || plugEl.classList.contains('busted')) return;
    if(!S.stash.paper){ ssHint('PAPER FIRST — HIT THE SA SHOP'); return; }
    ssWalkTo(72, ()=>{
      if(ss.police === null) ss.police = Math.random() < 0.35;
      if(ss.police){
        const p = document.createElement('div'); p.className='ss-police'; p.textContent='POLICE!';
        document.getElementById('smokescene').appendChild(p);
        sadbip(); sadbip();
        plugEl.classList.add('busted');
        cbdEl.classList.remove('hiddenshop');
        ssHint('PLUG GOT BUSTED — GO LEGAL AT CBDANMARK');
        ss.timers.push(setTimeout(()=>p.remove(), 2600));
        return;
      }
      if(S.coins < 10){ ssHint('NOT ENOUGH ✦ — BUD COSTS 10'); sadbip(); return; }
      S.coins -= 10; S.stash.bud = true; save(); jingle(); ssCoins(); sync();
    });
  };
  cbdEl.onpointerdown = ()=>{
    if(!ss || ss.walking || S.stash.bud || cbdEl.classList.contains('hiddenshop')) return;
    ssWalkTo(41, ()=>{
      if(S.coins < 15){ ssHint('NOT ENOUGH ✦ — LEGAL BUD COSTS 15'); sadbip(); return; }
      S.coins -= 15; S.stash.bud = true; save(); jingle(); ssCoins(); sync();
    });
  };
  bip(880,.06);
  sync();
}

/* ---------- graffiti-slideshow (officielle SA-motiver) ---------- */
const GRAFFITI = ['g_sa','g_spray','g_1312','g_flag','g_rrr','g_vitruv'];
const GRAF_POS = [
  {l:'4%',  t:'5%',  w:'46%', r:-6},
  {l:'50%', t:'9%',  w:'44%', r:4},
  {l:'8%',  t:'34%', w:'58%', r:-3},
  {l:'44%', t:'30%', w:'50%', r:5},
  {l:'2%',  t:'12%', w:'52%', r:3},
  {l:'48%', t:'38%', w:'46%', r:-5},
];
let grafIdx = 0, grafLayer = 0;
function grafTick(){
  const layers = [document.getElementById('graf-a'), document.getElementById('graf-b')];
  const show = layers[grafLayer], hide = layers[1-grafLayer];
  const p = GRAF_POS[grafIdx % GRAF_POS.length];
  show.style.left = p.l; show.style.top = p.t; show.style.width = p.w;
  show.style.aspectRatio = '1'; show.style.transform = `rotate(${p.r}deg)`;
  show.style.backgroundImage = `url(${A}graffiti/${GRAFFITI[grafIdx % GRAFFITI.length]}.png)`;
  show.classList.add('on');
  hide.classList.remove('on');
  grafIdx++; grafLayer = 1 - grafLayer;
}

/* ---------- klæk ---------- */
function eggTap(){
  if(S.stage!=='egg') return;
  bip(700,.05);
  ui.pet.animate([{transform:'rotate(-4deg)'},{transform:'rotate(4deg)'},{transform:'rotate(0)'}],{duration:260});
  S.eggTaps = (S.eggTaps||0)+1;
  if(S.eggTaps>=3){
    S.stage='alive'; jingle();
    busyAnim(SPR.cheer,'bounce',3600,'hatch');
    say('HELLO, FRIEND', 3600);
    gainXP(1); save(); render();
  }
}

/* ---------- tick ---------- */
let wasAsleep = false;
function tick(){
  simulateOffline(); // brug faktisk forløbet tid — baggrunds-throttling må ikke æde sovetimer
  const asleepNow = sleeping();
  if(wasAsleep && !asleepNow && S.stage==='alive'){
    busyAnim(SPR.wave,'',2600,'wave'); say("I'M UP! NEED FOOD & LOVE", 3600);
  }
  wasAsleep = asleepNow;
  save(); render();
}

/* ---------- init ---------- */
function init(){
  ui = {
    pet: document.getElementById('pet'),
    petAnim: document.getElementById('pet-anim'),
    petWrap: document.getElementById('pet-wrap'),
    screen: document.getElementById('screen'),
    props: document.getElementById('props'),
    fx: document.getElementById('fx'),
    sky: document.getElementById('sky'),
    night: document.getElementById('night-overlay'),
    speech: document.getElementById('speech'),
    level: document.getElementById('hud-level'),
    mg: document.getElementById('minigame'),
    modal: document.getElementById('modal'),
    modalTitle: document.getElementById('modal-title'),
    modalBody: document.getElementById('modal-body'),
    medBtn: document.getElementById('btn-med'),
    soundBtn: document.getElementById('btn-sound'),
    coins: document.getElementById('hud-coins'),
    go: document.getElementById('gameover'),
    smokeBtn: document.getElementById('btn-smoke'),
  };
  fetch(A+'anim/sheets/meta.json').then(r=>r.json()).then(m=>{ ANIM=m; preloadSheets(); }).catch(()=>{});
  S = load() || freshState();
  simulateOffline();
  wasAsleep = sleeping();

  // stjernehimmel
  let stars='';
  for(let i=0;i<26;i++){
    stars += `<circle cx="${Math.random()*100}" cy="${Math.random()*60}" r="${.3+Math.random()*.7}" fill="#FFF"/>`;
  }
  ui.sky.innerHTML = `<svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">${stars}</svg>`;

  // marcherende mumier
  const track = document.getElementById('march-track');
  let imgs='';
  for(let i=0;i<24;i++) imgs += `<img src="${SPR.walk}" alt="">`;
  track.innerHTML = imgs+imgs;

  document.getElementById('btn-feed').onclick = openFeed;
  document.getElementById('btn-play').onclick = startGame;
  document.getElementById('btn-clean').onclick = doCleanAll;
  document.getElementById('btn-sleep').onclick = toggleLights;
  document.getElementById('btn-med').onclick = giveMeds;
  document.getElementById('btn-sound').onclick = ()=>{ S.sound=!S.sound; save(); render(); bip(880,.06); };
  document.getElementById('btn-save').onclick = openSave;
  document.getElementById('modal-close').onclick = closeModal;
  ui.smokeBtn.onclick = startSmoke;
  ui.go.onpointerdown = ()=>{
    S = freshState(); save(); wasAsleep = false;
    stopAnim(); ssClose(); render(); say('TAP THE WRAP…', 4200); bip(700,.06);
  };
  GRAFFITI.forEach(g=>{ const im = new Image(); im.src = `${A}graffiti/${g}.png`; });
  grafTick(); setInterval(grafTick, 11000);
  let pokes = [];
  ui.pet.onpointerdown = ()=>{
    if(S.stage==='dead') return;
    if(S.stage==='egg'){ eggTap(); return; }
    if(busy||sleeping()) return;
    const now = Date.now();
    pokes = pokes.filter(t=> now-t < 8000); pokes.push(now);
    if(pokes.length > 4 && now >= (S.chillUntil||0)){
      pokes = [];
      sadbip();
      S.stats.mood = Math.max(0, S.stats.mood-3);
      busyAnim(SPR.angry, '', 2600, 'angry');
      say('STOP POKING!');
      save(); return;
    }
    bip(980,.04);
    if(Math.random()<0.5) busyAnim(SPR.love, '', 2600, 'love');
    else busyAnim(SPR.lookup, '', 1500);
  };
  document.addEventListener('visibilitychange', ()=>{
    if(document.hidden) save();
    else { simulateOffline(); render(); }
  });
  window.addEventListener('pagehide', save);

  wanderLoop();
  tickTimer = setInterval(tick, 15000);
  render();
  if(S.stage==='egg') say('TAP THE WRAP…', 4200);
  else if(!sleeping()){ busyAnim(SPR.wave,'',2600,'wave'); say('WELCOME BACK'); }
  setInterval(hintLoop, 12000);

  if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
}
document.addEventListener('DOMContentLoaded', init);
