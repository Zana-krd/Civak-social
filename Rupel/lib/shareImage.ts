// Draws a post as a PNG card in the browser (canvas), so Arabic-script text is shaped by the browser's own engine.
// Uses the real logo file (/icons/icon-512.png, the Rûpel wordmark) and never alters it.

export type PostImageOptions = {
  text: string;
  name: string;
  handle: string;
  rtl: boolean;
  font: string;
  footer?: string;
};

const W = 1080;
const H = 1350;
const PAD = 90;
const BG = '#f3f4f6';
const INK = '#111827';
const MUTED = '#6b7280';
const ORANGE = '#b2540a';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('logo'));
    img.src = src;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const para of text.split(/\n/)) {
    if (!para.trim()) { lines.push(''); continue; }
    let line = '';
    for (const word of para.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(test).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

export async function makePostImage(o: PostImageOptions): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  // logo: crop the wordmark out of the 512px icon without changing its proportions
  try {
    const logo = await loadImage('/icons/icon-512.png');
    const sx = 60, sy = 165, sw = 392, sh = 185;
    const dw = 330;
    const dh = Math.round((sh / sw) * dw);
    ctx.drawImage(logo, sx, sy, sw, sh, o.rtl ? W - PAD - dw : PAD, 70, dw, dh);
  } catch {
    // no logo available: leave the space empty rather than draw a substitute
  }

  const x = o.rtl ? W - PAD : PAD;
  const maxW = W - PAD * 2;
  ctx.direction = o.rtl ? 'rtl' : 'ltr';
  ctx.textAlign = o.rtl ? 'right' : 'left';
  ctx.textBaseline = 'alphabetic';

  // author
  ctx.fillStyle = INK;
  ctx.font = `700 40px ${o.font}`;
  ctx.fillText(o.name.slice(0, 40), x, 330);
  ctx.fillStyle = MUTED;
  ctx.font = `400 32px ${o.font}`;
  ctx.direction = 'ltr';
  ctx.textAlign = o.rtl ? 'right' : 'left';
  ctx.fillText(o.handle.slice(0, 40), x, 378);
  ctx.direction = o.rtl ? 'rtl' : 'ltr';

  // body: the biggest font size that fits the box
  const top = 450;
  const bottom = H - 190;
  let size = 66;
  let lines: string[] = [];
  for (; size >= 34; size -= 2) {
    ctx.font = `500 ${size}px ${o.font}`;
    lines = wrap(ctx, o.text, maxW);
    if (lines.length * size * 1.45 <= bottom - top) break;
  }
  const lh = size * 1.45;
  const maxLines = Math.max(1, Math.floor((bottom - top) / lh));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…';
  }
  ctx.fillStyle = INK;
  ctx.font = `500 ${size}px ${o.font}`;
  lines.forEach((ln, i) => ctx.fillText(ln, x, top + size + i * lh));

  // footer
  ctx.fillStyle = '#d1d5db';
  ctx.fillRect(PAD, H - 140, W - PAD * 2, 2);
  ctx.fillStyle = ORANGE;
  ctx.direction = 'ltr';
  ctx.textAlign = 'center';
  ctx.font = `700 40px ${o.font}`;
  ctx.fillText(o.footer || 'rupel.app', W / 2, H - 70);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/png');
  });
}
