#!/usr/bin/env python3
"""Rupel post extras (composer + post card): location with Kurdish place names, polls.
Run post_extras.sql in Supabase first.
Usage: python3 install_extras.py   |   python3 install_extras.py --undo
All-or-nothing: if any anchor is not found exactly once, NOTHING is changed."""
import pathlib, shutil, sys

def fail(m):
    print("[STOP]", m, "Nothing was changed."); sys.exit(1)

def rep_once(t, old, new, label, count=1):
    if t.count(old) != count:
        fail(f"Anchor '{label}' found {t.count(old)} times (expected {count}).")
    return t.replace(old, new)

KU = """    cpPlace: 'Cih',
    cpPlacePick: 'Cihek hilbijêre',
    cpPlaceSearch: 'Li bajar an gundek bigere...',
    cpPlaceUse: 'Bi kar bîne',
    cpPlaceMine: 'Cihê min yê niha',
    cpPlaceFail: 'Nikarî cih nas bike.',
    cpPlaceDenied: 'Destûra cih nehat dayîn.',
    cpPoll: 'Dengdan',
    cpPollOpt: 'Vebijêrk',
    cpPollAdd: 'Vebijêrkek zêde bike',
    cpDay: 'roj',
    cpPollVotes: 'deng',
    cpPollEnded: 'Dengdan qediya',
    cpPollLeft: 'maye',
    cpPollNeed: 'Herî kêm du vebijêrkan binivîse.',
"""
SO = """    cpPlace: 'شوێن',
    cpPlacePick: 'شوێنێک هەڵبژێرە',
    cpPlaceSearch: 'بگەڕێ بۆ شار یان گوند...',
    cpPlaceUse: 'بەکاریبهێنە',
    cpPlaceMine: 'شوێنی ئێستای من',
    cpPlaceFail: 'نەتوانرا شوێن دیاری بکرێت.',
    cpPlaceDenied: 'ڕێگەپێدانی شوێن نەدرا.',
    cpPoll: 'دەنگدان',
    cpPollOpt: 'هەڵبژاردە',
    cpPollAdd: 'هەڵبژاردەیەک زیاد بکە',
    cpDay: 'ڕۆژ',
    cpPollVotes: 'دەنگ',
    cpPollEnded: 'دەنگدان کۆتایی هات',
    cpPollLeft: 'ماوە',
    cpPollNeed: 'لانی کەم دوو هەڵبژاردە بنووسە.',
"""

