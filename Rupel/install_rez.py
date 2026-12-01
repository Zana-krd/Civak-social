#!/usr/bin/env python3
"""Rupel Rêz (post series, like Threads) + up to 4 images per post + image viewer.
Run post_extras.sql in Supabase first (already done if you merged PR 19's SQL).
Usage: python3 install_rez.py   |   python3 install_rez.py --undo
All-or-nothing: if any anchor is not found exactly once, NOTHING is changed."""
import pathlib, shutil, sys

def fail(m):
    print("[STOP]", m, "Nothing was changed."); sys.exit(1)

def rep_once(t, old, new, label, count=1):
    if t.count(old) != count:
        fail(f"Anchor '{label}' found {t.count(old)} times (expected {count}).")
    return t.replace(old, new)

KU = """    rzTitle: 'Rêz',
    rzAdd: 'Beşek zêde bike',
    rzPlaceholder: 'Beşa din binivîse...',
    rzPart: 'Beş',
    rzNeed: 'Divê her beşê rêzê nivîs hebe.',
    rzMoreImg: 'Wêneyên din',
"""
SO = """    rzTitle: 'ڕیز',
    rzAdd: 'بەشێک زیاد بکە',
    rzPlaceholder: 'بەشی داهاتوو بنووسە...',
    rzPart: 'بەش',
    rzNeed: 'دەبێت هەر بەشێکی ڕیز نووسینی هەبێت.',
    rzMoreImg: 'وێنەی زیاتر',
"""

COMP_OLD = "const PcPinIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (\n"
COMP_NEW = """// small thumbnail of a picked image file with a remove button
function PcFileThumb({ file, onRemove, className = 'w-20 h-20' }: { file: File; onRemove: () => void; className?: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setSrc(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <div className={`relative ${className} rounded-lg overflow-hidden border border-gray-800 bg-gray-950 shrink-0`}>
      {src && <img src={src} alt="" className="w-full h-full object-cover" />}
      <button
        type="button"
        onClick={onRemove}
        className="absolute top-1 end-1 w-5 h-5 rounded-full flex items-center justify-center text-white"
        style={{ background: 'rgba(0,0,0,0.6)' }}
        aria-label="Remove"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}
const PcThreadIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="7" cy="6" r="2.5" />
    <circle cx="7" cy="18" r="2.5" />
    <path d="M7 8.5v7M13 12h8M17 8v8" />
  </svg>
);
""" + COMP_OLD

STATE_OLD = "  const [composerPlace, setComposerPlace] = useState('');\n"
STATE_NEW = STATE_OLD + """  const [threadParts, setThreadParts] = useState<{ text: string; file: File | null }[]>([]);
  const [extraImages, setExtraImages] = useState<File[]>([]);
  const [lightbox, setLightbox] = useState<{ urls: string[]; idx: number } | null>(null);
"""

MEMO_OLD = "        if (modUserHidden(p.user_id)) return false;\n"
MEMO_NEW = "        if (Number(p.thread_pos) > 0) return false; // Rêz continuation parts show inside their series\n" + MEMO_OLD

VALID_OLD = "    if (posting) return;\n    let cleanedImage = imageUrl.trim();\n"
VALID_NEW = """    if (threadParts.some((tp) => !tp.text.trim())) {
      alert(dict.rzNeed);
      return;
    }
    if (posting) return;
    let cleanedImage = imageUrl.trim();
"""

UPLOAD_OLD = """    const payloadWithImage: Record<string, any> = {
      user_id: user.id,
"""
UPLOAD_NEW = """    const extraUrls: string[] = [];
    for (const f of extraImages) {
      try {
        extraUrls.push(await uploadImageToBucket(f, 'posts'));
      } catch (err: any) {
        setPosting(false);
        alert((dict.error || 'Error: ') + (err?.message || String(err)));
        return;
      }
    }
    const threadId: string | null =
      threadParts.length > 0
        ? typeof crypto !== 'undefined' && (crypto as any).randomUUID
          ? (crypto as any).randomUUID()
          : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
              const r = (Math.random() * 16) | 0;
              return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
            })
        : null;

""" + UPLOAD_OLD

