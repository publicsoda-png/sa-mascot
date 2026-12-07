import { COLOR } from './tokens';
import { FONT_FAMILY } from './styles';

/** ARCHIVE LOG — dagskort som PNG (sort/hvidt, brandlinje, dato, BOND, én linje fra hjernen). */
export interface LogCard { brand: string; title: string; date: string; dayLabel: string; bond: string; line: string; figure: string | null }

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => res(im); im.onerror = () => res(null);
    im.src = src;
  });
}

function meander(ctx: CanvasRenderingContext2D, y: number, w: number, flip: boolean) {
  ctx.save();
  ctx.strokeStyle = COLOR.paper; ctx.lineWidth = 4;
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
  ctx.fillStyle = COLOR.ink; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = COLOR.paper; ctx.lineWidth = 3; ctx.strokeRect(40, 40, W - 80, H - 80);
  meander(ctx, 60, W, false); meander(ctx, H - 92, W, true);
  try { await (document as any).fonts?.load(`64px "${FONT_FAMILY}"`); } catch { /* reserve-font */ }
  ctx.fillStyle = COLOR.paper; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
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
      ctx.drawImage(im, x, y, s, s);
    }
  }
  // Tankeboble med dagens linje
  const text = card.line;
  ctx.font = 'bold 44px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  (ctx as any).letterSpacing = '4px';
  const tw = Math.min(W - 200, ctx.measureText(text).width + 90);
  const bx = (W - tw) / 2, by = 1030, bh = 110;
  ctx.lineWidth = 5; ctx.fillStyle = COLOR.ink; ctx.strokeStyle = COLOR.paper;
  ctx.beginPath(); (ctx as any).roundRect ? (ctx as any).roundRect(bx, by, tw, bh, 55) : ctx.rect(bx, by, tw, bh); ctx.fill(); ctx.stroke();
  for (const [r, dy] of [[16, -34], [10, -64]] as const) { ctx.beginPath(); ctx.arc(W / 2, by + dy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = COLOR.paper;
  ctx.fillText(text, W / 2, by + 72, W - 260);
  ctx.font = '300 24px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  (ctx as any).letterSpacing = '8px';
  ctx.fillText('SENSEARCHIVES.COM', W / 2, H - 130);
  return c;
}
