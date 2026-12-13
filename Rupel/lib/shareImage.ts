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
  avatar?: string; // the author's profile picture
  badge?: boolean; // verified / official / founder: draws the same gold seal as the app
  date?: string; // when it was posted, already formatted
};

// The gold verified seal of the app (same shape as PcVerifiedIcon in app/page.tsx), 24x24 units
const SEAL_D = 'M12.00 2.40 L12.25 2.44 L12.50 2.54 L12.73 2.71 L12.95 2.92 L13.17 3.15 L13.36 3.39 L13.56 3.61 L13.74 3.80 L13.94 3.94 L14.14 4.02 L14.35 4.05 L14.59 4.02 L14.85 3.96 L15.13 3.86 L15.42 3.75 L15.72 3.65 L16.01 3.59 L16.30 3.56 L16.56 3.59 L16.80 3.69 L17.00 3.84 L17.16 4.06 L17.28 4.32 L17.37 4.61 L17.44 4.92 L17.49 5.22 L17.54 5.51 L17.61 5.77 L17.71 5.99 L17.84 6.16 L18.01 6.29 L18.23 6.39 L18.49 6.46 L18.78 6.51 L19.08 6.56 L19.39 6.63 L19.68 6.72 L19.94 6.84 L20.16 7.00 L20.31 7.20 L20.41 7.44 L20.44 7.70 L20.41 7.99 L20.35 8.28 L20.25 8.58 L20.14 8.87 L20.04 9.15 L19.98 9.41 L19.95 9.65 L19.98 9.86 L20.06 10.06 L20.20 10.26 L20.39 10.44 L20.61 10.64 L20.85 10.83 L21.08 11.05 L21.29 11.27 L21.46 11.50 L21.56 11.75 L21.60 12.00 L21.56 12.25 L21.46 12.50 L21.29 12.73 L21.08 12.95 L20.85 13.17 L20.61 13.36 L20.39 13.56 L20.20 13.74 L20.06 13.94 L19.98 14.14 L19.95 14.35 L19.98 14.59 L20.04 14.85 L20.14 15.13 L20.25 15.42 L20.35 15.72 L20.41 16.01 L20.44 16.30 L20.41 16.56 L20.31 16.80 L20.16 17.00 L19.94 17.16 L19.68 17.28 L19.39 17.37 L19.08 17.44 L18.78 17.49 L18.49 17.54 L18.23 17.61 L18.01 17.71 L17.84 17.84 L17.71 18.01 L17.61 18.23 L17.54 18.49 L17.49 18.78 L17.44 19.08 L17.37 19.39 L17.28 19.68 L17.16 19.94 L17.00 20.16 L16.80 20.31 L16.56 20.41 L16.30 20.44 L16.01 20.41 L15.72 20.35 L15.42 20.25 L15.13 20.14 L14.85 20.04 L14.59 19.98 L14.35 19.95 L14.14 19.98 L13.94 20.06 L13.74 20.20 L13.56 20.39 L13.36 20.61 L13.17 20.85 L12.95 21.08 L12.73 21.29 L12.50 21.46 L12.25 21.56 L12.00 21.60 L11.75 21.56 L11.50 21.46 L11.27 21.29 L11.05 21.08 L10.83 20.85 L10.64 20.61 L10.44 20.39 L10.26 20.20 L10.06 20.06 L9.86 19.98 L9.65 19.95 L9.41 19.98 L9.15 20.04 L8.87 20.14 L8.58 20.25 L8.28 20.35 L7.99 20.41 L7.70 20.44 L7.44 20.41 L7.20 20.31 L7.00 20.16 L6.84 19.94 L6.72 19.68 L6.63 19.39 L6.56 19.08 L6.51 18.78 L6.46 18.49 L6.39 18.23 L6.29 18.01 L6.16 17.84 L5.99 17.71 L5.77 17.61 L5.51 17.54 L5.22 17.49 L4.92 17.44 L4.61 17.37 L4.32 17.28 L4.06 17.16 L3.84 17.00 L3.69 16.80 L3.59 16.56 L3.56 16.30 L3.59 16.01 L3.65 15.72 L3.75 15.42 L3.86 15.13 L3.96 14.85 L4.02 14.59 L4.05 14.35 L4.02 14.14 L3.94 13.94 L3.80 13.74 L3.61 13.56 L3.39 13.36 L3.15 13.17 L2.92 12.95 L2.71 12.73 L2.54 12.50 L2.44 12.25 L2.40 12.00 L2.44 11.75 L2.54 11.50 L2.71 11.27 L2.92 11.05 L3.15 10.83 L3.39 10.64 L3.61 10.44 L3.80 10.26 L3.94 10.06 L4.02 9.86 L4.05 9.65 L4.02 9.41 L3.96 9.15 L3.86 8.87 L3.75 8.58 L3.65 8.28 L3.59 7.99 L3.56 7.70 L3.59 7.44 L3.69 7.20 L3.84 7.00 L4.06 6.84 L4.32 6.72 L4.61 6.63 L4.92 6.56 L5.22 6.51 L5.51 6.46 L5.77 6.39 L5.99 6.29 L6.16 6.16 L6.29 5.99 L6.39 5.77 L6.46 5.51 L6.51 5.22 L6.56 4.92 L6.63 4.61 L6.72 4.32 L6.84 4.06 L7.00 3.84 L7.20 3.69 L7.44 3.59 L7.70 3.56 L7.99 3.59 L8.28 3.65 L8.58 3.75 L8.87 3.86 L9.15 3.96 L9.41 4.02 L9.65 4.05 L9.86 4.02 L10.06 3.94 L10.26 3.80 L10.44 3.61 L10.64 3.39 L10.83 3.15 L11.05 2.92 L11.27 2.71 L11.50 2.54 L11.75 2.44Z';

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

  let av: HTMLImageElement | null = null;
  if (o.avatar) {
    try { av = await loadImage(o.avatar, true); } catch { av = null; }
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
  if (av) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(avCx, avCy, avR, 0, Math.PI * 2);
    ctx.clip();
    const sc = Math.max((avR * 2) / av.width, (avR * 2) / av.height);
    ctx.drawImage(av, avCx - (av.width * sc) / 2, avCy - (av.height * sc) / 2, av.width * sc, av.height * sc);
    ctx.restore();
  } else {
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
  }

  const nameX = rtl ? avCx - avR - 24 : avCx + avR + 24;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = rtl ? 'right' : 'left';
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.fillStyle = INK;
  ctx.font = `700 40px ${o.font}`;
  const nm = o.name.slice(0, 28);
  ctx.fillText(nm, nameX, avCy - 6);
  if (o.badge) {
    const nw = ctx.measureText(nm).width;
    const bs = 40;
    const bx = rtl ? nameX - nw - 10 - bs : nameX + nw + 10;
    const by = avCy - 6 - 32;
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(bs / 24, bs / 24);
    const g = ctx.createLinearGradient(0, 0, 24, 24);
    g.addColorStop(0, '#FCD34D');
    g.addColorStop(1, '#F59E0B');
    ctx.fillStyle = g;
    ctx.fill(new Path2D(SEAL_D));
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(new Path2D('M7.6 12.4l3 3 5.8-6.2'));
    ctx.restore();
  }
  ctx.fillStyle = MUTED;
  ctx.font = `400 30px ${o.font}`;
  ctx.direction = 'ltr';
  ctx.textAlign = rtl ? 'right' : 'left';
  ctx.fillText((o.handle + (o.date ? '  ·  ' + o.date : '')).slice(0, 60), nameX, avCy + 38);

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
