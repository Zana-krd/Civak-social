import LegalDoc, { type Sec } from '../legal/LegalDoc'

export const metadata = { title: 'Rûpel — Şertên Xizmetê · مەرجەکانی خزمەتگوزاری' }

const EMAIL = 'info@rupel.app'

const KU: Sec[] = [
  { h: 'Bikaranîna Rûpelê', p: [
    'Rûpel ji bo kesên 14 salî û mezintir e. Divê tu li ser hesabê xwe berpirsiyar bî û şîfreya xwe biparêzî.',
    'Niha Rûpel di qonaxa destpêkê de ye; dibe ku tenê bi vexwendin an lîsteya li bendê were vekirin.',
  ] },
  { h: 'Rêgezên naverokê', p: [
    'Nivîsandina nefreta li hember mirovan (nijad, ol, zayend, miletê û hwd.), gefên tundiyê, êrîşa li ser kesekî, û naveroka ku zarokan bi awayekî zayendî nîşan dide qedexe ye.',
    'Spam, reklama zêde, xapandin, şirovekirina kesekî din bêyî destûr, û belavkirina agahiyên kesane yên kesên din qedexe ye.',
    'Tu ji tiştên ku tu dinivîsî berpirsiyar î.',
  ] },
  { h: 'Naveroka te', p: [
    'Naveroka te ya te ye. Tu mafê Rûpelê didî ku wê di xizmetê de nîşan bide û biparêze (wekî post, profîl û lêgerînê).',
    'Tenê tiştê ku mafê te heye belav bike; nivîs, wêne û stranên din bi mafê kesên din re nelihev nebin.',
  ] },
  { h: 'Moderasyon', p: [
    'Em dikarin naverokê rakin, hesabekî bi sînor bikin an bigirin, heke rêgez neyên girtin. Tu dikarî postek an kesek raporê bikî (menu ⋯ → Rapor).',
    'Hesabên otomatîk bi nîşana 🤖 têne diyarkirin.',
  ] },
  { h: 'Girtina hesabê', p: ['Tu dikarî her dem hesabê xwe jê bibî (Mîheng → Cihê metirsîdar). Em dikarin hesabên ku şertan binpê dikin bigirin.'] },
  { h: 'Berpirsiyarî', p: ['Rûpel wekî ku heye tê pêşkêşkirin û dibe ku carinan kêmasî hebin. Em nikarin ji naveroka bikarhênerên din berpirsiyar bin, lê em li gorî raporan tevdigerin.'] },
  { h: 'Guherîn û pêwendî', p: ['Em dikarin van şertan nû bikin; guherînên mezin dê li ser Rûpelê werin diyarkirin. Pirs û rapor: ' + EMAIL] },
]

const SO: Sec[] = [
  { h: 'بەکارهێنانی ڕووپەڵ', p: [
    'ڕووپەڵ بۆ کەسانی ١٤ ساڵ و سەرووترە. دەبێت لەسەر هەژمارەکەت بەرپرس بیت و وشەی نهێنییەکەت بپارێزیت.',
    'ئێستا ڕووپەڵ لە قۆناغی سەرەتادایە؛ لەوانەیە تەنها بە بانگهێشت یان لیستی چاوەڕوانی بکرێتەوە.',
  ] },
  { h: 'یاساکانی ناوەڕۆک', p: [
    'نووسینی ڕق لە کەسان (نەژاد، ئایین، ڕەگەز، نەتەوە و هتد)، هەڕەشەی توندوتیژی، هێرش بۆ سەر کەسێک و ناوەڕۆکێک کە منداڵان بە شێوەیەکی سێکسی نیشان دەدات قەدەغەیە.',
    'سپام، ڕیکلامی زۆر، فێڵ، خۆ وەک کەسێکی تر نیشاندان بەبێ ڕێگەپێدان و بڵاوکردنەوەی زانیاریی کەسیی کەسانی تر قەدەغەیە.',
    'تۆ بەرپرسیت لەوەی دەینووسیت.',
  ] },
  { h: 'ناوەڕۆکی تۆ', p: [
    'ناوەڕۆکەکەت هی خۆتە. مافی ئەوە بە ڕووپەڵ دەدەیت لە خزمەتگوزارییەکەدا نیشانی بدات و بیپارێزێت (وەک پۆست، پڕۆفایل و گەڕان).',
    'تەنها ئەوە بڵاو بکەرەوە کە مافی خۆتە؛ نووسین، وێنە و گۆرانییەکان دەبێت لەگەڵ مافی کەسانی تر نەبنە کێشە.',
  ] },
  { h: 'چاودێری', p: [
    'دەتوانین ناوەڕۆک لابەرین، هەژمارێک سنووردار بکەین یان دایبخەین ئەگەر یاساکان نەپارێزرێن. تۆ دەتوانیت پۆست یان کەسێک ڕاپۆرت بکەیت (مینیو ⋯ ← ڕاپۆرت).',
    'ئەکاونتی ئۆتۆماتیک بە نیشانەی 🤖 دیاری دەکرێن.',
  ] },
  { h: 'داخستنی هەژمار', p: ['دەتوانیت هەر کاتێک هەژمارەکەت بسڕیتەوە (ڕێکخستن ← شوێنی مەترسیدار). ئەو هەژمارانەی مەرجەکان دەشکێنن دەتوانین دایانبخەین.'] },
  { h: 'بەرپرسیارێتی', p: ['ڕووپەڵ وەک خۆی پێشکەش دەکرێت و لەوانەیە جار جار کەموکوڕی هەبێت. ناتوانین بەرپرس بین لە ناوەڕۆکی بەکارهێنەرانی تر، بەڵام بەپێی ڕاپۆرتەکان کار دەکەین.'] },
  { h: 'گۆڕانکاری و پەیوەندی', p: ['دەتوانین ئەم مەرجانە نوێ بکەینەوە؛ گۆڕانکارییە گەورەکان لەسەر ڕووپەڵ ڕادەگەیەنرێن. پرسیار و ڕاپۆرت: ' + EMAIL] },
]

export default function Page() {
  return <LegalDoc title="Şertên Xizmetê · مەرجەکانی خزمەتگوزاری" ku={KU} so={SO} />
}
