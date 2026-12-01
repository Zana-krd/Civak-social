#!/usr/bin/env python3
"""Rupel image cropper for profile cover and avatar.
  - After you pick a photo, a window opens: drag the photo to choose the part you want, zoom with the
    slider (or pinch with two fingers), then Save. What you see in the frame is what gets uploaded.
  - Cover frame is 3:1 and the profile cover now uses the same 3:1 shape, so it looks the same on every screen.
  - Avatar frame is square with a round mask.
  - The photo is cropped and compressed in the browser (JPEG, max 1500 px wide cover / 512 px avatar),
    so uploads are fast and iPhone/iPad photos always display.

Usage (project folder that contains app/):
    python3 install_crop.py            install
    python3 install_crop.py --undo     restore the backup
Then:  python3 install_light_mode.py --regen     and     npx tsc --noEmit

All-or-nothing: if any anchor is not found exactly once, NOTHING is changed.
"""
import pathlib
import shutil
import sys

DICT_KU = """    cropZoom: 'Nêzîk bike',
    cropHint: 'Wêneyê bikişîne da ku cih bigire, û bi slider an du tilî mezin bike.',
"""
DICT_SO = """    cropZoom: 'گەورەکردن',
    cropHint: 'وێنەکە ڕابکێشە بۆ شوێنگرتن، و بە سلایدەر یان دوو پەنجە گەورەی بکە.',
"""

COMPONENT = r'''// ---- Image cropper (cover / avatar) --------------------------------------------------------------
type PcCropProps = {
  file: File;
  aspect: number;
  outW: number;
  round?: boolean;
  title: string;
  saveLabel: string;
  cancelLabel: string;
  zoomLabel: string;
  hint: string;
  onCancel: () => void;
  onDone: (f: File) => void;
};

function PcCropModal({ file, aspect, outW, round, title, saveLabel, cancelLabel, zoomLabel, hint, onCancel, onDone }: PcCropProps) {
  const [src, setSrc] = useState('');
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [fw, setFw] = useState(300);
  const [zoom, setZoom] = useState(1);
  const [ctr, setCtr] = useState({ x: 0.5, y: 0.5 });
  const [err, setErr] = useState('');
  const frameRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const dragStart = useRef<{ px: number; py: number; cx: number; cy: number } | null>(null);
  const lastDist = useRef(0);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => setFw(el.clientWidth || 300);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fh = fw / aspect;
  const minScale = nat ? Math.max(fw / nat.w, fh / nat.h) : 1;
  const scale = minScale * zoom;
  const iw = nat ? nat.w * scale : fw;
  const ih = nat ? nat.h * scale : fh;
  const clampC = (cx: number, cy: number) => {
    const hx = fw / 2 / iw;
    const hy = fh / 2 / ih;
    return {
      x: Math.min(1 - hx, Math.max(hx, cx)),
      y: Math.min(1 - hy, Math.max(hy, cy)),
    };
  };
  const eff = clampC(ctr.x, ctr.y);
  const left = fw / 2 - eff.x * iw;
  const top = fh / 2 - eff.y * ih;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 1) {
      dragStart.current = { px: e.clientX, py: e.clientY, cx: eff.x, cy: eff.y };
    } else if (pts.current.size === 2) {
      const [a, b] = Array.from(pts.current.values());
      lastDist.current = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size >= 2) {
      const [a, b] = Array.from(pts.current.values());
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastDist.current > 0 && d > 0) {
        const ratio = d / lastDist.current;
        setZoom((z) => Math.min(4, Math.max(1, z * ratio)));
      }
      lastDist.current = d;
      return;
    }
    const s = dragStart.current;
    if (!s || !nat) return;
    const next = clampC(s.cx - (e.clientX - s.px) / iw, s.cy - (e.clientY - s.py) / ih);
    setCtr(next);
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pts.current.delete(e.pointerId);
    lastDist.current = 0;
    const rest = Array.from(pts.current.values());
    if (rest.length === 1) {
      dragStart.current = { px: rest[0].x, py: rest[0].y, cx: eff.x, cy: eff.y };
    } else {
      dragStart.current = null;
      setCtr(eff);
    }
  };

  const save = () => {
    const img = imgRef.current;
    if (!img || !nat) return;
    const sw = fw / scale;
    const sh = fh / scale;
    const sx = Math.max(0, -left / scale);
    const sy = Math.max(0, -top / scale);
    const w = Math.max(300, Math.min(outW, Math.round(sw)));
    const h = Math.round(w / aspect);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx2 = canvas.getContext('2d');
    if (!ctx2) {
      setErr('Canvas is not available.');
      return;
    }
    ctx2.fillStyle = '#ffffff';
    ctx2.fillRect(0, 0, w, h);
    ctx2.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setErr('Could not create the image.');
          return;
        }
        onDone(new File([blob], (round ? 'avatar' : 'cover') + '.jpg', { type: 'image/jpeg' }));
      },
      'image/jpeg',
      0.88
    );
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/85 flex items-center justify-center p-4" dir="ltr">
      <div className="w-full max-w-xl bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-4">
        <h2 className="text-base font-bold text-amber-400">{title}</h2>
        <div
          ref={frameRef}
          data-crop-frame="1"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="relative w-full overflow-hidden rounded-xl bg-gray-950 touch-none select-none cursor-grab"
          style={{ aspectRatio: String(aspect), maxWidth: round ? 320 : undefined, marginInline: round ? 'auto' : undefined }}
        >
          {src && (
            <img
              ref={imgRef}
              src={src}
              alt=""
              draggable={false}
              onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              onError={() => setErr('This image cannot be read. Please choose a JPG or PNG.')}
              style={{
                position: 'absolute',
                left,
                top,
                width: iw,
                height: ih,
                maxWidth: 'none',
                pointerEvents: 'none',
                userSelect: 'none',
              }}
            />
          )}
          {round && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ borderRadius: '50%', boxShadow: '0 0 0 999px rgba(0,0,0,0.55)', border: '2px solid #FBBF24' }}
            />
          )}
        </div>
        <div className="space-y-1">
          <label className="text-xs text-gray-400 flex items-center justify-between">
            <span>{zoomLabel}</span>
            <span>{Math.round(zoom * 100)}%</span>
          </label>
          <input
            type="range"
            min={1}
            max={4}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-full accent-amber-400"
            aria-label={zoomLabel}
          />
        </div>
        <p className="text-[11px] text-gray-500">{hint}</p>
        {err && <p className="text-xs text-red-400">{err}</p>}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-300 bg-gray-800 hover:bg-gray-700"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!nat}
            className="px-4 py-2 rounded-xl text-sm font-bold bg-amber-400 text-gray-950 disabled:opacity-50"
          >
            {saveLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

'''

