// Link preview helpers (server side only).
// Fetches a page safely (SSRF protection: public addresses only, pinned DNS, size/time limits)
// and extracts title / description / image from its meta tags.
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

export type Preview = {
  url: string;
  title: string;
  description: string;
  image: string;
  siteName: string;
  domain: string;
};

const MAX_BYTES = 600_000;
const MAX_REDIRECTS = 3;
const TOTAL_TIMEOUT_MS = 8000;
const SOCKET_TIMEOUT_MS = 5000;
const USER_AGENT = 'Mozilla/5.0 (compatible; RupelBot/1.0; +https://rupel.vercel.app)';

// ---- address checks -----------------------------------------------------------------------------
function isBlockedV4(ip: string): boolean {
  const p = ip.split('.').map((x) => Number(x));
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b, c] = p;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // carrier-grade NAT
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 192 && b === 88 && c === 99) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true; // multicast + reserved + broadcast
  return false;
}

export function isBlockedIp(ipRaw: string): boolean {
  const ip = ipRaw.replace(/^\[|\]$/g, '');
  const v = net.isIP(ip);
  if (v === 4) return isBlockedV4(ip);
  if (v === 6) {
    const l = ip.toLowerCase();
    if (l.startsWith('::')) {
      const mapped = l.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
      if (mapped) return isBlockedV4(mapped[1]);
      const hex = l.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
      if (hex) {
        const a = parseInt(hex[1], 16);
        const b = parseInt(hex[2], 16);
        return isBlockedV4(`${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`);
      }
      return true; // ::, ::1, IPv4-compatible and everything else starting with ::
    }
    if (l.startsWith('64:ff9b:')) return true; // NAT64 can hide private IPv4
    if (l.startsWith('2001:db8')) return true; // documentation range
    const first = parseInt(l.split(':')[0] || '0', 16);
    if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
    if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
    if ((first & 0xff00) === 0xff00) return true; // multicast
    return false;
  }
  return true; // not an IP address at all
}

export function parseTarget(raw: string): URL | null {
  if (!raw || raw.length > 2048) return null;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  if (u.username || u.password) return null;
  if (u.port && u.port !== '80' && u.port !== '443') return null;
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h.includes('.') && !h.includes(':')) return null; // localhost, intranet names
  if (h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.localhost')) return null;
  if (net.isIP(h) && isBlockedIp(h)) return null;
  return u;
}

// ---- fetching ----------------------------------------------------------------------------------
type Deps = { isBlocked?: (ip: string) => boolean };

function makeLookup(isBlocked: (ip: string) => boolean) {
  return (hostname: string, options: any, cb: any) => {
    dns.lookup(hostname, { all: true, verbatim: true }, (err, addrs) => {
      if (err) return cb(err);
      const list = addrs as dns.LookupAddress[];
      if (!list.length || list.some((a) => isBlocked(a.address))) {
        return cb(new Error('blocked address'));
      }
      if (options && options.all) return cb(null, list);
      return cb(null, list[0].address, list[0].family);
    });
  };
}

type Raw = { status: number; headers: http.IncomingHttpHeaders; body: Buffer };

function fetchOnce(u: URL, isBlocked: (ip: string) => boolean, anyText = false): Promise<Raw> {
  return new Promise<Raw>((resolve, reject) => {
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.request(
      {
        protocol: u.protocol,
        hostname: u.hostname.replace(/^\[|\]$/g, ''),
        port: u.port || undefined,
        path: u.pathname + u.search,
        method: 'GET',
        lookup: makeLookup(isBlocked) as any,
        timeout: SOCKET_TIMEOUT_MS,
        headers: {
          'user-agent': USER_AGENT,
          accept: anyText ? 'application/rss+xml,application/atom+xml,application/xml,text/xml,text/html;q=0.8,*/*;q=0.1' : 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
          'accept-encoding': 'identity',
          'accept-language': 'en,ku;q=0.8,ar;q=0.6',
        },
      },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400) {
          res.resume();
          resolve({ status, headers: res.headers, body: Buffer.alloc(0) });
          return;
        }
        const ct = String(res.headers['content-type'] || '').toLowerCase();
        if (status >= 400 || !(anyText ? /xml|html|text\/plain|rss|atom/ : /text\/html|application\/xhtml/).test(ct)) {
          res.destroy();
          reject(new Error('unusable response'));
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('data', (c: Buffer) => {
          size += c.length;
          chunks.push(c);
          if (size > MAX_BYTES) {
            res.destroy();
            resolve({ status, headers: res.headers, body: Buffer.concat(chunks) });
          }
        });
        res.on('end', () => resolve({ status, headers: res.headers, body: Buffer.concat(chunks) }));
        res.on('error', reject);
      }
    );
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end();
  });
}

