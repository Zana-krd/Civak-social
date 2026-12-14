// Sticker packs (original characters Roj and Jîn). A sticker is stored in a post/comment as the text token [[stk:<pack>/<key>]].
export type StickerPack = { id: string; name: string; items: [string, string][] };
export const STICKER_PACKS: StickerPack[] = [
 {
  id: "roj",
  name: "Roj",
  items: [
   ["ceyi", "Çawa yî?"],
   ["baship", "Ez baş im"],
   ["silav", "Silav!"],
   ["rojbas", "Roj baş!"],
   ["evarbas", "Êvar baş"],
   ["sevbas", "Şev baş"],
   ["xatire", "Xatirê te"],
   ["spas", "Spas!"],
   ["bibore", "Bibore!"],
   ["jikerema", "Ji kerema xwe"],
   ["bele", "Belê!"],
   ["na", "Na na na!"],
   ["dibe", "Dibe…"],
   ["hmm", "Hmm…"],
   ["nizanim", "Ez nizanim"],
   ["cima", "Çima?"],
   ["birci", "Ez birçî me"],
   ["xwarin", "Xwarin amade ye!"],
   ["cay", "Çay!"],
   ["germ", "Germ e!"],
   ["sar", "Sar e!"],
   ["baran", "Baran dibare"],
   ["dixwinim", "Ez dixwînim"],
   ["kar", "Ez li kar im"],
   ["xew", "Xewa min tê"],
   ["destxwes", "Dest xweş!"],
   ["piroz", "Pîroz be!"],
   ["rojbun", "Rojbûna te pîroz be!"],
   ["weylimin", "Wey li min!"],
   ["zubi", "Zû be!"]
  ]
 },
 {
  id: "jin",
  name: "Jîn",
  items: [
   ["canemin", "Canê min"],
   ["dilemin", "Dilê min"],
   ["hezdikim", "Hezdikim"],
   ["rez", "Silav û rêz"],
   ["silav", "Silav!"],
   ["bixer", "Bi xêr hatî!"],
   ["spas", "Gelek spas!"],
   ["xwesik", "Xweşik e!"],
   ["delal", "Delal e!"],
   ["xemnexwe", "Xem nexwe!"],
   ["webasbe", "Wê baş be!"],
   ["bitere", "Ez bi te re me"],
   ["sasmam", "Ez şaş mam!"],
   ["pirxwes", "Pir xweş bû!"],
   ["sad", "Ez şad bûm!"],
   ["aferin", "Aferîn!"],
   ["serkeftin", "Serkeftin!"],
   ["cejn", "Cejna te pîroz be!"],
   ["newroz", "Newroz pîroz be!"],
   ["rojbun", "Rojbûna te pîroz be!"],
   ["sevxwes", "Şev xweş"],
   ["malem", "Ez li malê me"],
   ["qehwe", "Qehwe?"],
   ["dixwinim", "Ez dixwînim"],
   ["nivisim", "Ez dinivîsim"],
   ["westiyame", "Ez westiyame"],
   ["xew", "Xewa min tê"],
   ["bibore", "Bibore!"],
   ["jikerema", "Ji kerema xwe"],
   ["nizanim", "Ez nizanim"],
   ["cibu", "Çi bû?"]
  ]
 },
 {
  id: "kawa",
  name: "Kawa",
  items: [
   ["silav", "Silav!"],
   ["rojbas", "Roj baş!"],
   ["bixer", "Bi xêr hatî!"],
   ["bihez", "Bi hêz be!"],
   ["serkeftin", "Serkeftin!"],
   ["ezbihez", "Ez bihêz im!"],
   ["na", "Na!"],
   ["rabe", "Rabe!"],
   ["seri", "Serî natewînim!"],
   ["zordesti", "Zordestî dawî tê!"],
   ["hesin", "Hesin germ e!"],
   ["newroz", "Newroz pîroz be!"],
   ["bijinewroz", "Bijî Newroz!"],
   ["destxwes", "Dest xweş!"],
   ["jikerema", "Ji kerema xwe!"],
   ["zubi", "Zû be!"],
   ["hmm", "Hmm…"],
   ["hers", "Hêrs im!"],
   ["spas", "Spas!"]
  ]
 },
 {
  id: "sah",
  name: "Şahmaran",
  items: [
   ["silav", "Silav û rêz"],
   ["dixwinim", "Ez dixwînim"],
   ["derman", "Derman e!"],
   ["hmm", "Hmm…"],
   ["sad", "Ez şad im!"],
   ["spas", "Spas!"],
   ["bixer", "Bi xêr hatî!"],
   ["sasmam", "Ez şaş mam!"],
   ["xatire", "Xatirê te"],
   ["newroz", "Newroz pîroz be!"],
   ["xemnexwe", "Xem nexwe!"],
   ["asiti", "Aştî!"],
   ["na", "Na!"],
   ["sevxwes", "Şev xweş"],
   ["aferin", "Aferîn!"],
   ["rojbas", "Roj baş!"],
   ["piroz", "Pîroz be!"],
   ["bibore", "Bibore!"],
   ["xew", "Xewa min tê"],
   ["xwarin", "Xwarin amade ye!"],
   ["jikerema", "Ji kerema xwe"],
   ["serkeftin", "Serkeftin!"],
   ["rojbun", "Rojbûna te pîroz be!"],
   ["nizanim", "Ez nizanim"],
   ["bele", "Belê!"],
   ["cima", "Çima?"]
  ]
 }
];

