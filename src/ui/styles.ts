import { COLOR, DUR, EASE } from './tokens';

/** Meander (græsk labyrint) — SA-brandmotiv, må laves i kode. Aldrig zigzag. */
export const MEANDER_SVG = `<svg xmlns='http://www.w3.org/2000/svg' width='16' height='14' viewBox='0 0 16 14'><path d='M0 12 V2 H14 V12 H6 V7 H10' stroke='${COLOR.paper}' stroke-width='2' fill='none'/></svg>`;
/** Firtakket sparkle — SA-brandmotiv, må laves i kode. */
export const SPARK_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1 L14.2 9.8 L23 12 L14.2 14.2 L12 23 L9.8 14.2 L1 12 L9.8 9.8 Z" fill="${COLOR.paper}"/></svg>`;

export const FONT_FAMILY = 'SA Blackletter';

export const CSS = `
:host{all:initial;display:block;position:relative;color:${COLOR.paper};background:${COLOR.ink};
  font-family:'Arial Narrow','Helvetica Neue',Arial,sans-serif;-webkit-tap-highlight-color:transparent;
  --line:2px;--dur-fast:${DUR.fast}ms;--dur:${DUR.base}ms;--dur-slow:${DUR.slow}ms;--ease:${EASE.out};--ease-io:${EASE.inOut};
  container-type:inline-size}
*{box-sizing:border-box;margin:0;padding:0}
button{font-family:inherit;color:inherit}
button:focus-visible,[tabindex]:focus-visible{outline:2px solid ${COLOR.paper};outline-offset:2px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.hidden{display:none!important}
.brandline,.monogram{font-family:'${FONT_FAMILY}',serif;font-weight:normal}

/* ---------- FULL ---------- */
.device{width:100%;max-width:440px;margin:0 auto;display:flex;flex-direction:column;position:relative;
  border-left:1px solid ${COLOR.paper};border-right:1px solid ${COLOR.paper};background:${COLOR.ink};min-height:100%}
:host([data-wide]) .device{margin:24px auto}
.meander{height:14px;flex:0 0 auto;background-repeat:repeat-x;background-size:16px 14px;border-bottom:1px solid ${COLOR.paper}}
.meander.flip{transform:scaleY(-1);border-bottom:none;border-top:1px solid ${COLOR.paper}}
.mast{text-align:center;padding:10px 12px 8px;position:relative}
.chip{position:absolute;top:10px;font-weight:bold;font-size:11px;letter-spacing:.08em;border:1px solid ${COLOR.paper};padding:2px 6px;
  background:none;cursor:pointer;font-variant-numeric:tabular-nums}
.chip.l{left:12px}.chip.r{right:12px}
.mast .brandline{font-size:clamp(14px,4.6cqi,21px);letter-spacing:.28em;padding:0 64px;white-space:nowrap}
.product{font-weight:900;font-size:clamp(34px,11cqi,52px);letter-spacing:.02em;line-height:.95;font-stretch:condensed}
.subline{font-weight:300;font-size:clamp(9px,2.8cqi,13px);letter-spacing:.28em;margin-top:3px}

.screen{flex:1 1 auto;min-height:250px;height:min(56cqi,330px);position:relative;overflow:hidden;
  border-top:1px solid ${COLOR.paper};border-bottom:1px solid ${COLOR.paper};
  background-image:repeating-linear-gradient(0deg,rgba(255,255,255,.045) 0 1px,transparent 1px 34px),repeating-linear-gradient(90deg,rgba(255,255,255,.045) 0 1px,transparent 1px 34px)}
.graffiti{position:absolute;inset:0;pointer-events:none}
.graf{position:absolute;background-repeat:no-repeat;background-size:contain;background-position:center;opacity:0;transition:opacity 2.4s ease}
.graf.on{opacity:.12}
.sky{position:absolute;inset:0;opacity:0;transition:opacity 1s}
.sky.on{opacity:1}
.night{position:absolute;inset:0;background:rgba(0,0,0,.55);transition:opacity .8s;pointer-events:none;opacity:0}
.night.on{opacity:1}
.petwrap{position:absolute;left:50%;bottom:6%;width:min(58%,240px);aspect-ratio:1;transform:translateX(-50%);
  transition:left 1.2s var(--ease-io);z-index:2;cursor:pointer;touch-action:manipulation}
.reduced .petwrap{transition:none}
.props,.fx{position:absolute;inset:0;pointer-events:none;z-index:3}
.scrap{position:absolute;width:46px;height:34px;pointer-events:auto;cursor:pointer;background:none;border:none;padding:0}
.scrap svg{width:100%;height:100%}
.sparkle{position:absolute;width:22px;height:22px;animation:pop .9s ease-out forwards}
@keyframes pop{0%{transform:scale(0) rotate(0)}45%{transform:scale(1.15) rotate(18deg)}100%{transform:scale(0) rotate(40deg);opacity:0}}
.zzz{position:absolute;font-weight:900;font-size:20px;animation:zfloat 2.6s linear forwards}
@keyframes zfloat{0%{transform:translate(0,0) scale(.6);opacity:0}25%{opacity:1}100%{transform:translate(26px,-64px) scale(1.25);opacity:0}}
.reduced .sparkle,.reduced .zzz{animation-duration:.01s}

/* Tankeboble: små cirkler op til en sky — aldrig en taleboble med spids mod en mund */
.think{position:absolute;z-index:6;left:50%;top:5%;transform:translateX(-50%);max-width:88%;pointer-events:auto;
  display:flex;flex-direction:column;align-items:center;transition:opacity var(--dur) var(--ease);cursor:default}
.think.off{opacity:0;pointer-events:none}
.cloud{border:var(--line) solid ${COLOR.paper};border-radius:22px;background:${COLOR.ink};padding:7px 14px;
  display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;text-align:center}
.cloud .t{font-weight:bold;font-size:13px;letter-spacing:.1em;line-height:1.25}
.cloud .ic{display:inline-flex;gap:5px}
.ico{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;font-size:14px;font-weight:900;line-height:1}
.ico.word{border:1px solid ${COLOR.paper};border-radius:9px;font-size:8px;letter-spacing:.1em;padding:0 5px;min-width:0}
.ico svg{width:15px;height:15px}
.dots{display:flex;flex-direction:column;align-items:center;gap:2px;margin-top:3px}
.dots i{display:block;border:var(--line) solid ${COLOR.paper};border-radius:50%;background:${COLOR.ink}}
.dots i:nth-child(1){width:10px;height:10px}.dots i:nth-child(2){width:6px;height:6px}
.think.nav .cloud{cursor:pointer}
.emote{position:absolute;z-index:5;font-weight:900;font-size:22px;pointer-events:none;transform:translate(-50%,0);animation:emote 1.8s var(--ease) forwards}
.emote svg{width:22px;height:22px}
@keyframes emote{0%{opacity:0;transform:translate(-50%,8px) scale(.6)}15%{opacity:1;transform:translate(-50%,0) scale(1.1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-14px)}}
.reduced .emote{animation:emote-calm 1.8s linear forwards}
@keyframes emote-calm{0%,90%{opacity:1}100%{opacity:0}}

.overlay{position:absolute;inset:0;z-index:20;background:rgba(0,0,0,.82);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:16px;cursor:pointer;border:none;width:100%}
.overlay b{font-size:30px;font-weight:900;letter-spacing:.15em}
.overlay span{font-size:11px;letter-spacing:.25em}
.overlay .tap{margin-top:14px;border:1px solid ${COLOR.paper};padding:6px 12px}

.stats{flex:0 0 auto;display:grid;grid-template-columns:repeat(5,1fr);gap:8px;padding:10px 12px 6px}
.stat .label{display:block;font-size:9px;font-weight:bold;letter-spacing:.14em;margin-bottom:3px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:clip}
.bar{height:14px;border:1px solid ${COLOR.paper};position:relative;background:repeating-linear-gradient(90deg,transparent 0 18%,rgba(255,255,255,.28) 18% 20%)}
.fill{position:absolute;inset:1px auto 1px 1px;background:${COLOR.paper};width:50%;transition:width .5s ease}
.stat.low .fill{animation:blinkbar .8s steps(2) infinite}
.reduced .stat.low .fill{animation:none;opacity:.6}
.stat.low .label::after{content:' !'}
@keyframes blinkbar{50%{opacity:.25}}

.actions{flex:0 0 auto;display:grid;grid-template-columns:repeat(5,1fr);gap:8px;padding:6px 12px 10px}
.act{background:${COLOR.ink};border:var(--line) solid ${COLOR.paper};font-weight:900;font-size:11px;letter-spacing:.12em;
  padding:10px 2px 9px;cursor:pointer;text-transform:uppercase;min-height:44px;white-space:nowrap;overflow:hidden}
.act:active,.act.on{background:${COLOR.paper};color:${COLOR.ink}}
.act:disabled{opacity:.35;pointer-events:none}
.tool{position:absolute;z-index:5;bottom:10px;background:${COLOR.ink};border:var(--line) solid ${COLOR.paper};font-weight:900;font-size:11px;
  letter-spacing:.16em;padding:7px 12px;cursor:pointer;min-height:36px}
.tool.run{right:10px;transform:rotate(-4deg)}
.tool.log{left:10px}
.tool:active{background:${COLOR.paper};color:${COLOR.ink}}

.strip{flex:0 0 auto;border-top:1px solid ${COLOR.paper}}
.march{height:34px;overflow:hidden;position:relative;border-bottom:1px solid ${COLOR.paper}}
.march-track{position:absolute;top:2px;left:0;height:30px;display:flex;gap:18px;animation:march 26s linear infinite;width:max-content}
.reduced .march-track{animation:none}
@keyframes march{from{transform:translateX(0)}to{transform:translateX(-50%)}}
.march-track img{height:30px;width:30px;object-fit:contain}
.legal{display:flex;justify-content:center;align-items:center;gap:7px;flex-wrap:wrap;font-size:9px;letter-spacing:.2em;font-weight:300;padding:6px 8px}
.legal .dot{opacity:.5}
.link{background:none;border:none;font:inherit;letter-spacing:inherit;text-decoration:underline;cursor:pointer;padding:4px 0}

/* Modal (inde i rummet) */
.modal{position:absolute;inset:0;background:rgba(0,0,0,.72);z-index:50;display:flex;justify-content:center;align-items:center;padding:16px}
.box{background:${COLOR.ink};border:var(--line) solid ${COLOR.paper};width:100%;max-width:380px;max-height:100%;overflow:auto;padding:16px;text-align:center}
.box h2{font-size:16px;font-weight:900;letter-spacing:.24em;margin-bottom:12px}
.box .body{margin-bottom:14px}
.box p{font-size:10px;letter-spacing:.15em;line-height:1.5;margin-bottom:8px}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.food{border:1px solid ${COLOR.paper};padding:12px 4px;cursor:pointer;background:none;font-weight:900;font-size:11px;letter-spacing:.1em;min-height:56px}
.food small{display:block;font-weight:300;font-size:9px;margin-top:4px;letter-spacing:.1em}
.food:active{background:${COLOR.paper};color:${COLOR.ink}}
.stickers{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:8px}
.sticker{border:1px dashed ${COLOR.paper};aspect-ratio:1;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:3px;
  font-size:8px;font-weight:bold;letter-spacing:.06em;opacity:.35;padding:3px;text-align:center;overflow:hidden}
.sticker.owned{border-style:solid;opacity:1}
.sticker img{width:74%;height:58%;object-fit:contain}
.sec{font-size:9px;letter-spacing:.22em;margin:12px 0 2px;text-align:left;opacity:.6}
textarea{width:100%;background:${COLOR.ink};color:${COLOR.paper};border:1px solid ${COLOR.paper};font-family:monospace;font-size:10px;padding:6px;height:70px}
.row{display:flex;gap:8px;margin-top:8px}.row>*{flex:1}
.logimg{width:100%;border:1px solid ${COLOR.paper};display:block;margin-bottom:8px;aspect-ratio:4/5;background:${COLOR.ink}}

/* Minispil */
.mg{position:absolute;inset:0;background:${COLOR.ink};z-index:10}
.mg-hud{position:absolute;top:6px;left:0;right:0;display:flex;justify-content:space-between;align-items:center;padding:0 12px;font-weight:900;font-size:13px;letter-spacing:.15em;z-index:2}
.mg-title{flex:1;text-align:center;font-size:11px}
.mg-right{display:flex;gap:10px;align-items:center;min-width:64px;justify-content:flex-end}
.mg-info{font-variant-numeric:tabular-nums}
.mg-exit{background:none;border:2px solid ${COLOR.paper};min-width:36px;height:30px;font-size:10px;font-weight:900;letter-spacing:.1em;cursor:pointer;padding:0 6px}
.mg-stage{position:absolute;inset:42px 0 0 0;touch-action:manipulation}
.mg-splash{position:absolute;inset:0;display:flex;flex-direction:column;gap:10px;align-items:center;justify-content:center;background:${COLOR.ink};z-index:3;animation:mgsplash 1.5s forwards;pointer-events:none;text-align:center;padding:12px}
.mg-splash b{font-size:20px;letter-spacing:.3em}.mg-splash span{font-size:10px;letter-spacing:.2em}
@keyframes mgsplash{0%,78%{opacity:1}100%{opacity:0;visibility:hidden}}
.mg-ground{position:absolute;left:8px;right:8px;bottom:56px;border-bottom:2px solid ${COLOR.paper}}
.mg-runner{position:absolute;left:36px;bottom:58px;width:88px;height:88px;will-change:transform}
.mg-runner.hit{opacity:.25}
.mg-runscrap{position:absolute;bottom:58px;width:46px;height:34px;will-change:left}
.mg-runscrap svg{width:100%;height:100%}
.mg-simon{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:12px;padding:18px}
.mg-pad{background:${COLOR.ink};border:2px solid ${COLOR.paper};font-size:30px;font-weight:900;cursor:pointer;transition:background .07s,color .07s}
.mg-pad svg{width:34px;height:34px}
.mg-pad.lit{background:${COLOR.paper};color:${COLOR.ink}}
.mg-pad.lit svg path{fill:${COLOR.ink}}
.mg-whack{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:16px;align-content:center;max-width:330px;margin:0 auto}
.mg-hole{position:relative;aspect-ratio:1;border:2px solid ${COLOR.paper};border-radius:50%;overflow:hidden}
.mg-mole{position:absolute;inset:8%;cursor:pointer;animation:molepop .12s;background:none;border:none;padding:0}
.mg-mole img,.mg-mole svg{width:100%;height:100%;object-fit:contain;pointer-events:none}
.mg-mole.pop{transform:scale(1.3);opacity:0;transition:transform .12s,opacity .12s}
@keyframes molepop{from{transform:translateY(45%) scale(.6)}to{transform:none}}

/* SUPPLY RUN */
.run-scene{position:absolute;inset:0;background:${COLOR.ink};z-index:12}
.street{position:absolute;left:0;right:0;bottom:54px;border-bottom:2px solid ${COLOR.paper}}
.shop{position:absolute;bottom:56px;width:min(30%,104px);height:100px;border:2px solid ${COLOR.paper};display:flex;flex-direction:column;align-items:center;
  padding:6px 3px 0;cursor:pointer;background:${COLOR.ink};text-align:center}
.shop .sign{font-size:12px;font-weight:900;letter-spacing:.1em;line-height:1.1}
.shop .sign.brandline{font-size:12px;letter-spacing:.04em;font-weight:normal}
.shop .sub{font-size:8px;letter-spacing:.1em;margin-top:4px}
.shop .door{position:absolute;bottom:0;width:30px;height:38px;border:2px solid ${COLOR.paper};border-bottom:none}
.shop.done{opacity:.45}
.home{position:absolute;bottom:56px;left:50%;transform:translateX(-50%);font-size:9px;letter-spacing:.2em;border:1px solid ${COLOR.paper};padding:3px 6px;opacity:.6}
.walker{position:absolute;bottom:58px;width:84px;height:84px;z-index:2;transition:left 2.2s linear;transform:translateX(-50%)}
.reduced .walker{transition-duration:.3s}
.hint{position:absolute;top:44px;left:8px;right:8px;text-align:center;font-size:10px;letter-spacing:.18em;line-height:1.5}

/* ---------- MINI ---------- */
.mini{display:flex;gap:12px;align-items:center;border:1px solid ${COLOR.paper};padding:10px 12px;background:${COLOR.ink};min-height:96px}
.mini .fig{width:76px;height:76px;flex:0 0 76px}
.mini .info{flex:1;min-width:0}
.mini .info .brandline{font-size:11px;letter-spacing:.24em;display:block;margin-bottom:2px}
.mini .name{font-weight:900;font-size:20px;letter-spacing:.04em}
.mini .mood{font-size:9px;letter-spacing:.2em;margin-top:3px}
.mini .open{border:var(--line) solid ${COLOR.paper};background:${COLOR.ink};font-weight:900;font-size:11px;letter-spacing:.16em;padding:10px 12px;cursor:pointer;min-height:44px}
.mini .open:active{background:${COLOR.paper};color:${COLOR.ink}}

/* ---------- PEEK ---------- */
.peek{width:100%;aspect-ratio:1;max-width:280px;margin:0 auto;position:relative}
`;