async function fetchFollowing(start: URL, isBlocked: (ip: string) => boolean, anyText = false): Promise<{ raw: Raw; finalUrl: URL }> {
  let current = start;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const raw = await fetchOnce(current, isBlocked, anyText);
    if (raw.status >= 300 && raw.status < 400) {
      const loc = String(raw.headers.location || '');
      if (!loc) throw new Error('redirect without location');
      const next = parseTarget(new URL(loc, current).toString());
      if (!next) throw new Error('blocked redirect');
      current = next;
      continue;
    }
    return { raw, finalUrl: current };
  }
  throw new Error('too many redirects');
}

// ---- parsing -----------------------------------------------------------------------------------
export function decodeEntities(s: string): string {
  const named: Record<string, string> = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', hellip: '…', ndash: '–', mdash: '—',
  };
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, g: string) => {
    if (g[0] === '#') {
      const code = g[1].toLowerCase() === 'x' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return m;
      try {
        return String.fromCodePoint(code);
      } catch {
        return m;
      }
    }
    const v = named[g.toLowerCase()];
    return v === undefined ? m : v;
  });
}

export function decodeBody(buf: Buffer, contentType: string): string {
  let label = (contentType.match(/charset=["']?([\w-]+)/i) || [])[1];
  if (!label) {
    const head = buf.subarray(0, 4096).toString('latin1');
    label = (head.match(/<meta[^>]+charset=["']?([\w-]+)/i) || [])[1];
  }
  try {
    return new TextDecoder((label || 'utf-8').trim()).decode(buf);
  } catch {
    return buf.toString('utf8');
  }
}

const tidy = (s: string | undefined, max: number): string =>
  decodeEntities(String(s || '')).replace(/\s+/g, ' ').trim().slice(0, max);

export function parseHtml(htmlFull: string, baseUrl: string): Omit<Preview, 'url' | 'domain'> {
  const html = htmlFull.slice(0, 250_000);
  const meta: Record<string, string> = {};
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const attrs: Record<string, string> = {};
    const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(tag))) attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
    const key = (attrs.property || attrs.name || '').toLowerCase();
    if (key && attrs.content !== undefined && !(key in meta)) meta[key] = attrs.content;
  }
  const titleTag = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
  const title = tidy(meta['og:title'] || meta['twitter:title'] || titleTag, 160);
  const description = tidy(meta['og:description'] || meta['twitter:description'] || meta['description'], 300);
  const siteName = tidy(meta['og:site_name'], 80);
  let image = '';
  const rawImg = (meta['og:image'] || meta['og:image:url'] || meta['twitter:image'] || '').trim();
  if (rawImg) {
    try {
      const iu = new URL(decodeEntities(rawImg), baseUrl);
      if (iu.protocol === 'http:' || iu.protocol === 'https:') {
        iu.protocol = 'https:';
        image = iu.toString().slice(0, 1000);
      }
    } catch {
      image = '';
    }
  }
  return { title, description, image, siteName };
}

// ---- public entry ------------------------------------------------------------------------------
export async function getPreview(rawUrl: string, deps: Deps = {}): Promise<Preview | null> {
  const target = parseTarget(rawUrl);
  if (!target) return null;
  const isBlocked = deps.isBlocked || isBlockedIp;
  const work = (async () => {
    const { raw, finalUrl } = await fetchFollowing(target, isBlocked);
    const html = decodeBody(raw.body, String(raw.headers['content-type'] || ''));
    const parsed = parseHtml(html, finalUrl.toString());
    if (!parsed.title && !parsed.image) return null;
    const out: Preview = {
      url: finalUrl.toString(),
      ...parsed,
      domain: finalUrl.hostname.replace(/^www\./, ''),
    };
    return out;
  })();
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), TOTAL_TIMEOUT_MS));
  try {
    return await Promise.race([work, timeout]);
  } catch {
    return null;
  }
}

// Fetch an HTML/XML/text document safely (same SSRF protection). Used for news feeds and sitemaps.
export async function fetchText(rawUrl: string): Promise<{ text: string; finalUrl: string }> {
  const target = parseTarget(rawUrl);
  if (!target) throw new Error('bad_url');
  const work = (async () => {
    const { raw, finalUrl } = await fetchFollowing(target, isBlockedIp, true);
    return { text: decodeBody(raw.body, String(raw.headers['content-type'] || '')), finalUrl: finalUrl.toString() };
  })();
  const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), TOTAL_TIMEOUT_MS));
  return Promise.race([work, timeout]);
}