PAY_OLD = "    if (pollPayload) payloadWithImage.poll = pollPayload;\n"
PAY_NEW = PAY_OLD + """    if (cleanedImage && extraUrls.length > 0) payloadWithImage.image_urls = [cleanedImage, ...extraUrls];
    if (threadId) {
      payloadWithImage.thread_id = threadId;
      payloadWithImage.thread_pos = 0;
    }
"""

END_OLD = "    setPosting(false);\n    if (!error) {\n      setContent('');\n"
END_NEW = """    if (!error && threadId) {
      for (let i = 0; i < threadParts.length; i++) {
        const part = threadParts[i];
        let partImg = '';
        try {
          if (part.file) partImg = await uploadImageToBucket(part.file, 'posts');
        } catch (err: any) {
          error = { message: String(err?.message || err) } as any;
          break;
        }
        const pr: Record<string, any> = {
          user_id: user.id,
          author_name: authorName,
          author_handle: '@' + handleBase,
          content_ku: part.text.trim(),
          category: 'Giştî',
          likes: 0,
          thread_id: threadId,
          thread_pos: i + 1,
        };
        if (partImg) pr.image_url = partImg;
        const res = await supabase.from('posts').insert([pr]);
        if (res.error) {
          error = res.error;
          break;
        }
      }
    }
    setPosting(false);
    if (!error) {
      setThreadParts([]);
      setExtraImages([]);
      setContent('');
"""

BTN_OLD = """                      <PcPollIcon className="w-4 h-4" />
                    </button>
"""
BTN_NEW = BTN_OLD + """                    <button
                      type="button"
                      onClick={() => setThreadParts((p) => (p.length >= 9 ? p : [...p, { text: '', file: null }]))}
                      className={`inline-flex items-center justify-center w-9 h-9 rounded-full border border-gray-800 bg-gray-950 text-gray-300 hover:text-amber-400 ${threadParts.length ? 'text-amber-400 border-amber-500/40' : ''}`}
                      aria-label="Thread"
                      title={dict.rzTitle}
                    >
                      <PcThreadIcon className="w-4 h-4" />
                    </button>
"""

UI_OLD = """                  </div>
                </div>
                <input
                  ref={postFileRef}
"""
UI_NEW = """                  </div>
                </div>
                {postImagePreview && (
                  <div className="mt-2 flex items-center gap-2 flex-wrap ms-[52px]">
                    {extraImages.map((f, i) => (
                      <PcFileThumb key={i} file={f} onRemove={() => setExtraImages((p) => p.filter((_, j) => j !== i))} />
                    ))}
                    {extraImages.length < 3 && (
                      <label className="w-20 h-20 rounded-lg border border-dashed border-gray-700 text-gray-400 hover:text-amber-400 hover:border-amber-500/60 flex flex-col items-center justify-center gap-1 cursor-pointer text-[10px] text-center px-1">
                        <ImageIcon className="w-4 h-4" />
                        <span>{dict.rzMoreImg}</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={async (e) => {
                            const fl = Array.from(e.target.files || []);
                            e.target.value = '';
                            const out: File[] = [];
                            for (const f of fl.slice(0, 3 - extraImages.length)) {
                              const c = await pcCompressImage(f);
                              if (c.size > 5 * 1024 * 1024) {
                                alert(dict.cpTooBig);
                                continue;
                              }
                              out.push(c);
                            }
                            if (out.length) setExtraImages((p) => [...p, ...out].slice(0, 3));
                          }}
                        />
                      </label>
                    )}
                  </div>
                )}
                {threadParts.map((tp, i) => (
                  <div key={i} className="mt-3 ms-5 ps-4 border-s-2 border-amber-500/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-amber-400">
                        {dict.rzTitle} · {dict.rzPart} {i + 2}
                      </span>
                      <button
                        type="button"
                        onClick={() => setThreadParts((p) => p.filter((_, j) => j !== i))}
                        className="text-gray-500 hover:text-red-400"
                        aria-label="Remove"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      value={tp.text}
                      maxLength={MAX_POST_LENGTH}
                      onChange={(e) =>
                        setThreadParts((p) => p.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))
                      }
                      rows={3}
                      placeholder={dict.rzPlaceholder}
                      dir="auto"
                      className="w-full bg-gray-950 border border-gray-800 rounded-xl p-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                    />
                    <div className="flex items-center gap-2">
                      {tp.file ? (
                        <PcFileThumb
                          file={tp.file}
                          className="w-16 h-16"
                          onRemove={() => setThreadParts((p) => p.map((x, j) => (j === i ? { ...x, file: null } : x)))}
                        />
                      ) : (
                        <label className="w-9 h-9 rounded-full border border-gray-800 bg-gray-950 text-gray-300 hover:text-amber-400 flex items-center justify-center cursor-pointer">
                          <ImageIcon className="w-4 h-4" />
                          <input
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
                              setThreadParts((p) => p.map((x, j) => (j === i ? { ...x, file: c } : x)));
                            }}
                          />
                        </label>
                      )}
                      <span className="text-[11px] text-gray-500 ms-auto">{tp.text.length}/{MAX_POST_LENGTH}</span>
                    </div>
                  </div>
                ))}
                <input
                  ref={postFileRef}
"""