# Kurdish local names: [Kurmancî (Latin), Soranî (Arabic script)]
PLACES = """// Kurdish place names (local Kurdish names): [Kurmancî, Soranî]
const PC_PLACES: [string, string][] = [
  // Başûr (Iraqi Kurdistan)
  ['Hewlêr', 'هەولێر'], ['Silêmanî', 'سلێمانی'], ['Dihok', 'دهۆک'], ['Kerkûk', 'کەرکووک'], ['Helebce', 'هەڵەبجە'],
  ['Zaxo', 'زاخۆ'], ['Akrê', 'ئاکرێ'], ['Amêdî', 'ئامێدی'], ['Rewandiz', 'ڕەواندز'], ['Koye', 'کۆیە'],
  ['Çemçemal', 'چەمچەماڵ'], ['Ranya', 'ڕانیە'], ['Xaneqîn', 'خانەقین'], ['Şengal', 'شنگال'], ['Mexmûr', 'مەخموور'],
  ['Dûkan', 'دووکان'], ['Şeqlawe', 'شەقڵاوە'], ['Soran', 'سۆران'], ['Zaxo', 'زاخۆ'], ['Duhok', 'دهۆک'],
  // Bakur (Turkey)
  ['Amed', 'ئامەد'], ['Mêrdîn', 'ماردین'], ['Wan', 'وان'], ['Colemêrg', 'جۆلەمێرگ'], ['Şirnex', 'شرناخ'],
  ['Êlih', 'ئێلێح'], ['Mûş', 'مووش'], ['Bidlîs', 'بدلیس'], ['Dêrsim', 'دێرسم'], ['Xarpêt', 'خاڕپێت'],
  ['Riha', 'ڕوها'], ['Dîlok', 'دیلۆک'], ['Agirî', 'ئاگری'], ['Qers', 'قەرس'], ['Erzirom', 'ئەرزرۆم'],
  ['Çewlîg', 'چەولیگ'], ['Sêrt', 'سێرت'], ['Semsûr', 'سەمسوور'], ['Meletî', 'مەلەتیە'], ['Mereş', 'مەرەش'],
  ['Cizîr', 'جزیر'], ['Nisêbîn', 'نسێبین'], ['Farqîn', 'فارقین'], ['Licê', 'لیجە'], ['Gimgim', 'گمگم'],
  // Rojava (Syrian Kurdistan)
  ['Qamişlo', 'قامیشلۆ'], ['Kobanê', 'کۆبانی'], ['Efrîn', 'عەفرین'], ['Hesekê', 'حەسەکە'], ['Dêrik', 'دێریک'],
  ['Amûdê', 'عامودا'], ['Serêkaniyê', 'سەرێکانی'], ['Girê Spî', 'گرێسپی'], ['Tirbespî', 'تربەسپی'], ['Cindirês', 'جندیرەس'],
  // Rojhilat (Iranian Kurdistan)
  ['Sine', 'سنە'], ['Mehabad', 'مەهاباد'], ['Kirmaşan', 'کرماشان'], ['Urmiye', 'ورمێ'], ['Bane', 'بانە'],
  ['Seqiz', 'سەقز'], ['Merîwan', 'مەریوان'], ['Bokan', 'بۆکان'], ['Pîranşar', 'پیرانشار'], ['Îlam', 'ئیلام'],
  ['Xoy', 'خۆی'], ['Silmas', 'سەلماس'], ['Kamyaran', 'کامیاران'], ['Dîwandere', 'دیواندەرە'], ['Sehne', 'سەحنە'],
  // Diaspora
  ['Stenbol', 'ئیستانبوڵ'], ['Îzmîr', 'ئیزمیر'], ['Enqere', 'ئەنقەرە'], ['Viyana', 'ڤییەنا'], ['Berlîn', 'بەرلین'],
  ['Stockholm', 'ستۆکهۆڵم'], ['Londra', 'لەندەن'], ['Parîs', 'پاریس'], ['Amsterdam', 'ئەمستێردام'], ['Brukselê', 'بروکسل'],
  ['Zurîx', 'زووریخ'], ['Hamburg', 'هامبورگ'], ['Kolna', 'کۆلن'], ['Torontoyê', 'تۆرۆنتۆ'], ['Nashville', 'ناشڤیڵ'],
];
const PcPinIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);
const PcPollIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
  </svg>
);

"""

HELPER_OLD = "// Shrinks a photo before upload: max side 1600px, JPEG 82%. GIF / SVG are kept as they are.\n"
STATE_OLD = "  const [showQuotePicker, setShowQuotePicker] = useState(false);\n"
STATE_NEW = STATE_OLD + """  const [composerPlace, setComposerPlace] = useState('');
  const [showPlacePicker, setShowPlacePicker] = useState(false);
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeBusy, setPlaceBusy] = useState(false);
  const [composerPoll, setComposerPoll] = useState<{ options: string[]; days: number } | null>(null);
  const [pollData, setPollData] = useState<Record<string, { counts: number[]; mine: number | null }>>({});
"""

EFF_OLD = "      else localStorage.removeItem('rupel_draft_' + user.id);\n    } catch {}\n  }, [content, user?.id]);\n"
EFF_NEW = EFF_OLD + """  // poll results for the posts that have a poll
  const loadPollData = async () => {
    const ids = rawPosts.filter((p: any) => p.poll).map((p: any) => Number(p.id));
    if (!ids.length) return;
    try {
      const m: Record<string, { counts: number[]; mine: number | null }> = {};
      ids.forEach((id) => (m[String(id)] = { counts: [0, 0, 0, 0], mine: null }));
      const r = await supabase.rpc('poll_results', { p_ids: ids });
      if (!r.error && Array.isArray(r.data)) {
        (r.data as any[]).forEach((x) => {
          const e = m[String(x.post_id)];
          if (e) e.counts[Number(x.option_idx)] = Number(x.votes) || 0;
        });
      }
      if (user?.id) {
        const mv = await supabase.from('poll_votes').select('post_id,option_idx');
        if (!mv.error && Array.isArray(mv.data)) {
          mv.data.forEach((x: any) => {
            const e = m[String(x.post_id)];
            if (e) e.mine = Number(x.option_idx);
          });
        }
      }
      setPollData(m);
    } catch {}
  };
  useEffect(() => {
    loadPollData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawPosts, user?.id]);
"""

