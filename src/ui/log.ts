import { COLOR } from './tokens';
import { FONT_FAMILY } from './styles';

/** ARCHIVE LOG — dagskort som PNG (sort/hvidt, brandlinje, dato, BOND, én linje fra hjernen). */
export interface LogCard {
  brand: string; title: string; date: string; dayLabel: string; bond: string; line: string; figure: string | null;
  /** Kontrakt 1.1: segl for kortets level (kun romertal — aldrig medlemsnummer, ordre eller konto-id). */
  seal?: { numeral: string; ring: number } | null;
  /** standard · edition (READING ROOM+) · inverted (THE VAULT). */
  layout?: 'standard' | 'edition' | 'inverted';
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => res(im); im.onerror = () => res(null);
    im.src = src;
  });
}

function meander(ctx: CanvasRenderingContext2D, y: number, w: number, flip: boolean, fg: string = COLOR.paper) {
  ctx.save();
  ctx.strokeStyle = fg; ctx.lineWidth = 4;
  for (let x = 0; x < w; x += 32) {
    ctx.beginPath();
    const s = (v: number) => (flip ? y + 28 - v : y + v);
    ctx.moveTo(x, s(24)); ctx.lineTo(x, s(4)); ctx.lineTo(x + 28, s(4)); ctx.lineTo(x + 28, s(24)); ctx.lineTo(x + 12, s(24)); ctx.lineTo(x + 12, s(14)); ctx.lineTo(x + 20, s(14));
    ctx.stroke();
  }
  ctx.restore();
}

export async function renderLog(card: LogCard): Promise<HTMLCanvasElement> {
  const W = 1080, H = 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  const inv = card.layout === 'inverted';
  const BG = inv ? COLOR.paper : COLOR.ink, FG = inv ? COLOR.ink : COLOR.paper;
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = FG; ctx.lineWidth = 3; ctx.strokeRect(40, 40, W - 80, H - 80);
  if (card.layout === 'edition' || inv) { ctx.lineWidth = 1.5; ctx.strokeRect(54, 54, W - 108, H - 108); }
  meander(ctx, 60, W, false, FG); meander(ctx, H - 92, W, true, FG);
  try { await (document as any).fonts?.load(`64px "${FONT_FAMILY}"`); } catch { /* reserve-font */ }
  ctx.fillStyle = FG; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = `64px "${FONT_FAMILY}", serif`;
  (ctx as any).letterSpacing = '14px';
  ctx.fillText(card.brand, W / 2, 190);
  ctx.font = '900 96px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  (ctx as any).letterSpacing = '4px';
  ctx.fillText(card.title, W / 2, 300);
  ctx.font = '300 32px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  (ctx as any).letterSpacing = '10px';
  ctx.fillText(`${card.date} · ${card.dayLabel} · ${card.bond}`, W / 2, 360);
  if (card.figure) {
    const im = await loadImg(card.figure);
    if (im) {
      const s = 560, x = (W - s) / 2, y = 400;
      if (inv) {
        // Figuren er hvid kontur på transparent; på det hvide kort lægges den på en sort plade, så den aldrig ændres.
        ctx.fillStyle = COLOR.ink; ctx.fillRect(x - 10, y - 10, s + 20, s + 20); ctx.fillStyle = FG;
      }
      ctx.drawImage(im, x, y, s, s);
    }
  }
  // Tankeboble med dagens linje
  const text = card.line;
  ctx.font = 'bold 44px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  (ctx as any).letterSpacing = '4px';
  const tw = Math.min(W - 200, ctx.measureText(text).width + 90);
  const bx = (W - tw) / 2, by = 1030, bh = 110;
  ctx.lineWidth = 5; ctx.fillStyle = BG; ctx.strokeStyle = FG;
  ctx.beginPath(); (ctx as any).roundRect ? (ctx as any).roundRect(bx, by, tw, bh, 55) : ctx.rect(bx, by, tw, bh); ctx.fill(); ctx.stroke();
  for (const [r, dy] of [[16, -34], [10, -64]] as const) { ctx.beginPath(); ctx.arc(W / 2, by + dy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = FG;
  ctx.fillText(text, W / 2, by + 72, W - 260);
  if (card.seal) drawSeal(ctx, W - 140, H - 152, 46, card.seal, FG, BG);
  ctx.font = '300 24px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  (ctx as any).letterSpacing = '8px';
  ctx.fillText('SENSEARCHIVES.COM', W / 2, H - 130);
  return c;
}

/** Segl: romertal i keyline-cirkel med meander-ring (samme geometri som sealSVG). */
function drawSeal(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, seal: { numeral: string; ring: number }, fg: string, bg: string) {
  ctx.save();
  const k = R / 48;
  ctx.fillStyle = bg; ctx.strokeStyle = fg; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 48 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, 36 * k, 0, Math.PI * 2); ctx.stroke();
  const steps = Math.round(28 * Math.max(0, Math.min(1, seal.ring)));
  if (steps) {
    const da = (Math.PI * 2) / 28, a0 = -Math.PI / 2, r1 = 40 * k, r2 = 46 * k;
    const P = (r: number, a: number): [number, number] => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    ctx.beginPath(); ctx.moveTo(...P(r1, a0));
    for (let i = 0; i < steps; i++) { const a = a0 + i * da; for (const [r, an] of [[r2, a], [r2, a + da / 2], [r1, a + da / 2], [r1, a + da]] as const) ctx.lineTo(...P(r, an)); }
    ctx.stroke();
  }
  ctx.fillStyle = fg; ctx.textAlign = 'center';
  ctx.font = `900 ${Math.round(30 * k)}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
  (ctx as any).letterSpacing = '2px';
  ctx.fillText(seal.numeral, cx, cy + 10 * k);
  ctx.restore();
}
