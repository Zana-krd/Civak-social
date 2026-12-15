// Download of a post picture: the picture is always saved WITH the Rûpel mark (no unmarked option).
// The mark is a thin band under the picture (it never covers the picture, so an artist's signature stays visible):
// the real logo file (/icons/icon-512.png, only cropped to the wordmark, never altered) and the post link.
const BG = '#f3f4f6'; // same grey as the logo file's own background, so the logo sits on it without a box
const ORANGE = '#b2540a';
const MAX_SIDE = 2400;

function loadImage(src: string, cors = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = src;
  });
}

export async function makeMarkedImage(src: string, link: string, font: string): Promise<Blob> {
  const [pic, logo] = await Promise.all([loadImage(src, true), loadImage('/icons/icon-512.png')]);
  const k = Math.min(1, MAX_SIDE / Math.max(pic.naturalWidth, pic.naturalHeight));
  const w = Math.max(1, Math.round(pic.naturalWidth * k));
  const h = Math.max(1, Math.round(pic.naturalHeight * k));
  const band = Math.max(56, Math.round(w * 0.12));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h + band;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(pic, 0, 0, w, h);
  ctx.fillStyle = BG;
  ctx.fillRect(0, h, w, band);
  // wordmark part of the real logo file
  const sx = 60, sy = 165, sw = 392, sh = 185;
  const dh = Math.round(band * 0.6);
  const dw = Math.round((sw / sh) * dh);
  const m = Math.round(band * 0.3);
  ctx.drawImage(logo, sx, sy, sw, sh, m, h + (band - dh) / 2, dw, dh);
  ctx.fillStyle = ORANGE;
  ctx.direction = 'ltr';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(band * 0.3)}px ${font}`;
  ctx.fillText(link, w - m, h + band / 2 + 1);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/jpeg', 0.92);
  });
}