HELP_OLD = "  // plain text + @handle of a post, used when quoting it from the composer\n"
HELP_NEW = """  const votePoll = async (postId: any, idx: number) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    const { error } = await supabase.rpc('vote_poll', { p_post_id: Number(postId), p_option: idx });
    if (error) {
      alert(dict.error + error.message);
      return;
    }
    await loadPollData();
  };
  const renderPoll = (post: any) => {
    const opts: string[] = Array.isArray(post?.poll?.options) ? post.poll.options : [];
    if (opts.length < 2) return null;
    const endsAt = Date.parse(String(post.poll.ends_at || ''));
    const ms = Number.isFinite(endsAt) ? endsAt - Date.now() : 0;
    const ended = ms <= 0;
    const pd = pollData[String(post.id)];
    const counts = opts.map((_, i) => pd?.counts?.[i] || 0);
    const total = counts.reduce((a, b) => a + b, 0);
    const mine = pd?.mine ?? null;
    const showResults = ended || mine !== null;
    const left = ms > 86400000 ? `${Math.ceil(ms / 86400000)} ${dict.cpDay}` : `${Math.max(1, Math.ceil(ms / 3600000))} h`;
    return (
      <div className="space-y-2 rounded-xl border border-gray-800 bg-gray-950 p-3" onClick={(e) => e.stopPropagation()}>
        {opts.map((o, i) => {
          const pct = total ? Math.round((counts[i] * 100) / total) : 0;
          return showResults ? (
            <div key={i} className={`relative overflow-hidden rounded-lg border ${mine === i ? 'border-amber-500/60' : 'border-gray-800'}`}>
              <div className="absolute inset-y-0 start-0 bg-amber-500/15" style={{ width: pct + '%' }} />
              <div className="relative flex items-center justify-between gap-3 px-3 py-2 text-sm text-gray-100">
                <span dir="auto" className="break-words min-w-0">{o}</span>
                <span className="shrink-0 text-xs font-semibold text-amber-400">{pct}%</span>
              </div>
            </div>
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => votePoll(post.id, i)}
              className="w-full text-start px-3 py-2 rounded-lg border border-gray-700 bg-gray-900 text-sm text-gray-100 hover:border-amber-500/60 transition"
            >
              <span dir="auto">{o}</span>
            </button>
          );
        })}
        <div className="text-[11px] text-gray-500">
          {total} {dict.cpPollVotes} · {ended ? dict.cpPollEnded : `${left} ${dict.cpPollLeft}`}
        </div>
      </div>
    );
  };
  const useMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      alert(dict.cpPlaceFail);
      return;
    }
    setPlaceBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const r = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=${lang === 'so' ? 'ckb,ku,en' : 'ku,en'}&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`
          );
          const j = await r.json();
          const a = j?.address || {};
          const nm = String(a.city || a.town || a.village || a.county || a.state || '').trim();
          if (nm) {
            setComposerPlace(nm.slice(0, 80));
            setShowPlacePicker(false);
          } else alert(dict.cpPlaceFail);
        } catch {
          alert(dict.cpPlaceFail);
        } finally {
          setPlaceBusy(false);
        }
      },
      () => {
        setPlaceBusy(false);
        alert(dict.cpPlaceDenied);
      },
      { timeout: 10000 }
    );
  };

""" + HELP_OLD

VALID_OLD = "    if (posting) return;\n    let cleanedImage = imageUrl.trim();\n"
VALID_NEW = """    let pollPayload: any = null;
    if (composerPoll) {
      const opts = composerPoll.options.map((o) => o.trim()).filter(Boolean);
      if (opts.length < 2) {
        alert(dict.cpPollNeed);
        return;
      }
      pollPayload = { options: opts, ends_at: new Date(Date.now() + composerPoll.days * 86400000).toISOString() };
    }
    if (posting) return;
    let cleanedImage = imageUrl.trim();
"""

PAY_OLD = "    if (cleanedImage) {\n      payloadWithImage.image_url = cleanedImage;\n    }\n"
PAY_NEW = PAY_OLD + """    if (composerPlace.trim()) payloadWithImage.location_name = composerPlace.trim().slice(0, 80);
    if (pollPayload) payloadWithImage.poll = pollPayload;
"""

OK_OLD = "      setComposerQuote(null);\n      fetchPosts();\n"
OK_NEW = "      setComposerQuote(null);\n      setComposerPlace('');\n      setComposerPoll(null);\n      fetchPosts();\n"