CHIP_OLD = """                {isQuotePost && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                    {dict.pcQuote}
                  </span>
                )}
"""
CHIP_NEW = CHIP_OLD + """                {post.thread_id && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                    {dict.rzTitle} · {rawPosts.filter((x: any) => x.thread_id === post.thread_id).length}
                  </span>
                )}
"""

IMG_OLD = """            {postImage && (
              <div className="overflow-hidden rounded-xl border border-gray-800 bg-gray-950">
                <img
                  src={postImage}
                  alt="Post attachment"
                  className="w-full max-h-80 object-cover"
                />
              </div>
            )}
"""
IMG_NEW = """            {Array.isArray(post.image_urls) && post.image_urls.length > 1 ? (
              <div className="grid grid-cols-2 gap-1 overflow-hidden rounded-xl border border-gray-800 bg-gray-950">
                {post.image_urls.slice(0, 4).map((u: string, i: number) => (
                  <button
                    key={i}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightbox({ urls: post.image_urls.slice(0, 4), idx: i });
                    }}
                    className={`block bg-gray-950 cursor-zoom-in ${post.image_urls.length === 3 && i === 2 ? 'col-span-2' : ''}`}
                  >
                    <img
                      src={u}
                      alt=""
                      loading="lazy"
                      className={`w-full object-cover ${post.image_urls.length === 3 && i === 2 ? 'aspect-[2/1]' : 'aspect-square'}`}
                    />
                  </button>
                ))}
              </div>
            ) : (
              postImage && (
                <div
                  className="overflow-hidden rounded-xl border border-gray-800 bg-gray-950 cursor-zoom-in"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightbox({ urls: [postImage], idx: 0 });
                  }}
                >
                  <img src={postImage} alt="Post attachment" className="w-full max-h-80 object-cover" />
                </div>
              )
            )}
"""

PAGE_OLD = """              const pp = posts.find((x: any) => String(x.id) === String(postPageId));
              if (!pp) {
                return (
                  <p className="text-sm text-gray-400 py-8 text-center">
                    {rawPosts.length === 0 ? '…' : dict.ppNotFound}
                  </p>
                );
              }
              return <div className="bg-gray-900 border border-gray-800 rounded-2xl px-4">{renderPostCard(pp)}</div>;
"""
PAGE_NEW = """              const target: any = rawPosts.find((x: any) => String(x.id) === String(postPageId));
              const pp: any =
                target &&
                (posts.find((x: any) => x.id === target.id) ||
                  (target.thread_id && posts.some((x: any) => x.thread_id === target.thread_id) ? target : null));
              if (!pp) {
                return (
                  <p className="text-sm text-gray-400 py-8 text-center">
                    {rawPosts.length === 0 ? '…' : dict.ppNotFound}
                  </p>
                );
              }
              const parts: any[] = pp.thread_id
                ? rawPosts
                    .filter((x: any) => x.thread_id === pp.thread_id)
                    .sort((a: any, b: any) => Number(a.thread_pos) - Number(b.thread_pos))
                : [pp];
              return (
                <div className="bg-gray-900 border border-gray-800 rounded-2xl px-4">
                  {parts.map((pt: any, i: number) => (
                    <div key={pt.id} className={i > 0 ? 'ms-3 ps-3 border-s-2 border-amber-500/40' : ''}>
                      {renderPostCard(pt)}
                    </div>
                  ))}
                </div>
              );
"""

