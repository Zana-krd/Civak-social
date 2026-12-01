#!/usr/bin/env python3
"""Rupel new post composer: avatar + auto-grow text, image picked from the device is compressed (max 1600px, JPEG),
can be cropped (1:1, 4:5, 16:9) or kept original, uploaded only when you publish, ring character counter,
draft auto-save, Ctrl/Cmd+Enter to publish, no double posting.
Usage: python3 install_composer.py   |   python3 install_composer.py --undo
All-or-nothing: if any anchor is not found exactly once, NOTHING is changed."""
import pathlib, shutil, sys

def fail(m):
    print("[STOP]", m, "Nothing was changed."); sys.exit(1)

def rep_once(t, old, new, label, count=1):
    if t.count(old) != count:
        fail(f"Anchor '{label}' found {t.count(old)} times (expected {count}).")
    return t.replace(old, new)

KU = """    cpImage: 'Wêne',
    cpAspOrig: 'Resen',
    cpTooBig: 'Wêne pir mezin e (herî zêde 5MB piştî pêçandinê).',
"""
SO = """    cpImage: 'وێنە',
    cpAspOrig: 'ئەسڵی',
    cpTooBig: 'وێنەکە زۆر گەورەیە (زۆرترین ٥ مێگابایت دوای کەمکردنەوە).',
"""

HELPER_OLD = "const pcFormatTimeAgo = (iso: any, d: any): string => {\n"
HELPER_NEW = """// Shrinks a photo before upload: max side 1600px, JPEG 82%. GIF / SVG are kept as they are.
const pcCompressImage = async (file: File, maxSide = 1600, quality = 0.82): Promise<File> => {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') return file;
  try {
    const url = URL.createObjectURL(file);
    const img: HTMLImageElement = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    URL.revokeObjectURL(url);
    const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    if (k === 1 && file.size <= 400 * 1024 && file.type === 'image/jpeg') return file;
    const w = Math.max(1, Math.round(img.naturalWidth * k));
    const h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, 'image/jpeg', quality));
    if (!blob || (k === 1 && blob.size >= file.size)) return file;
    return new File([blob], (file.name.replace(/\\.[^.]+$/, '') || 'image') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
};

""" + HELPER_OLD

STATE_OLD = "  const [uploadingPostImage, setUploadingPostImage] = useState(false);\n"
STATE_NEW = STATE_OLD + """  const [postImageFile, setPostImageFile] = useState<File | null>(null);
  const [postImageOrig, setPostImageOrig] = useState<File | null>(null);
  const [postImagePreview, setPostImagePreview] = useState('');
  const [postAspect, setPostAspect] = useState(0);
  const [postCrop, setPostCrop] = useState<{ file: File; aspect: number } | null>(null);
  const [posting, setPosting] = useState(false);
  const postFileRef = useRef<HTMLInputElement | null>(null);
"""

EFF_OLD = "    prevSectionRef.current = activeSection;\n  }, [activeSection]);\n"
EFF_NEW = EFF_OLD + """
  // composer: image preview URL + draft auto-save
  useEffect(() => {
    if (!postImageFile) {
      setPostImagePreview('');
      return;
    }
    const url = URL.createObjectURL(postImageFile);
    setPostImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [postImageFile]);
  useEffect(() => {
    if (!user?.id) return;
    try {
      const d = localStorage.getItem('rupel_draft_' + user.id);
      if (d) setContent(d.slice(0, MAX_POST_LENGTH));
    } catch {}
  }, [user?.id]);
  useEffect(() => {
    if (!user?.id) return;
    try {
      if (content) localStorage.setItem('rupel_draft_' + user.id, content);
      else localStorage.removeItem('rupel_draft_' + user.id);
    } catch {}
  }, [content, user?.id]);
"""

