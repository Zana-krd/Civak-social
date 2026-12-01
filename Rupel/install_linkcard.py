#!/usr/bin/env python3
"""Rupel link preview card for ANY link in a post (title, picture, description, site).
Needs the server files lib/linkPreview.ts and app/api/link-preview/route.ts (already in the repo with this change).
YouTube links and direct image links keep their own look; every other link gets the card.
If a site cannot be read, the link simply stays a normal clickable link (no card).

Usage (project folder that contains app/):
    python3 install_linkcard.py            install
    python3 install_linkcard.py --undo     restore the backup
Then:  python3 install_light_mode.py --regen     and     npx tsc --noEmit

All-or-nothing: if any anchor is not found exactly once, NOTHING is changed.
"""
import pathlib
import shutil
import sys

COMPONENT = r'''// ---- Link preview card (any link) ---------------------------------------------------------------
const pcPreviewCache = new Map<string, any>();

function PcLinkCard({ url }: { url: string }) {
  const [data, setData] = useState<any>(() => {
    const c = pcPreviewCache.get(url);
    return c ? c : null;
  });
  const [failed, setFailed] = useState<boolean>(() => pcPreviewCache.get(url) === false);
  const [imgOk, setImgOk] = useState(true);

  useEffect(() => {
    const cached = pcPreviewCache.get(url);
    if (cached !== undefined) {
      setData(cached || null);
      setFailed(cached === false);
      return;
    }
    let cancelled = false;
    fetch('/api/link-preview?url=' + encodeURIComponent(url))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('no preview'))))
      .then((j) => {
        if (j && (j.title || j.image)) {
          pcPreviewCache.set(url, j);
          if (!cancelled) setData(j);
        } else {
          pcPreviewCache.set(url, false);
          if (!cancelled) setFailed(true);
        }
      })
      .catch(() => {
        pcPreviewCache.set(url, false);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (failed || !data) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow ugc"
      onClick={(e) => e.stopPropagation()}
      data-link-card="1"
      className="block overflow-hidden rounded-xl border border-gray-800 bg-gray-950 hover:border-amber-400/40 transition"
    >
      {data.image && imgOk && (
        <img
          src={data.image}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="w-full max-h-56 object-cover"
          onError={() => setImgOk(false)}
        />
      )}
      <span className="block px-3 py-2.5 space-y-0.5">
        <span className="block text-[11px] text-gray-500 truncate" dir="ltr">
          {data.siteName || data.domain}
        </span>
        {data.title && (
          <span className="block text-sm font-semibold text-white line-clamp-2 break-words">{data.title}</span>
        )}
        {data.description && (
          <span className="block text-xs text-gray-400 line-clamp-2 break-words">{data.description}</span>
        )}
      </span>
    </a>
  );
}

'''

OLD_END = "        return null;\n      })()}\n            {postImage && (\n"
NEW_END = "        return <PcLinkCard url={firstUrl} />;\n      })()}\n            {postImage && (\n"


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
    bak = page.with_name(page.name + ".linkcard.bak")
    root = page.parent.parent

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

    if "PcLinkCard" in p:
        fail("Already installed.")
    if "pcFirstUrl" not in p:
        fail("fix2 (clickable links) is not installed in this page.tsx.")
    for needed in ("lib/linkPreview.ts", "app/api/link-preview/route.ts"):
        if not (root / needed).exists():
            fail("Missing server file: " + needed)

    p = rep_once(p, "export default function Home() {", COMPONENT + "export default function Home() {", "Home()")
    p = rep_once(p, OLD_END, NEW_END, "end of link preview block")

    shutil.copy(page, bak)
    out = p.replace("\n", "\r\n") if crlf else p
    with open(page, "w", encoding="utf-8", newline="") as fh:
        fh.write(out)
    print("Done.")
    print(f"  updated : {page}   (backup: {bak.name})")
    print("Next: python3 install_light_mode.py --regen   then   npx tsc --noEmit")
    print("Undo any time: python3 install_linkcard.py --undo  (and delete app/api/link-preview + lib/linkPreview.ts if you want the server part gone too)")


if __name__ == "__main__":
    main()