MODAL_OLD = "{showPlacePicker && (\n"
MODAL_NEW = """{lightbox && (
  <div
    className="fixed inset-0 z-[80] bg-black/90 flex items-center justify-center p-3"
    onClick={() => setLightbox(null)}
  >
    <img
      src={lightbox.urls[lightbox.idx]}
      alt=""
      className="max-w-full max-h-full object-contain"
      onClick={(e) => e.stopPropagation()}
    />
    <button
      type="button"
      onClick={() => setLightbox(null)}
      className="absolute top-4 end-4 w-9 h-9 rounded-full flex items-center justify-center text-white"
      style={{ background: 'rgba(255,255,255,0.15)' }}
      aria-label="Close"
    >
      <X className="w-5 h-5" />
    </button>
    {lightbox.urls.length > 1 && (
      <>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setLightbox({ ...lightbox, idx: (lightbox.idx + lightbox.urls.length - 1) % lightbox.urls.length });
          }}
          className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full text-white text-2xl"
          style={{ background: 'rgba(255,255,255,0.15)' }}
          aria-label="Previous"
        >
          ‹
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setLightbox({ ...lightbox, idx: (lightbox.idx + 1) % lightbox.urls.length });
          }}
          className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full text-white text-2xl"
          style={{ background: 'rgba(255,255,255,0.15)' }}
          aria-label="Next"
        >
          ›
        </button>
      </>
    )}
  </div>
)}

""" + MODAL_OLD

def find_page():
    for c in ("app/page.tsx", "Rupel/app/page.tsx"):
        if pathlib.Path(c).exists(): return pathlib.Path(c)
    fail("app/page.tsx not found.")

def main():
    page = find_page(); bak = page.with_name(page.name + ".rez.bak")
    if "--undo" in sys.argv:
        if not bak.exists(): fail("No backup found.")
        shutil.copy(bak, page); bak.unlink(); print("Restored", page); return
    raw = open(page, encoding="utf-8", newline="").read()
    crlf = "\r\n" in raw; p = raw.replace("\r\n", "\n")
    if "PcThreadIcon" in p: fail("Already installed.")
    p = rep_once(p, "    cpPollNeed: 'Herî kêm du vebijêrkan binivîse.',\n", "    cpPollNeed: 'Herî kêm du vebijêrkan binivîse.',\n" + KU, "ku dict")
    p = rep_once(p, "    cpPollNeed: 'لانی کەم دوو هەڵبژاردە بنووسە.',\n", "    cpPollNeed: 'لانی کەم دوو هەڵبژاردە بنووسە.',\n" + SO, "so dict")
    p = rep_once(p, COMP_OLD, COMP_NEW, "components")
    p = rep_once(p, STATE_OLD, STATE_NEW, "state")
    p = rep_once(p, MEMO_OLD, MEMO_NEW, "posts memo")
    p = rep_once(p, VALID_OLD, VALID_NEW, "validation")
    p = rep_once(p, UPLOAD_OLD, UPLOAD_NEW, "extra uploads")
    p = rep_once(p, PAY_OLD, PAY_NEW, "payload")
    p = rep_once(p, END_OLD, END_NEW, "thread inserts")
    p = rep_once(p, BTN_OLD, BTN_NEW, "thread button")
    p = rep_once(p, UI_OLD, UI_NEW, "composer parts UI")
    p = rep_once(p, CHIP_OLD, CHIP_NEW, "series chip")
    p = rep_once(p, IMG_OLD, IMG_NEW, "images grid")
    p = rep_once(p, PAGE_OLD, PAGE_NEW, "post page series")
    p = rep_once(p, MODAL_OLD, MODAL_NEW, "lightbox")
    shutil.copy(page, bak)
    open(page, "w", encoding="utf-8", newline="").write(p.replace("\n", "\r\n") if crlf else p)
    print("Done. Backup:", bak.name)

if __name__ == "__main__":
    main()
