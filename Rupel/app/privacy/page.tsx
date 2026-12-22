import LegalDoc, { type Sec } from '../legal/LegalDoc'

export const metadata = { title: 'Rûpel — Parastina Nehêniyê · پاراستنی تایبەتمەندی' }

const EMAIL = 'info@rupel.app'

const KU: Sec[] = [
  { h: 'Em kî ne', p: ['Rûpel tora civakî ya kurdî ye (rupel.app). Ji bo her pirsê der barê daneyên te de: ' + EMAIL] },
  { h: 'Em çi daneyan berhev dikin', p: [
    'Dema tu hesab çêdikî: E-Mail û şîfre (şîfre bi awayekî ewle tê tomarkirin, em nikarin bixwînin), navê bikarhêner û navê xuya.',
    'Tiştên tu bi xwe dinivîsî an dixî: post, bersiv, bijare, wêne, bio û strana profîlê.',
    'Dema tu radiwestî: mîhengên te (zarave, rewşa agahdariyê), lîsteya astengan û raporên te.',
    'Eger tu agahdariyên cîhazê (Push) çalak bikî: navnîşana ku gerok ji bo agahdariyê dide me.',
    'Eger tu di lîsteya li bendê de tomar bibî: E-Maila te.',
  ] },
  { h: 'Çi tê berhevkirin NE', p: [
    'Em reklamên kesane nîşan nadin û daneyên te nafiroşin.',
    'Hejmarkera serdanan tenê rojane û bi giştî dihejmêre (rûpel û hejmar). IP, navê te an tiştekî kesane nayê tomarkirin.',
  ] },
  { h: 'Postên giştî', p: ['Post, bersiv û profîla te ji bo her kesî xuya ne. Tiştekî ku tu naxwazî giştî bibe nenivîse.'] },
  { h: 'Hesabên otomatîk 🤖', p: ['Hin hesabên Rûpelê otomatîk in (wekî pirsa rojê an gotinên pêşiyan) û bi nîşana 🤖 têne diyarkirin. Ew ne kesên rast in.'] },
  { h: 'Kî daneyan digire', p: [
    'Daneyên te li ser xizmetên Supabase (danegeh û têketin) û Vercel (mêvandariya malperê) têne parastin.',
    'Ji bo agahdariyên Push, gerokên te (Google, Apple, Mozilla) navnîşana agahdariyê bi kar tînin.',
    'Dema tu girêdan, stran an vîdyoyek di postê de dixî, serverê me dikare ji wê malperê (wekî Deezer, Apple Music, YouTube) kurtezanyariyê bigire.',
    'Dema tu li stranekê digerî, nivîsa ku tu dinivîsî bi riya serverê me ji YouTube (Google) re tê şandin da ku encam bên dîtin. Em vê nivîsê ne bi navê te ne jî li cem xwe tomar dikin.',
    'Dema postek vîdyoyeke TikTok, Instagram an Facebook dihewîne û nêzîkî ekranê dibe, lejkera wê malperê di nav postê de tê barkirin û dikare cookie û agahdariyên teknîkî ji te bigire. YouTube tenê piştî tikandinê tê barkirin.',
  ] },
  { h: 'Cookie û depoya gerokê', p: ['Em tenê tiştên pêwîst di gerokê de tomar dikin: têketina te, zarave, moda ronahî/tarî, bijare û mîhengan. Em cookieyên reklamê an şopandinê bi kar neynin.'] },
  { h: 'Mafên te', p: [
    'Tu dikarî daneyên xwe bibînî, rast bikî û hesabê xwe jê bibî (Mîheng → Cihê metirsîdar). Jêbirin tevahî ye û nayê paşvekişandin.',
    'Ji bo her daxwazê ji me re binivîse: ' + EMAIL + '. Tu her wiha dikarî ji rayedara parastina daneyan a welatê xwe (li Awistiryayê: Datenschutzbehörde) giliyê bikî.',
  ] },
  { h: 'Temen', p: ['Rûpel ji bo kesên 14 salî û mezintir e. Eger temenê te ji 14 kêmtir e, hesab çênekî.'] },
  { h: 'Guherîn', p: ['Em dikarin vê rûpelê nû bikin. Guherînên mezin dê li ser Rûpelê werin diyarkirin.'] },
]