POST_OLD = """    const trimmedContent = content.trim();
    const cleanedImage = imageUrl.trim();
"""
POST_NEW = """    const trimmedContent = content.trim();
    if (posting) return;
    let cleanedImage = imageUrl.trim();
    setPosting(true);
    if (postImageFile) {
      try {
        cleanedImage = await uploadImageToBucket(postImageFile, 'posts');
      } catch (err: any) {
        setPosting(false);
        alert((dict.error || 'Error: ') + (err?.message || String(err)));
        return;
      }
    }
"""
OK_OLD = """    if (!error) {
      setContent('');
      setImageUrl('');
      setShowImageInput(false);
      fetchPosts();
    } else {
      alert(dict.error + error.message);
    }
  };
"""
OK_NEW = """    setPosting(false);
    if (!error) {
      setContent('');
      setImageUrl('');
      setShowImageInput(false);
      setPostImageFile(null);
      setPostImageOrig(null);
      setPostAspect(0);
      fetchPosts();
    } else {
      alert(dict.error + error.message);
    }
  };
"""

FORM_START = "              <form\n                onSubmit={handlePost}\n"
FORM_END = "              </form>\n            ) : (\n              <div className=\"bg-gray-900/70"

FORM_NEW = """              <form
                onSubmit={handlePost}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    (e.currentTarget as HTMLFormElement).requestSubmit();
                  }
                }}
                className="bg-gray-900 border border-gray-800 rounded-2xl p-4 shadow-lg"
              >
                <div className="flex gap-3">
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
                  ) : (
                    <span
                      className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-sm font-bold text-white"
                      style={{ background: 'linear-gradient(135deg,#F59E0B,#EA580C)' }}
                    >
                      {String(profile?.full_name || getUsername(user) || 'U').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-amber-400 font-medium">@{getUsername(user)}</div>
                    <textarea
                      ref={postTextareaRef}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      maxLength={MAX_POST_LENGTH}
                      placeholder={dict.placeholder}
                      rows={2}
                      onInput={(e) => {
                        const el = e.currentTarget;
                        el.style.height = 'auto';
                        el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
                      }}
                      className="w-full bg-transparent text-white placeholder-gray-500 focus:outline-none resize-none min-h-[56px] max-h-56 mt-1 text-base leading-relaxed"
                      dir="auto"
                    />
                    {postImagePreview && (
                      <div className="mt-2 space-y-2">
                        <div className="relative rounded-xl overflow-hidden border border-gray-800 bg-gray-950">
                          <img src={postImagePreview} alt="" className="w-full max-h-72 object-contain" />
                          <button
                            type="button"
                            onClick={() => {
                              setPostImageFile(null);
                              setPostImageOrig(null);
                              setPostAspect(0);
                            }}
                            className="absolute top-2 end-2 w-7 h-7 rounded-full flex items-center justify-center text-white"
                            style={{ background: 'rgba(0,0,0,0.6)' }}
                            aria-label="Remove"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {([
                            [0, dict.cpAspOrig],
                            [1, '1:1'],
                            [0.8, '4:5'],
                            [16 / 9, '16:9'],
                          ] as [number, string][]).map(([v, label]) => (
                            <button
                              key={label}
                              type="button"
                              onClick={() => {
                                if (!postImageOrig) return;
                                if (v === 0) {
                                  setPostImageFile(postImageOrig);
                                  setPostAspect(0);
                                } else {
                                  setPostCrop({ file: postImageOrig, aspect: v });
                                }
                              }}
                              className={`px-3 h-7 rounded-full text-[11px] font-semibold border transition ${
                                postAspect === v
                                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                                  : 'bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <input
                  ref={postFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    const c = await pcCompressImage(f);
                    if (c.size > 5 * 1024 * 1024) {
                      alert(dict.cpTooBig);
                      return;
                    }
                    setPostImageOrig(c);
                    setPostImageFile(c);
                    setPostAspect(0);
                  }}
                />
                <div className="flex items-center justify-between pt-3 mt-3 border-t border-gray-800">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => postFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 h-9 rounded-full border border-gray-800 bg-gray-950 text-xs font-semibold text-gray-300 hover:text-amber-400 transition"
                      aria-label="Add image"
                    >
                      <ImageIcon className="w-4 h-4" />
                      <span>{dict.cpImage}</span>
                    </button>
                    {content.length > 0 && (
                      <span className="inline-flex items-center gap-1.5">
                        <svg viewBox="0 0 24 24" className="w-6 h-6 -rotate-90" aria-hidden="true">
                          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" className="text-gray-700" />
                          <circle
                            cx="12"
                            cy="12"
                            r="9"
                            fill="none"
                            strokeWidth="3"
                            strokeLinecap="round"
                            stroke={content.length >= MAX_POST_LENGTH ? '#ef4444' : content.length > MAX_POST_LENGTH - 40 ? '#f59e0b' : '#fbbf24'}
                            strokeDasharray={`${(Math.min(1, content.length / MAX_POST_LENGTH) * 56.55).toFixed(2)} 56.55`}
                          />
                        </svg>
                        {content.length > MAX_POST_LENGTH - 40 && (
                          <span className={`text-xs ${content.length >= MAX_POST_LENGTH ? 'text-red-400' : 'text-amber-400'}`}>
                            {MAX_POST_LENGTH - content.length}
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={!content.trim() || posting}
                    className="bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-gray-950 text-sm font-semibold px-5 h-10 rounded-full flex items-center gap-2 transition"
                  >
                    <Send className="w-4 h-4" />
                    <span>{posting ? '...' : dict.publish}</span>
                  </button>
                </div>
"""

