// News source helpers (server side only): find and read an RSS / Atom feed or a (news) sitemap from a site address.
import { decodeEntities, fetchText, getPreview, parseTarget } from './linkPreview';

export type NewsItem = { title: string; link: string; date: string | null; image: string; description: string };
export type FeedResult = { feedUrl: string; kind: 'rss' | 'atom' | 'sitemap' | 'page'; items: NewsItem[]; tried: string[] };

const clean = (s: string | undefined, max: number): string =>
  decodeEntities(String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ').trim().slice(0, max);

function tag(block: string, name: string): string {
  const m = block.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? m[1] : '';
}
function attr(block: string, tagName: string, attrName: string): string {
  const m = block.match(new RegExp(`<${tagName}\\b[^>]*?\\b${attrName}\\s*=\\s*["']([^"']+)["']`, 'i'));
  return m ? decodeEntities(m[1]) : '';
}
function abs(href: string, base: string): string {
  if (!href || !href.trim()) return '';
  try {
    const u = new URL(decodeEntities(href.trim()), base);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : '';
  } catch {
    return '';
  }
}
const iso = (s: string): string | null => {
  const t = Date.parse(clean(s, 60));
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
};

type Parsed = { kind: 'rss' | 'atom' | 'sitemap'; items: NewsItem[] } | { kind: 'index'; locs: string[] } | null;

export function parseXml(xml: string, base: string): Parsed {
  const head = xml.slice(0, 3000).toLowerCase();
  if (head.includes('<sitemapindex')) {
    const locs = (xml.match(/<sitemap\b[\s\S]*?<\/sitemap>/gi) || [])
      .map((b) => abs(clean(tag(b, 'loc'), 600), base)).filter(Boolean);
    return locs.length ? { kind: 'index', locs } : null;
  }
  if (head.includes('<urlset')) {
    const items: NewsItem[] = [];
    for (const b of xml.match(/<url\b[\s\S]*?<\/url>/gi) || []) {
      const link = abs(clean(tag(b, 'loc'), 600), base);
      if (!link) continue;
      items.push({
        title: clean(tag(b, 'news:title'), 200),
        link,
        date: iso(tag(b, 'news:publication_date') || tag(b, 'lastmod')),
        image: abs(clean(tag(b, 'image:loc'), 600), base),
        description: '',
      });
    }
    return items.length ? { kind: 'sitemap', items } : null;
  }
  if (/<feed\b/.test(head) || /<entry\b/i.test(xml.slice(0, 20000))) {
    const items: NewsItem[] = [];
    for (const b of xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || []) {
      const links = b.match(/<link\b[^>]*>/gi) || [];
      const alt = links.find((l) => !/rel\s*=\s*["'](?!alternate)/i.test(l)) || links[0] || '';
      const link = abs(attr(alt, 'link', 'href'), base);
      if (!link) continue;
      items.push({
        title: clean(tag(b, 'title'), 200), link,
        date: iso(tag(b, 'published') || tag(b, 'updated')),
        image: abs(attr(b, 'media:thumbnail', 'url') || attr(b, 'media:content', 'url'), base),
        description: clean(tag(b, 'summary') || tag(b, 'content'), 300),
      });
    }
    return items.length ? { kind: 'atom', items } : null;
  }
  if (head.includes('<rss') || head.includes('<channel') || /<item\b/i.test(xml.slice(0, 20000))) {
    const items: NewsItem[] = [];
    for (const b of xml.match(/<item\b[\s\S]*?<\/item>/gi) || []) {
      const link = abs(clean(tag(b, 'link') || tag(b, 'guid'), 600), base);
      if (!link) continue;
      const encl = /type\s*=\s*["']image/i.test(b) ? attr(b, 'enclosure', 'url') : '';
      items.push({
        title: clean(tag(b, 'title'), 200), link,
        date: iso(tag(b, 'pubDate') || tag(b, 'dc:date')),
        image: abs(attr(b, 'media:content', 'url') || attr(b, 'media:thumbnail', 'url') || encl, base),
        description: clean(tag(b, 'description'), 300),
      });
    }
    return items.length ? { kind: 'rss', items } : null;
  }
  return null;
}

function alternates(html: string, base: string): string[] {
  const out: string[] = [];
  for (const t of html.slice(0, 250_000).match(/<link\b[^>]*>/gi) || []) {
    if (!/rel\s*=\s*["']?alternate/i.test(t)) continue;
    if (!/type\s*=\s*["']application\/(rss|atom)\+xml/i.test(t)) continue;
    const u = abs(attr(t, 'link', 'href'), base);
    if (u) out.push(u);
  }
  return out;
}

// Which script a text is written in: Arabic-script (Soranî) or Latin (Kurmancî). null when unclear.
export function scriptOf(text: string): 'ar' | 'lat' | null {
  const ar = (text.match(/[\u0600-\u06FF\u0750-\u077F]/g) || []).length;
  const lat = (text.match(/[A-Za-z\u00C0-\u024F]/g) || []).length;
  if (ar + lat < 6) return null;
  if (ar >= lat * 2) return 'ar';
  if (lat >= ar * 2) return 'lat';
  return null;
}

// Does this address look like an article (a numeric id or a long slug) rather than a category / menu page?
const looksLikeArticle = (path: string): boolean => {
  const last = decodeURIComponent(path.replace(/\/+$/, '').split('/').pop() || '');
  return (last.match(/\d/g) || []).length >= 5 || last.length >= 25;
};

// Last resort for a section address with no feed: read the article links straight from the section's page.
function pageLinks(html: string, base: string, prefix: string): NewsItem[] {
  const pre = prefix.toLowerCase() + '/';
  const need = prefix.split('/').filter(Boolean).length + 2;
  const seen = new Set<string>();
  const out: NewsItem[] = [];
  for (const m of html.slice(0, 600_000).matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"'#]+)["']/gi)) {
    const link = abs(m[1], base);
    if (!link) continue;
    try {
      const u = new URL(link);
      if (u.origin !== new URL(base).origin) continue;
      const path = u.pathname.toLowerCase();
      if (!(path + '/').startsWith(pre) || path.split('/').filter(Boolean).length < need || !looksLikeArticle(path)) continue;
      u.search = ''; u.hash = '';
      const clean1 = u.toString();
      if (seen.has(clean1)) continue;
      seen.add(clean1);
      out.push({ title: '', link: clean1, date: null, image: '', description: '' });
    } catch { /* skip */ }
    if (out.length >= 20) break;
  }
  return out;
}

const COMMON = ['/rss.xml', '/feed', '/feed.xml', '/rss', '/sitemap-news.xml', '/news-sitemap.xml', '/sitemap_news.xml', '/sitemap.xml'];

// Take any address (a feed, a sitemap, or just the site's home page) and return recent articles.
export async function loadFeed(input: string): Promise<FeedResult> {
  const start = parseTarget(input.trim());
  if (!start) throw new Error('bad_url');
  const tried: string[] = [];
  const seen = new Set<string>();
  const get = async (u: string): Promise<{ text: string; finalUrl: string } | null> => {
    if (seen.has(u)) return null;
    seen.add(u);
    tried.push(u);
    try { return await fetchText(u); } catch { return null; }
  };
  const origin = start.origin;
  const candidates: string[] = [];
  // A site address with a path (e.g. /kurmanci, /kmr) means "only this section": a site-wide sitemap is then narrowed to it.
  const prefix = start.pathname.replace(/\/+$/, '');
  const scope = (kind: string, items: NewsItem[]): NewsItem[] => {
    if (kind !== 'sitemap' || prefix.length < 2) return items;
    const pre = prefix.toLowerCase() + '/';
    const need = prefix.split('/').filter(Boolean).length + 2; // section pages (/kurmanci/radio) are not articles
    return items.filter((i) => {
      try {
        const path = new URL(i.link).pathname.toLowerCase();
        return (path + '/').startsWith(pre) && path.split('/').filter(Boolean).length >= need && looksLikeArticle(path);
      } catch { return false; }
    });
  };

  const first = await get(start.toString());
  if (first) {
    const p = parseXml(first.text, first.finalUrl);
    if (p && p.kind !== 'index') return await finish(start.toString(), p.kind, scope(p.kind, p.items));
    if (p && p.kind === 'index') candidates.push(...p.locs);
    else candidates.push(...alternates(first.text, first.finalUrl));
  }
  if (!candidates.length) {
    const robots = await get(origin + '/robots.txt');
    if (robots) {
      for (const m of robots.text.matchAll(/^\s*sitemap:\s*(\S+)/gim)) {
        const u = abs(m[1], origin);
        if (u) candidates.push(u);
      }
    }
    candidates.push(...COMMON.map((c) => origin + c));
  }
  // news-looking addresses first
  candidates.sort((a, b) => Number(/news|rss|feed/i.test(b)) - Number(/news|rss|feed/i.test(a)));

  for (const c of candidates.slice(0, 10)) {
    const r = await get(c);
    if (!r) continue;
    const p = parseXml(r.text, r.finalUrl);
    if (!p) continue;
    if (p.kind === 'index') {
      const seg = prefix.split('/').filter(Boolean)[0] || '';
      const rank = (u: string) => (seg && u.toLowerCase().includes(seg.toLowerCase()) ? 2 : 0) + (/news/i.test(u) ? 1 : 0);
      const kids = [...p.locs].sort((a, b) => rank(b) - rank(a)).slice(0, prefix ? 4 : 2);
      for (const k of kids) {
        const rr = await get(k);
        const pp = rr ? parseXml(rr.text, rr.finalUrl) : null;
        if (pp && pp.kind !== 'index') {
          const sc = scope(pp.kind, pp.items);
          if (sc.length) return await finish(k, pp.kind, sc);
        }
      }
      continue;
    }
    const sc = scope(p.kind, p.items);
    if (!sc.length) continue;
    return await finish(c, p.kind, sc);
  }
  if (prefix.length >= 2 && first) {
    const links = pageLinks(first.text, first.finalUrl, prefix);
    if (links.length) return await finish(start.toString(), 'page', links);
  }
  throw Object.assign(new Error('no_feed'), { tried });

  async function finish(feedUrl: string, kind: 'rss' | 'atom' | 'sitemap' | 'page', all: NewsItem[]): Promise<FeedResult> {
    const items = [...all]
      .sort((a, b) => (Date.parse(b.date || '') || 0) - (Date.parse(a.date || '') || 0))
      .slice(0, 20);
    // sitemaps often carry no titles: read them from the article pages themselves
    const need = items.filter((i) => !i.title).slice(0, 12);
    await Promise.all(need.map(async (i) => {
      const pv = await getPreview(i.link);
      if (pv) { i.title = pv.title; i.image = i.image || pv.image; i.description = pv.description; }
    }));
    return { feedUrl, kind, items: items.filter((i) => i.title), tried };
  }
}