# toolbar: icon-only buttons + new buttons
BTN_CLASS_OLD = "inline-flex items-center gap-1.5 px-3 h-9 rounded-full border border-gray-800 bg-gray-950 text-xs font-semibold text-gray-300 hover:text-amber-400"
BTN_CLASS_NEW = "inline-flex items-center justify-center w-9 h-9 rounded-full border border-gray-800 bg-gray-950 text-gray-300 hover:text-amber-400"
IMG_SPAN_OLD = "                      <ImageIcon className=\"w-4 h-4\" />\n                      <span>{dict.cpImage}</span>\n"
IMG_SPAN_NEW = "                      <ImageIcon className=\"w-4 h-4\" />\n"
Q_SPAN_OLD = "                      <Repeat2 className=\"w-4 h-4\" />\n                      <span>{dict.cpQuote}</span>\n                    </button>\n"
Q_SPAN_NEW = """                      <Repeat2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPlacePicker(true)}
                      className={`""" + BTN_CLASS_NEW + """ ${composerPlace ? 'text-amber-400 border-amber-500/40' : ''}`}
                      aria-label="Place"
                      title={dict.cpPlace}
                    >
                      <PcPinIcon className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setComposerPoll((p) => (p ? null : { options: ['', ''], days: 1 }))}
                      className={`""" + BTN_CLASS_NEW + """ ${composerPoll ? 'text-amber-400 border-amber-500/40' : ''}`}
                      aria-label="Poll"
                      title={dict.cpPoll}
                    >
                      <PcPollIcon className="w-4 h-4" />
                    </button>
"""

CARD_OLD = "                    {composerQuote && (() => {\n"
CARD_NEW = """                    {composerPlace && (
                      <div className="mt-2 inline-flex items-center gap-1.5 px-3 h-7 rounded-full bg-amber-500/15 border border-amber-500/40 text-xs font-semibold text-amber-400">
                        <PcPinIcon className="w-3.5 h-3.5" />
                        <span dir="auto">{composerPlace}</span>
                        <button type="button" onClick={() => setComposerPlace('')} aria-label="Remove">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    {composerPoll && (
                      <div className="mt-2 rounded-xl border border-gray-800 bg-gray-950 p-3 space-y-2">
                        {composerPoll.options.map((o, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={o}
                              maxLength={60}
                              onChange={(e) =>
                                setComposerPoll((p) =>
                                  p ? { ...p, options: p.options.map((x, j) => (j === i ? e.target.value : x)) } : p
                                )
                              }
                              placeholder={`${dict.cpPollOpt} ${i + 1}`}
                              dir="auto"
                              className="flex-1 bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                            />
                            {composerPoll.options.length > 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setComposerPoll((p) => (p ? { ...p, options: p.options.filter((_, j) => j !== i) } : p))
                                }
                                className="text-gray-500 hover:text-red-400"
                                aria-label="Remove"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ))}
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          {composerPoll.options.length < 4 ? (
                            <button
                              type="button"
                              onClick={() => setComposerPoll((p) => (p ? { ...p, options: [...p.options, ''] } : p))}
                              className="text-xs font-semibold text-amber-400 hover:underline"
                            >
                              + {dict.cpPollAdd}
                            </button>
                          ) : (
                            <span />
                          )}
                          <div className="flex items-center gap-1.5">
                            {[1, 3, 7].map((d) => (
                              <button
                                key={d}
                                type="button"
                                onClick={() => setComposerPoll((p) => (p ? { ...p, days: d } : p))}
                                className={`px-3 h-7 rounded-full text-[11px] font-semibold border transition ${
                                  composerPoll.days === d
                                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                                    : 'bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700'
                                }`}
                              >
                                {d} {dict.cpDay}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
""" + CARD_OLD

POSTVIEW_OLD = """            {postImage && (
              <div className="overflow-hidden rounded-xl border border-gray-800 bg-gray-950">
                <img
                  src={postImage}
                  alt="Post attachment"
                  className="w-full max-h-80 object-cover"
                />
              </div>
            )}
"""
POSTVIEW_NEW = POSTVIEW_OLD + """            {post.location_name && (
              <div className="flex items-center gap-1 text-xs text-gray-400">
                <PcPinIcon className="w-3.5 h-3.5 text-amber-500" />
                <span dir="auto">{post.location_name}</span>
              </div>
            )}
            {post.poll && renderPoll(post)}
"""