const KNOWN = new Set(STICKER_PACKS.flatMap((p) => p.items.map(([k]) => p.id + '/' + k)));
const CAPS = new Map(STICKER_PACKS.flatMap((p) => p.items.map(([k, c]) => [p.id + '/' + k, c] as [string, string])));
export const stickerToken = (pack: string, key: string) => `[[stk:${pack}/${key}]]`;
export const stickerUrl = (pack: string, key: string) => `/stickers/${pack}/${key}.webp`;
export const stickerCaption = (pack: string, key: string) => CAPS.get(pack + '/' + key) || '';
export const STK_SPLIT_RE = /(\[\[stk:[a-z0-9]+\/[a-z0-9]+\]\])/g;
export type StkPart = { t: 'text'; v: string } | { t: 'stk'; pack: string; key: string };
// splits a text into plain parts and known stickers (an unknown token stays as plain text)
export const splitStickers = (text: string): StkPart[] => {
  const out: StkPart[] = [];
  for (const seg of String(text || '').split(STK_SPLIT_RE)) {
    if (!seg) continue;
    const m = seg.match(/^\[\[stk:([a-z0-9]+)\/([a-z0-9]+)\]\]$/);
    if (m && KNOWN.has(m[1] + '/' + m[2])) out.push({ t: 'stk', pack: m[1], key: m[2] });
    else out.push({ t: 'text', v: seg });
  }
  return out;
};
export const hasSticker = (text: string) => /\[\[stk:/.test(String(text || ''));
export const stripStickers = (text: string) => String(text || '').replace(/\[\[stk:[a-z0-9]+\/[a-z0-9]+\]\]/g, ' ');

// Composer helpers: the text box shows only the words, stickers are shown as pictures next to it.
const TOK_RE = /\[\[stk:([a-z0-9]+)\/([a-z0-9]+)\]\]/g;
export const stickerTokensOf = (text: string): string[] =>
  Array.from(String(text || '').matchAll(TOK_RE)).filter((m) => KNOWN.has(m[1] + '/' + m[2])).map((m) => m[0]);
export const textWithoutStickers = (text: string) =>
  String(text || '').replace(/ ?\[\[stk:([a-z0-9]+)\/([a-z0-9]+)\]\]/g, (t, p, k) => (KNOWN.has(p + '/' + k) ? '' : t));
export const joinStickers = (text: string, tokens: string[]) =>
  tokens.length ? (String(text) ? String(text) + ' ' : '') + tokens.join(' ') : String(text);
export const removeStickerAt = (text: string, index: number) => {
  const toks = stickerTokensOf(text);
  toks.splice(index, 1);
  return joinStickers(textWithoutStickers(text), toks);
};
