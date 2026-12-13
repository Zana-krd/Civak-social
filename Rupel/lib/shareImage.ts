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
const BG = '#f3f4f6'; // same grey as the logo file's own background, so the logo sits on it without a box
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
  const topSafe = story ? 230 : 60; // stories: stay clear of the app's own top and bottom bars
  const botSafe = story ? 250 : 50;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  // logo (real file, only cropped to the wordmark, never altered); small, in the footer
  let logo: HTMLImageElement | null = null;
  try { logo = await loadImage('/icons/icon-512.png'); } catch { logo = null; }
  // the post's picture decides how much room the words get
  let pic: HTMLImageElement | null = null;
  if (o.image) {
    try { pic = await loadImage(o.image, true); } catch { pic = null; }
  }

  const rtl = o.rtl;
  const cx = 60, cw = W - 120, pad = 54, inner = cw - pad * 2;
  const avR = 48;
  const footerH = 150;
  const areaTop = topSafe;
  const areaH = H - botSafe - topSafe; // card + footer must fit in here
  const maxCardH = areaH - footerH;
  const headerH = pad + avR * 2 + 44;

  // 1) measure: words first, then the picture in what is left
  const hasText = !!o.text.trim();
  let lines: string[] = [];
  let size = 0;
  let lh = 0;
  if (hasText) {
    const maxBox = pic ? (story ? 300 : 230) : maxCardH - headerH - pad;
    size = pic ? 52 : 70;
    for (; size >= 34; size -= 2) {
      ctx.font = `500 ${size}px ${o.font}`;
      lines = wrap(ctx, o.text, inner);
      if (lines.length * size * 1.45 <= maxBox) break;
    }
    lh = size * 1.45;
    const maxLines = Math.max(1, Math.floor(maxBox / lh));
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…';
    }
  }
  const textH = hasText ? lines.length * lh + (pic ? 30 : 0) : 0;
  let pw = 0, ph = 0;
  if (pic) {
    const availH = Math.max(160, maxCardH - headerH - textH - pad);
    const sc = Math.min(inner / pic.width, availH / pic.height); // the whole picture, never cropped
    pw = pic.width * sc;
    ph = pic.height * sc;
  }
  const contentH = headerH + textH + ph + pad;
  const cardH = Math.min(maxCardH, Math.max(contentH, maxCardH * 0.5));
  const groupY = areaTop + (areaH - (cardH + footerH)) / 2;
  const cy = groupY;
  const cb = cy + cardH;

  // 2) draw: white post card
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, cx, cy, cw, cardH, 48);
  ctx.fill();
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 2;
  ctx.stroke();

  const left = cx + pad;
  const right = cx + cw - pad;
  const ax = rtl ? right : left;

  // header: avatar initial + name + handle, language chip on the other side
  const avCx = rtl ? right - avR : left + avR;
  const avCy = cy + pad + avR;
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(avCx, avCy, avR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#92400e';
  ctx.font = `700 46px ${o.font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'ltr';
  const initial = (Array.from(o.name.trim())[0] || '?').toUpperCase();
  ctx.fillText(initial, avCx, avCy + 2);

  const nameX = rtl ? avCx - avR - 24 : avCx + avR + 24;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = rtl ? 'right' : 'left';
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.fillStyle = INK;
  ctx.font = `700 40px ${o.font}`;
  ctx.fillText(o.name.slice(0, 28), nameX, avCy - 6);
  ctx.fillStyle = MUTED;
  ctx.font = `400 32px ${o.font}`;
  ctx.direction = 'ltr';
  ctx.fillText(o.handle.slice(0, 32), nameX, avCy + 38);

  if (o.lang) {
    ctx.font = `500 28px ${o.font}`;
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    const tw = ctx.measureText(o.lang).width;
    const chW = tw + 40;
    const chH = 52;
    const chX = rtl ? left : right - chW;
    const chY = avCy - chH / 2;
    ctx.fillStyle = '#e5e7eb';
    roundRect(ctx, chX, chY, chW, chH, 26);
    ctx.fill();
    ctx.fillStyle = '#374151';
    ctx.textBaseline = 'middle';
    ctx.fillText(o.lang, chX + 20, chY + chH / 2 + 1);
    ctx.textBaseline = 'alphabetic';
  }

  let y = cy + headerH;
  if (hasText) {
    ctx.fillStyle = INK;
    ctx.font = `500 ${size}px ${o.font}`;
    ctx.direction = rtl ? 'rtl' : 'ltr';
    ctx.textAlign = rtl ? 'right' : 'left';
    lines.forEach((ln, i) => ctx.fillText(ln, ax, y + size + i * lh));
    y += textH;
  }
  if (pic) {
    const dx = cx + pad + (inner - pw) / 2;
    ctx.save();
    roundRect(ctx, dx, y, pw, ph, 28);
    ctx.clip();
    ctx.drawImage(pic, dx, y, pw, ph);
    ctx.restore();
  }

  // footer: small logo and the post link
  const fy = cb + footerH / 2;
  if (logo) {
    const sx = 60, sy = 165, sw = 392, sh = 185;
    const dw = 170;
    const dh = Math.round((sh / sw) * dw);
    const lx = rtl ? W - 70 - dw : 70;
    ctx.drawImage(logo, sx, sy, sw, sh, lx, fy - dh / 2, dw, dh);
  }
  ctx.fillStyle = ORANGE;
  ctx.direction = 'ltr';
  ctx.textBaseline = 'middle';
  ctx.textAlign = rtl ? 'left' : 'right';
  ctx.font = `700 36px ${o.font}`;
  ctx.fillText(o.footer || 'rupel.app', rtl ? 70 : W - 70, fy + 2);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/png');
  });
}