MODAL_OLD = "{showQuotePicker && (\n"
MODAL_NEW = """{showPlacePicker && (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    onClick={() => setShowPlacePicker(false)}
  >
    <div
      className="w-full max-w-lg max-h-[80vh] rounded-2xl border border-gray-700 bg-gray-900 p-4 shadow-2xl space-y-3 flex flex-col"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-gray-800 pb-2">
        <span className="text-sm font-bold text-amber-400">{dict.cpPlacePick}</span>
        <button
          type="button"
          onClick={() => setShowPlacePicker(false)}
          className="text-xs px-2.5 py-1 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700"
        >
          ✕
        </button>
      </div>
      <input
        type="text"
        value={placeQuery}
        onChange={(e) => setPlaceQuery(e.target.value)}
        maxLength={80}
        placeholder={dict.cpPlaceSearch}
        dir="auto"
        autoFocus
        className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
      />
      <button
        type="button"
        disabled={placeBusy}
        onClick={useMyLocation}
        className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-gray-950 border border-gray-800 text-sm font-semibold text-amber-400 hover:border-amber-400/40 disabled:opacity-60"
      >
        <PcPinIcon className="w-4 h-4" />
        <span>{placeBusy ? '...' : dict.cpPlaceMine}</span>
      </button>
      <div className="overflow-y-auto space-y-1">
        {(() => {
          const q = placeQuery.trim().toLowerCase();
          const seen = new Set<string>();
          const list = PC_PLACES.filter(([ku, so]) => {
            if (seen.has(ku)) return false;
            seen.add(ku);
            return !q || ku.toLowerCase().includes(q) || so.includes(q);
          });
          return (
            <>
              {q && !list.some(([ku, so]) => ku.toLowerCase() === q || so === q) && (
                <button
                  type="button"
                  onClick={() => {
                    setComposerPlace(placeQuery.trim().slice(0, 80));
                    setShowPlacePicker(false);
                  }}
                  className="w-full text-start px-3 py-2.5 rounded-xl bg-gray-950 border border-amber-500/40 text-sm text-amber-400"
                >
                  {dict.cpPlaceUse}: {placeQuery.trim()}
                </button>
              )}
              {list.map(([ku, so]) => (
                <button
                  key={ku}
                  type="button"
                  onClick={() => {
                    setComposerPlace(lang === 'so' ? so : ku);
                    setShowPlacePicker(false);
                    setPlaceQuery('');
                  }}
                  className="w-full text-start px-3 py-2.5 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 text-sm text-gray-100"
                >
                  <span dir="auto">{lang === 'so' ? so : ku}</span>
                  <span className="text-xs text-gray-500 ms-2" dir="auto">{lang === 'so' ? ku : so}</span>
                </button>
              ))}
            </>
          );
        })()}
      </div>
    </div>
  </div>
)}

""" + MODAL_OLD

def find_page():
    for c in ("app/page.tsx", "Rupel/app/page.tsx"):
        if pathlib.Path(c).exists(): return pathlib.Path(c)
    fail("app/page.tsx not found.")

def main():
    page = find_page(); bak = page.with_name(page.name + ".extras.bak")
    if "--undo" in sys.argv:
        if not bak.exists(): fail("No backup found.")
        shutil.copy(bak, page); bak.unlink(); print("Restored", page); return
    raw = open(page, encoding="utf-8", newline="").read()
    crlf = "\r\n" in raw; p = raw.replace("\r\n", "\n")
    if "PC_PLACES" in p: fail("Already installed.")
    p = rep_once(p, "    cpNoSaved: 'Nivîsa te ya tomarkirî tune ye.',\n", "    cpNoSaved: 'Nivîsa te ya tomarkirî tune ye.',\n" + KU, "ku dict")
    p = rep_once(p, "    cpNoSaved: 'هیچ پۆستێکی پاشەکەوتکراوت نییە.',\n", "    cpNoSaved: 'هیچ پۆستێکی پاشەکەوتکراوت نییە.',\n" + SO, "so dict")
    p = rep_once(p, HELPER_OLD, PLACES + HELPER_OLD, "places")
    p = rep_once(p, STATE_OLD, STATE_NEW, "state")
    p = rep_once(p, EFF_OLD, EFF_NEW, "effect")
    p = rep_once(p, HELP_OLD, HELP_NEW, "helpers")
    p = rep_once(p, VALID_OLD, VALID_NEW, "validation")
    p = rep_once(p, PAY_OLD, PAY_NEW, "payload")
    p = rep_once(p, OK_OLD, OK_NEW, "reset")
    p = rep_once(p, BTN_CLASS_OLD, BTN_CLASS_NEW, "button class", count=2)
    p = rep_once(p, IMG_SPAN_OLD, IMG_SPAN_NEW, "image button text")
    p = rep_once(p, Q_SPAN_OLD, Q_SPAN_NEW, "quote button + new buttons")
    p = rep_once(p, CARD_OLD, CARD_NEW, "composer cards")
    p = rep_once(p, POSTVIEW_OLD, POSTVIEW_NEW, "post view")
    p = rep_once(p, MODAL_OLD, MODAL_NEW, "place modal")
    shutil.copy(page, bak)
    open(page, "w", encoding="utf-8", newline="").write(p.replace("\n", "\r\n") if crlf else p)
    print("Done. Backup:", bak.name)

if __name__ == "__main__":
    main()
