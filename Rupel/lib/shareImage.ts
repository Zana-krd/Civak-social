// Draws a post as a PNG card in the browser (canvas), so Arabic-script text is shaped by the browser's own engine.
// Uses the real logo file (/icons/icon-512.png, the Rûpel wordmark) and never alters it.
// Two sizes: 'feed' (1080x1350, 4:5) and 'story' (1080x1920, 9:16). The card itself carries no Arabic-script labels:
// only the post's own words can be in Arabic script.

export type PostImageOptions = {
  text: string;
  name: string;
  handle: string;
  rtl: boolean;
  font: string;
  footer?: string;
  image?: string; // the post's picture, drawn big under the text when it can be loaded
  lang?: string; // small chip in the corner, e.g. "Kurmancî" or "Soranî"
  format?: 'feed' | 'story';
};

const W = 1080;
const PAD = 90;
const BG = '#f3f4f6';
const INK = '#111827';
const MUTED = '#6b7280';
const ORANGE = '#b2540a';

function loadImage(src: string, cors = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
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

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function makePostImage(o: PostImageOptions): Promise<Blob> {
  const story = o.format === 'story';
  const H = story ? 1920 : 1350;
  // Stories: keep clear of the app's own top and bottom bars
  const T = story ? 190 : 0;
  const B = story ? 220 : 0;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  // logo: crop the wordmark out of the 512px icon without changing its proportions
  const logoY = T + 70;
  let logoH = 0;
  try {
    const logo = await loadImage('/icons/icon-512.png');
    const sx = 60, sy = 165, sw = 392, sh = 185;
    const dw = 330;
    const dh = Math.round((sh / sw) * dw);
    logoH = dh;
    ctx.drawImage(logo, sx, sy, sw, sh, o.rtl ? W - PAD - dw : PAD, logoY, dw, dh);
  } catch {
    // no logo available: leave the space empty rather than draw a substitute
  }

  // language chip on the opposite corner from the logo
  if (o.lang) {
    ctx.font = `500 30px ${o.font}`;
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    const tw = ctx.measureText(o.lang).width;
    const cw = tw + 44;
    const ch = 56;
    const cx = o.rtl ? PAD : W - PAD - cw;
    const cy = logoY + Math.max(0, Math.round(((logoH || 160) - ch) / 2));
    ctx.fillStyle = '#e5e7eb';
    roundRect(ctx, cx, cy, cw, ch, 28);
    ctx.fill();
    ctx.fillStyle = '#374151';
    ctx.textBaseline = 'middle';
    ctx.fillText(o.lang, cx + 22, cy + ch / 2 + 1);
  }

  const x = o.rtl ? W - PAD : PAD;
  const maxW = W - PAD * 2;
  ctx.textBaseline = 'alphabetic';
  ctx.direction = o.rtl ? 'rtl' : 'ltr';
  ctx.textAlign = o.rtl ? 'right' : 'left';

  // author
  const authorY = T + 330;
  ctx.fillStyle = INK;
  ctx.font = `700 40px ${o.font}`;
  ctx.fillText(o.name.slice(0, 40), x, authorY);
  ctx.fillStyle = MUTED;
  ctx.font = `400 32px ${o.font}`;
  ctx.direction = 'ltr';
  ctx.textAlign = o.rtl ? 'right' : 'left';
  ctx.fillText(o.handle.slice(0, 40), x, authorY + 48);
  ctx.direction = o.rtl ? 'rtl' : 'ltr';

  const top = authorY + 120;
  const bottom = H - B - 190;

  // the post's picture (if any) is loaded first: it decides how much room the words get
  let pic: HTMLImageElement | null = null;
  if (o.image) {
    try {
      pic = await loadImage(o.image, true);
    } catch {
      pic = null; // not reachable or not allowed to be drawn: fall back to a words-only card
    }
  }

  const hasText = !!o.text.trim();
  let textBottom = top;
  if (hasText) {
    // with a picture: words at a modest size, at most 5 lines; without: the biggest size that fits
    const maxBox = pic ? (story ? 330 : 260) : bottom - top;
    const startSize = pic ? 54 : 66;
    let size = startSize;
    let lines: string[] = [];
    for (; size >= 34; size -= 2) {
      ctx.font = `500 ${size}px ${o.font}`;
      lines = wrap(ctx, o.text, maxW);
      if (lines.length * size * 1.45 <= maxBox) break;
    }
    const lh = size * 1.45;
    const maxLines = Math.max(1, Math.floor(maxBox / lh));
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…';
    }
    ctx.fillStyle = INK;
    ctx.font = `500 ${size}px ${o.font}`;
    ctx.direction = o.rtl ? 'rtl' : 'ltr';
    ctx.textAlign = o.rtl ? 'right' : 'left';
    lines.forEach((ln, i) => ctx.fillText(ln, x, top + size + i * lh));
    textBottom = top + lines.length * lh + 10;
  }

  if (pic) {
    const gy = hasText ? textBottom + 24 : top;
    const gh = Math.max(200, bottom - gy);
    ctx.save();
    roundRect(ctx, PAD, gy, maxW, gh, 28);
    ctx.clip();
    // "cover": fill the frame, crop the overflow, never stretch
    const s = Math.max(maxW / pic.width, gh / pic.height);
    const dw = pic.width * s;
    const dh = pic.height * s;
    ctx.drawImage(pic, PAD + (maxW - dw) / 2, gy + (gh - dh) / 2, dw, dh);
    ctx.restore();
  }

  // footer
  ctx.fillStyle = '#d1d5db';
  ctx.fillRect(PAD, H - B - 140, W - PAD * 2, 2);
  ctx.fillStyle = ORANGE;
  ctx.direction = 'ltr';
  ctx.textAlign = 'center';
  ctx.font = `700 40px ${o.font}`;
  ctx.fillText(o.footer || 'rupel.app', W / 2, H - B - 70);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/png');
  });
}