AVATAR_HANDLER = r'''  const handleAvatarCropped = async (f: File) => {
    try {
      setUploadingAvatar(true);
      const url = await uploadImageToBucket(f, 'avatars');
      setAvatarUrl(url);
    } catch (err: any) {
      alert((dict.error || 'Error: ') + (err?.message || String(err)));
    } finally {
      setUploadingAvatar(false);
    }
  };

'''

CROP_MODAL = r'''      {/* Image cropper (cover / avatar) */}
      {cropRequest && (
        <PcCropModal
          file={cropRequest.file}
          aspect={cropRequest.kind === 'cover' ? 3 : 1}
          outW={cropRequest.kind === 'cover' ? 1500 : 512}
          round={cropRequest.kind === 'avatar'}
          title={cropRequest.kind === 'cover' ? dict.pcCoverLabel : dict.avatarLabel}
          saveLabel={dict.save}
          cancelLabel={dict.cancel}
          zoomLabel={dict.cropZoom}
          hint={dict.cropHint}
          onCancel={() => setCropRequest(null)}
          onDone={async (f) => {
            const kind = cropRequest.kind;
            setCropRequest(null);
            if (kind === 'cover') await handleCoverUpload(f);
            else await handleAvatarCropped(f);
          }}
        />
      )}

'''

AVATAR_OLD = r'''                                  if (!f) return;
                                  try {
                                    setUploadingAvatar(true);
                                    const url = await uploadImageToBucket(f, 'avatars');
                                    setAvatarUrl(url);
                                  } catch (err: any) {
                                    alert((dict.error || 'Error: ') + (err?.message || String(err)));
                                  } finally {
                                    setUploadingAvatar(false);
                                  }
'''
AVATAR_NEW = r'''                                  if (!f) return;
                                  setCropRequest({ file: f, kind: 'avatar' });
'''


