// Download of a post picture: the picture is always saved WITH the Rûpel mark (no unmarked option).
// Two parts, both made from the real logo file (/icons/icon-512.png, only cropped to the wordmark, never altered):
//  1) a thin band under the picture with the logo and the site address (it never covers the picture),
//  2) one small, faint logo at a random place on the edges (top / left / right) so that cutting off the band does not remove it.
// The bottom of the picture stays free because an artist's signature is usually there.
const BG = '#f3f4f6'; // same grey as the logo file's own background, so the logo sits on it without a box
const ORANGE = '#b2540a';
const MAX_SIDE = 2400;
const SX = 60, SY = 165, SW = 392, SH = 185; // wordmark part of the logo file

function loadImage(src: string, cors = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = src;
  });
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export async function makeMarkedImage(src: string, text: string, font: string): Promise<Blob> {
  const [pic, logo] = await Promise.all([loadImage(src, true), loadImage('/icons/icon-512.png')]);
  const k = Math.min(1, MAX_SIDE / Math.max(pic.naturalWidth, pic.naturalHeight));
  const w = Math.max(1, Math.round(pic.naturalWidth * k));
  const h = Math.max(1, Math.round(pic.naturalHeight * k));
  const band = Math.max(40, Math.round(w * 0.075));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h + band;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(pic, 0, 0, w, h);

  // small faint logo on a random place at the edges
  {
    const dh = Math.max(14, Math.round(h * rnd(0.04, 0.05)));
    const dw = Math.round((SW / SH) * dh);
    const pd = Math.round(dh * 0.2);
    const bw = dw + pd * 2;
    const bh = dh + pd * 2;
    const m = Math.round(w * 0.02);
    const side = ['top', 'top', 'left', 'right'][Math.floor(Math.random() * 4)];
    let px: number;
    let py: number;
    if (side === 'top') { px = rnd(m, Math.max(m, w - bw - m)); py = m; }
    else if (side === 'left') { px = m; py = rnd(m, Math.max(m, h * 0.82 - bh)); }
    else { px = Math.max(m, w - bw - m); py = rnd(m, Math.max(m, h * 0.82 - bh)); }
    px = Math.round(px);
    py = Math.round(py);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = BG;
    ctx.beginPath();
    if ((ctx as any).roundRect) (ctx as any).roundRect(px, py, bw, bh, pd);
    else ctx.rect(px, py, bw, bh);
    ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.drawImage(logo, SX, SY, SW, SH, px + pd, py + pd, dw, dh);
    ctx.restore();
  }

  // thin band: logo + site address
  ctx.fillStyle = BG;
  ctx.fillRect(0, h, w, band);
  const dh = Math.round(band * 0.6);
  const dw = Math.round((SW / SH) * dh);
  const m = Math.round(band * 0.4);
  ctx.drawImage(logo, SX, SY, SW, SH, m, h + (band - dh) / 2, dw, dh);
  ctx.fillStyle = ORANGE;
  ctx.direction = 'ltr';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(band * 0.36)}px ${font}`;
  ctx.fillText(text, w - m, h + band / 2 + 1);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/jpeg', 0.92);
  });
}