const SO: Sec[] = [
  { h: 'ئێمە کێین', p: ['رووپەل تۆڕی کۆمەڵایەتیی کوردییە (rupel.app). بۆ هەر پرسیارێک دەربارەی زانیارییەکانت: ' + EMAIL] },
  { h: 'چ زانیارییەک کۆدەکەینەوە', p: [
    'کاتێک هەژمار دروست دەکەیت: E-Mail و وشەی نهێنی (وشەی نهێنی بە شێوەیەکی پارێزراو هەڵدەگیرێت و ئێمە ناتوانین بیخوێنینەوە)، ناوی بەکارهێنەر و ناوی دیار.',
    'ئەوەی خۆت دەینووسیت یان دەیکەیت: پۆست، وەڵام، دڵخوازەکان، وێنە، بایۆ و گۆرانیی پڕۆفایل.',
    'کاتێک بەکاری دەهێنیت: ڕێکخستنەکانت (شێوەزار، دۆخی ئاگادارکردنەوە)، لیستی بلۆککراوان و ڕاپۆرتەکانت.',
    'ئەگەر ئاگادارکردنەوەی ئامێر (Push) چالاک بکەیت: ناونیشانێک کە وێبگەڕەکەت بۆ ئاگادارکردنەوە پێمان دەدات.',
    'ئەگەر لە لیستی چاوەڕوانیدا تۆمار بیت: E-Mailەکەت.',
  ] },
  { h: 'چی کۆناکرێتەوە', p: [
    'ڕیکلامی کەسی نیشان نادەین و زانیارییەکانت نافرۆشین.',
    'ژمێرەری سەردانەکان تەنها ڕۆژانە و بە گشتی دەژمێرێت (پەڕە و ژمارە). IP، ناوی تۆ یان هیچ شتێکی کەسی تۆمار ناکرێت.',
  ] },
  { h: 'پۆستی گشتی', p: ['پۆست، وەڵام و پڕۆفایلەکەت بۆ هەموو کەسێک دیارە. ئەوەی نایەوێت گشتی ببێت مەینووسە.'] },
  { h: 'ئەکاونتی ئۆتۆماتیک 🤖', p: ['هەندێک ئەکاونتی رووپەل ئۆتۆماتیکن (وەک پرسیاری ڕۆژ یان gotinên pêşiyan) و بە نیشانەی 🤖 دیاریکراون. ئەوان کەسی ڕاستەقینە نین.'] },
  { h: 'کێ زانیارییەکان هەڵدەگرێت', p: [
    'زانیارییەکانت لەسەر خزمەتگوزاریی Supabase (بنکەدراوە و چوونەژوورەوە) و Vercel (مێوانداریی ماڵپەڕ) پارێزراون.',
    'بۆ ئاگادارکردنەوەی Push، وێبگەڕەکەت (Google، Apple، Mozilla) ناونیشانی ئاگادارکردنەوە بەکار دەهێنێت.',
    'کاتێک بەستەر، گۆرانی یان ڤیدیۆیەک لە پۆستێکدا دادەنێیت، سێرڤەری ئێمە دەتوانێت پوختەی زانیاری لەو ماڵپەڕە (وەک Deezer، Apple Music، YouTube) وەربگرێت.',
    'کاتێک بەدوای گۆرانییەکدا دەگەڕێیت، ئەو نووسینەی دەینووسیت لە ڕێگەی سێرڤەری ئێمەوە بۆ YouTube (Google) دەنێردرێت تا ئەنجامەکان بدۆزرێنەوە. ئێمە ئەم نووسینە بە ناوی تۆوە یان لای خۆمان تۆمار ناکەین.',
    'کاتێک پۆستێک ڤیدیۆی TikTok، Instagram یان Facebook لەخۆ دەگرێت و نزیک شاشە دەبێتەوە، لێدەرەکەی ئەو ماڵپەڕە لەناو پۆستەکەدا بار دەکرێت و دەتوانێت کووکی و زانیاری تەکنیکی لە تۆ وەربگرێت. YouTube تەنها دوای کلیککردن بار دەکرێت.',
  ] },
  { h: 'کووکی و پاشەکەوتی وێبگەڕ', p: ['تەنها ئەوەی پێویستە لە وێبگەڕدا هەڵدەگرین: چوونەژوورەوەکەت، شێوەزار، دۆخی ڕووناک/تاریک، دڵخوازەکان و ڕێکخستنەکان. کووکیی ڕیکلام یان شوێنکەوتن بەکار ناهێنین.'] },
  { h: 'مافەکانت', p: [
    'دەتوانیت زانیارییەکانت ببینیت، ڕاستیان بکەیتەوە و هەژمارەکەت بسڕیتەوە (ڕێکخستن ← شوێنی مەترسیدار). سڕینەوە تەواوە و ناگەڕێتەوە.',
    'بۆ هەر داواکارییەک بۆمان بنووسە: ' + EMAIL + '. هەروەها دەتوانیت لای دەسەڵاتی پاراستنی زانیاریی وڵاتەکەت (لە نەمسا: Datenschutzbehörde) سکاڵا تۆمار بکەیت.',
  ] },
  { h: 'تەمەن', p: ['رووپەل بۆ کەسانی ١٤ ساڵ و سەرووترە. ئەگەر تەمەنت لە ١٤ کەمترە، هەژمار دروست مەکە.'] },
  { h: 'گۆڕانکاری', p: ['ڕەنگە ئەم پەڕەیە نوێ بکەینەوە. گۆڕانکارییە گەورەکان لەسەر رووپەل ڕادەگەیەنرێن.'] },
]

export default function Page() {
  return <LegalDoc title="Parastina Nehêniyê · پاراستنی تایبەتمەندی" ku={KU} so={SO} />
}