def fail(msg):
    print("\n[STOP] " + msg)
    print("Nothing was changed.")
    sys.exit(1)


def rep_once(text, old, new, label):
    n = text.count(old)
    if n != 1:
        fail(f"Anchor '{label}': expected exactly 1 match, found {n}.")
    return text.replace(old, new, 1)


def find_page():
    for cand in ("app/page.tsx", "Rupel/app/page.tsx"):
        p = pathlib.Path(cand)
        if p.exists():
            return p
    fail("app/page.tsx not found. Run this script from the project folder (the one that contains 'app').")


def main():
    page = find_page()
    bak = page.with_name(page.name + ".crop.bak")

    if "--undo" in sys.argv:
        if not bak.exists():
            fail("No backup found (" + str(bak) + ").")
        shutil.copy(bak, page)
        bak.unlink()
        print("Restored", page)
        return

    with open(page, encoding="utf-8", newline="") as fh:
        raw = fh.read()
    crlf = "\r\n" in raw
    p = raw.replace("\r\n", "\n")

    if "PcCropModal" in p:
        fail("Already installed.")
    if "PcLinkCard" not in p or "handleCoverUpload" not in p:
        fail("Earlier upgrades (link card / covers) are not installed in this page.tsx.")

    p = rep_once(p, "    pcCoverLabel: 'Wêneyê berge',\n", "    pcCoverLabel: 'Wêneyê berge',\n" + DICT_KU, "dict ku")
    p = rep_once(p, "    pcCoverLabel: 'وێنەی بەرگ',\n", "    pcCoverLabel: 'وێنەی بەرگ',\n" + DICT_SO, "dict so")

    p = rep_once(p, "export default function Home() {", COMPONENT + "export default function Home() {", "Home()")

    p = rep_once(p, "  const [uploadingAvatar, setUploadingAvatar] = useState(false);\n",
                 "  const [uploadingAvatar, setUploadingAvatar] = useState(false);\n"
                 "  const [cropRequest, setCropRequest] = useState<{ file: File; kind: 'cover' | 'avatar' } | null>(null);\n",
                 "state")

    n = p.count("if (f) await handleCoverUpload(f);")
    if n != 2:
        fail(f"Cover input handlers: expected 2, found {n}.")
    p = p.replace("if (f) await handleCoverUpload(f);", "if (f) setCropRequest({ file: f, kind: 'cover' });")

    p = rep_once(p, AVATAR_OLD, AVATAR_NEW, "avatar input")

    p = rep_once(p, "  const getUsername = (userObj: any) => {\n    if (profile?.username) return profile.username;\n",
                 AVATAR_HANDLER + "  const getUsername = (userObj: any) => {\n    if (profile?.username) return profile.username;\n",
                 "avatar handler")

    # cover shape: same 3:1 everywhere
    p = rep_once(p, 'className="relative h-40 w-full overflow-hidden"\n                    style={{ background: \'linear-gradient(135deg,#FDE68A 0%,#FBBF24 100%)\' }}',
                 'className="relative w-full aspect-[3/1] overflow-hidden"\n                    style={{ background: \'linear-gradient(135deg,#FDE68A 0%,#FBBF24 100%)\' }}',
                 "profile cover shape")
    p = rep_once(p, 'className="relative h-24 w-full rounded-xl overflow-hidden"',
                 'className="relative w-full aspect-[3/1] rounded-xl overflow-hidden"', "edit cover shape")

    p = rep_once(p, "      {/* Suggested Users Modal */}\n", CROP_MODAL + "      {/* Suggested Users Modal */}\n", "modal")

    shutil.copy(page, bak)
    out = p.replace("\n", "\r\n") if crlf else p
    with open(page, "w", encoding="utf-8", newline="") as fh:
        fh.write(out)
    print("Done.")
    print(f"  updated : {page}   (backup: {bak.name})")
    print("Next: python3 install_light_mode.py --regen   then   npx tsc --noEmit")
    print("Undo any time: python3 install_crop.py --undo")


if __name__ == "__main__":
    main()