MODAL_OLD = "      {/* Image cropper (cover / avatar) */}\n"
MODAL_NEW = """      {postCrop && (
        <PcCropModal
          file={postCrop.file}
          aspect={postCrop.aspect}
          outW={1400}
          title={dict.cpImage}
          saveLabel={dict.save}
          cancelLabel={dict.cancel}
          zoomLabel={dict.cropZoom}
          hint={dict.cropHint}
          onCancel={() => setPostCrop(null)}
          onDone={(f) => {
            setPostImageFile(f);
            setPostAspect(postCrop.aspect);
            setPostCrop(null);
          }}
        />
      )}

""" + MODAL_OLD

def find_page():
    for c in ("app/page.tsx", "Rupel/app/page.tsx"):
        if pathlib.Path(c).exists(): return pathlib.Path(c)
    fail("app/page.tsx not found.")

def main():
    page = find_page(); bak = page.with_name(page.name + ".composer.bak")
    if "pcCompressImage" in open(page, encoding="utf-8").read() and "--undo" not in sys.argv:
        fail("Already installed.")
    if "--undo" in sys.argv:
        if not bak.exists(): fail("No backup found.")
        shutil.copy(bak, page); bak.unlink(); print("Restored", page); return
    raw = open(page, encoding="utf-8", newline="").read()
    crlf = "\r\n" in raw; p = raw.replace("\r\n", "\n")
    p = rep_once(p, "    ppShare: 'Lînkê kopî bike',\n", "    ppShare: 'Lînkê kopî bike',\n" + KU, "ku dict")
    p = rep_once(p, "    ppShare: 'کۆپیکردنی بەستەر',\n", "    ppShare: 'کۆپیکردنی بەستەر',\n" + SO, "so dict")
    p = rep_once(p, HELPER_OLD, HELPER_NEW, "helper")
    p = rep_once(p, STATE_OLD, STATE_NEW, "state")
    p = rep_once(p, EFF_OLD, EFF_NEW, "effects")
    p = rep_once(p, POST_OLD, POST_NEW, "handlePost start")
    p = rep_once(p, OK_OLD, OK_NEW, "handlePost end")
    i = p.find(FORM_START); j = p.find(FORM_END)
    if p.count(FORM_START) != 1 or p.count(FORM_END) != 1 or j < i:
        fail("composer form anchors not unique.")
    p = p[:i] + FORM_NEW + p[j:]
    p = rep_once(p, MODAL_OLD, MODAL_NEW, "crop modal")
    shutil.copy(page, bak)
    open(page, "w", encoding="utf-8", newline="").write(p.replace("\n", "\r\n") if crlf else p)
    print("Done. Backup:", bak.name)

if __name__ == "__main__":
    main()
