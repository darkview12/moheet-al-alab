/**
 * Muheet Games (محيط الألعاب) — Multi-Source Global Game Release Calendar Sync
 * Primary Sources:
 *   1. IGDB API (Twitch) — auto-enabled when IGDB_CLIENT_ID & IGDB_CLIENT_SECRET are set
 *   2. RAWG.io API — supplemental metadata & coverage (clickable attribution required by ToS)
 *   3. VERIFIED_OVERRIDES — explicit official announcements correcting lagged database records
 *
 * Automated Hygiene:
 *   - Permanent canonical slug IDs (never change when switching primary API sources!)
 *   - Canonical deduplication (strips edition/year/studio parentheticals & normalizes Roman numerals)
 *   - Filters NSFW/erotic content at source (IGDB theme 42 + keyword safety filter)
 *   - Filters Deluxe/Collector's editions, patches, and game updates (e.g. "Update 2.0")
 *   - Rejects year-end (-12-31) AND end-of-quarter (-03-31, -06-30, -09-30) placeholder dates
 *     when coarse release windows exist; strips stale <= 2026 releaseWindow labels
 *   - Stores date-only releaseDate ("YYYY-MM-DD") to prevent UTC -1 day shifts across timezones
 *   - Uses fast, crisp t_cover_big covers for smooth 60 FPS mobile scrolling
 *
 * Output: src/data/liveCache.json & public/data/liveCache.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'src', 'data', 'liveCache.json');
const PUBLIC_OUT_FILE = path.join(ROOT, 'public', 'data', 'liveCache.json');
const DETAILS_CACHE_FILE = path.join(ROOT, 'src', 'data', 'gameDetailsCache.json');

// Arabic & Saudi gamer colloquial aliases for instant Arabic search
const ARABIC_SEARCH_ALIASES = [
  [/grand theft auto|gta/i, ['قراند', 'جي تي اي', 'حرامي السيارات']],
  [/resident evil/i, ['ريزدنت ايفل', 'ريزدنت إيفل', 'رزدنت ايفل', 'الشر المقيم']],
  [/final fantasy/i, ['فاينل فانتسي', 'فاينل فانتازي', 'الخيال النهائي']],
  [/the witcher|witcher/i, ['ويتشر', 'ذا ويتشر', 'الساحر']],
  [/god of war/i, ['قود اوف وور', 'جود اوف وور', 'إله الحرب', 'اله الحرب']],
  [/tomb raider/i, ['تومب رايدر', 'لارا كروفت', 'غزاة القبور']],
  [/fable/i, ['فيبل']],
  [/state of decay/i, ['ستيت اوف ديكاي', 'حالة الانحلال']],
  [/silent hill/i, ['سايلنت هيل', 'التل الصامت']],
  [/metal gear/i, ['ميتال قير', 'ميتال جير']],
  [/\bmetro\b/i, ['ميترو', 'مترو']],
  [/\bmetroid\b/i, ['ميترويد', 'مترويد']],
  [/persona/i, ['بيرسونا', 'برسونا']],
  [/\balien\b/i, ['الين', 'ايلين', 'الفضائي']],
  [/tropico/i, ['تروبيكو']],
  [/witchbrook/i, ['ويتش بروك', 'مدرسة السحر']],
  [/armatus/i, ['ارماتوس', 'أرماتوس']],
  [/ananta/i, ['انانتا', 'أنانتا']],
  [/outward/i, ['اوتوارد', 'أوتوارد']],
  [/danganronpa/i, ['دانغانرونبا', 'دانجانرونبا', 'دانقانرونبا']],
  [/squadron\s*42/i, ['سكوادرون', 'السرب 42']],
  [/cyberpunk/i, ['سايبربانك', 'سايبر بانك']],
  [/\bdark souls\b/i, ['دارك سولز', 'سولز']],
  [/\belden ring\b/i, ['الدن رينق', 'الدن رينج']],
  [/call of duty/i, ['كول اوف ديوتي', 'كود']],
  [/battlefield/i, ['باتلفيلد', 'باتل فيلد']],
  [/assassin'?s creed/i, ['اساسنز كريد', 'أساسنز كريد', 'عقيدة القتلة']],
  [/far cry/i, ['فار كراي']],
  [/star wars/i, ['ستار وورز', 'حرب النجوم']],
  [/\bmarvel\b/i, ['مارفل']],
  [/\biron\s*man\b/i, ['ايرون مان', 'آيرون مان', 'الرجل الحديدي']],
  [/\bspider-?man\b/i, ['سبايدرمان', 'الرجل العنكبوت']],
  [/\bwolverine\b/i, ['وولفرين']],
  [/\binjustice\b/i, ['انجستس', 'إنجستس']],
  [/\bspyro\b/i, ['سبايرو']],
  [/\buntil dawn\b/i, ['انتيل داون', 'أنتيل داون', 'حتى الفجر']],
  [/\bkena\b/i, ['كينا']],
  [/\bgame of thrones\b/i, ['صراع العروش', 'قيم اوف ثرونز', 'جيم اوف ثرونز']],
  [/\blego\b/i, ['ليقو', 'ليجو', 'ليغو']],
  [/\bskylines\b/i, ['سكاي لاينز', 'سكايلاينز']],
  [/\bmega\s*man\b/i, ['ميجا مان', 'ميقا مان', 'ميجامان']],
  [/\bcaptain america\b/i, ['كابتن امريكا', 'كابتن أمريكا']],
  [/\bblack panther\b/i, ['بلاك بانثر', 'النمر الأسود']],
  [/\bintergalactic\b/i, ['انترجالاكتيك', 'إنترجالاكتيك']],
  [/\bexodus\b/i, ['إكسودس', 'اكسودس']],
  [/\bontos\b/i, ['أونتوس', 'اونتوس']],
  [/\bthe expanse\b/i, ['ذا اكسبانس', 'ذا إكسبانس']],
  [/batman/i, ['باتمان', 'الرجل الوطواط']],
  [/mario/i, ['ماريو', 'سوبر ماريو']],
  [/zelda/i, ['زيلدا', 'اسطورة زيلدا']],
  [/pok[eé]mon/i, ['بوكيمون']],
  [/kirby/i, ['كيربي']],
  [/sonic/i, ['سونيك']],
  [/monster hunter/i, ['مونستر هانتر', 'صياد الوحوش']],
  [/street fighter/i, ['ستريت فايتر']],
  [/tekken/i, ['تيكن', 'تكن']],
  [/mortal kombat/i, ['مورتال كومبات']],
  [/forza/i, ['فورزا']],
  [/gran turismo/i, ['قران توريزمو', 'جران توريزمو']],
  [/house flipper/i, ['هاوس فليبر', 'تجديد المنازل']],
  [/hollow knight/i, ['هولو نايت', 'الفارس الأجوف']],
  [/lords of the fallen/i, ['لوردز اوف ذا فولن', 'سادة الساقطين']],
  [/wolf among us/i, ['الذئب بيننا', 'وولف امونق اس']],
  [/judas/i, ['جوداس', 'يهوذا']],
  [/clockwork revolution/i, ['كلوك وورك', 'ثورة الساعة']],
  [/no rest for the wicked/i, ['نو ريست فور ذا ويكد']],
  [/panzer dragoon/i, ['بانزر دراجون', 'بانزر دراقون']],
  [/broken sword/i, ['بروكن سورد', 'السيف المكسور']],
  [/titan quest/i, ['تيتان كويست']],
  [/trine/i, ['تراين']],
  [/wo long/i, ['وو لونغ', 'وو لونج']],
  [/atelier/i, ['اتيلير', 'أتيلير']],
  [/muramasa/i, ['موراماسا']],
  [/cassette beasts/i, ['كاسيت بيستس']],
  [/kingdom hearts/i, ['كينقدوم هارتس', 'كينجدوم هارتس', 'مملكة القلوب']],
  [/castlevania/i, ['كاسلفانيا', 'كاستلفانيا']],
  [/diablo/i, ['ديابلو']],
  [/\bdoom\b/i, ['دوم']],
  [/\bhalo\b/i, ['هالو', 'هيلو']],
  [/gears of war/i, ['قيرز اوف وور', 'جيرز اوف وور']],
  [/dragon quest/i, ['دراجون كويست', 'دراقون كويست']],
  [/yakuza|like a dragon/i, ['ياكوزا', 'لايك ا دراجون']],
  [/gundam/i, ['قاندام', 'جاندام', 'غاندام']],
  [/on[e\s]*piece/i, ['ون بيس']],
  [/naruto/i, ['ناروتو']],
  [/dragon ball/i, ['دراقون بول', 'دراغون بول']],
  [/subnautica/i, ['سابنوتيكا', 'سبنوتيكا']],
  [/arknights/i, ['اركنايتس', 'أركنايتس']],
  [/bioshock/i, ['بايوشوك']],
  [/borderlands/i, ['بوردرلاندز']],
  [/mafia/i, ['مافيا']],
  [/fallout/i, ['فول اوت', 'فول أوت']],
  [/elder scrolls|skyrim/i, ['الدر سكرولز', 'سكايرم']],
  [/mass effect/i, ['ماس ايفيكت', 'ماس ايفكت']],
  [/little nightmares/i, ['ليتل نايتميرز', 'كوابيس صغيرة']],
  [/pragmata/i, ['براغماتا', 'براقماتا']],
  [/\bcontrol\b/i, ['كنترول']],
  [/the end of history/i, ['نهاية التاريخ']],
  [/\bremake\b/i, ['ريميك']],
  [/\bremaster(?:ed)?\b|\breforged\b/i, ['ريماستر']],
  [/soccer|football|fifa|fc\s*2/i, ['فيفا', 'كرة قدم', 'كورة']],
  [/nba|basketball/i, ['سلة', 'كرة سلة']],
];

function getArabicAliases(title = '') {
  const aliases = new Set();
  for (const [pattern, list] of ARABIC_SEARCH_ALIASES) {
    if (pattern.test(title)) {
      for (const a of list) aliases.add(a);
    }
  }
  return [...aliases];
}

function pickTrailerUrl(videos = []) {
  if (!Array.isArray(videos) || videos.length === 0) return null;
  const valid = videos.filter((v) => v?.video_id);
  if (!valid.length) return null;
  const best = valid.find((v) => /official.*trailer|launch.*trailer|trailer/i.test(v.name || '')) || valid[0];
  return `https://www.youtube.com/watch?v=${best.video_id}`;
}

const HEADERS = {
  'User-Agent': 'MuheetGames/1.3 (Arabic global game release calendar)',
  Accept: 'application/json',
};

const EXCLUDED_GAME_IDS = new Set([
  'rawg-490430', // Prince of Persia: The Sands of Time Remake — canceled by Ubisoft (Jan 2026)
  'rawg-264720', // Gerenimot — online drawing website (not a video game release)
  'igdb-322835', // Haunted by Femboy — NSFW adult entry
]);

const EXCLUDED_TITLE_KEYS = new Set([
  'princeofpersiathesandsoftimeremake',
  'gerenimot',
  'hauntedbyfemboy',
  'splashgirls',
  'beautifulsakurafitnessclub2',
]);

const DLC_GAME_IDS = new Set([
  'rawg-1021186',
  'rawg-1021183',
  'rawg-1018013',
]);

const DLC_TITLE_KEYS = new Set([
  'forzahorizon6racersparadise',
  'residentevilrequiemechoesofspencer',
  'thewitcher3songsofthepast',
  'houseflipper2pets',
]);

// Title-level official overrides applied regardless of source (IGDB or RAWG)
const VERIFIED_OVERRIDES_BY_TITLE = {
  fable: {
    releaseDate: '2027-02-23', // Official general release (Feb 18 is premium early access)
    releaseWindow: null,
    tba: false,
  },
  finalfantasyviirevelation: {
    releaseDate: '2027-04-08', // Official PlayStation Blog announcement
    releaseWindow: null,
    tba: false,
    platforms: ['PS5', 'Xbox', 'Switch 2', 'PC'], // Does NOT release on original Switch
  },
  stateofdecay3: {
    releaseDate: '2027-03-02', // Early Access on PC only
    releaseWindow: null,
    tba: false,
    isEarlyAccess: true,
    platforms: ['PC'],
  },
  clutch: {
    releaseDate: '2027-03-08', // Official Gematsu announcement
    releaseWindow: null,
    tba: false,
  },
  norestforthewicked: {
    releaseDate: null,
    tba: true,
    releaseWindow: 'مارس 2027',
  },
  squadron42: {
    releaseDate: '2027-06-30', // Confirmed official release date
    releaseWindow: null,
    tba: false,
  },
  houseflipper2pets: {
    releaseDate: '2027-02-11', // Official Steam store page
    releaseWindow: null,
    tba: false,
    isDlc: true,
  },
  witchbrook: {
    releaseDate: '2027-01-28',
    releaseWindow: null,
    tba: false,
    platforms: ['PC', 'PS5', 'Xbox', 'Switch', 'Switch 2'],
    developers: ['Chucklefish', 'Robotality'],
    publishers: ['Chucklefish'],
  },
  panzerdragoonzweiremake: {
    releaseDate: '2027-01-21',
    releaseWindow: null,
    tba: false,
    platforms: ['PS5', 'Xbox', 'Switch 2', 'PC'],
  },
  panzerdragooniizweiremake: {
    releaseDate: '2027-01-21',
    releaseWindow: null,
    tba: false,
    platforms: ['PS5', 'Xbox', 'Switch 2', 'PC'],
  },
  brokenswordthesmokingmirrorreforged: {
    releaseDate: '2027-01-21',
    releaseWindow: null,
    tba: false,
    platforms: ['PC', 'PS5', 'Xbox', 'Switch', 'Switch 2'],
  },
  usualjune: {
    releaseDate: '2027-01-20',
    releaseWindow: null,
    tba: false,
  },
  prisonofhusks: {
    releaseDate: '2027-01-27',
    releaseWindow: null,
    tba: false,
    platforms: ['PC', 'PS5'],
  },
  outward2: {
    releaseDate: '2027-02-08',
    releaseWindow: null,
    tba: false,
    isEarlyAccess: true,
    platforms: ['PC'],
  },
  dabalandofwaterscar: {
    releaseDate: null,
    tba: true,
    releaseWindow: 'ربيع 2027',
  },
  tombraidercatalyst: {
    releaseDate: null,
    tba: true,
    releaseWindow: '2028',
  },
  metroidravenous: {
    platforms: ['Switch 2'],
    developers: ['MercurySteam', 'Nintendo EPD'],
    publishers: ['Nintendo'],
  },
  eternalanima: {
    platforms: ['Switch 2', 'PS5', 'Xbox', 'PC'],
    developers: ['Marvelous'],
    publishers: ['Marvelous'],
  },
  gundamrogueorbit: {
    platforms: ['PS5', 'Xbox', 'PC'],
    publishers: ['Bandai Namco Entertainment'],
  },
  alienisolation2: {
    releaseDate: null,
    tba: true,
    platforms: ['PC', 'PS5', 'Xbox', 'Switch 2'],
    developers: ['Creative Assembly'],
    publishers: ['SEGA'],
  },
  thewitcher3songsofthepast: {
    title: 'The Witcher 3: Songs of the Past',
    isDlc: true,
    releaseDate: null,
    tba: true,
    releaseWindow: '2027',
    platforms: ['PC', 'PS5', 'Xbox', 'Switch 2'],
    developers: ['CD Projekt Red', "Fool's Theory"],
    publishers: ['CD Projekt Red'],
  },
  forzahorizon6racersparadise: {
    isDlc: true,
    releaseDate: '2027-01-21',
    tba: false,
    platforms: ['PS5', 'Xbox', 'PC'],
  },
  residentevilrequiemechoesofspencer: {
    isDlc: true,
    releaseDate: '2027-03-19',
    tba: false,
    platforms: ['PS5', 'Xbox', 'Switch 2', 'PC'],
    developers: ['Capcom'],
    publishers: ['Capcom'],
    descriptionAr:
      'إضافة قصصية رسمية للعبة Resident Evil Requiem تدور أحداثها في شتاء عام 2021، حيث تنطلق فرقة Hound Wolf Squad بقيادة كريس ريدفيلد في مهمة خطيرة للعثور على مؤسس شركة Umbrella، أوزويل سبنسر، واستخراجه.',
  },
  ananta: {
    developers: ['Naked Rain'],
    publishers: ['NetEase Games'],
  },
};

// Verified official games missing from query window (e.g. leaving Early Access in Jan 2027)
const SUPPLEMENTAL_GAMES = [
  {
    rawgId: null,
    igdbId: 310154,
    title: 'The End of History',
    cover: 'https://images.igdb.com/igdb/image/upload/t_cover_big/cob04c.jpg',
    screenshots: [
      'https://images.igdb.com/igdb/image/upload/t_screenshot_med/sc10snn.jpg',
      'https://images.igdb.com/igdb/image/upload/t_screenshot_med/sc10sno.jpg',
      'https://images.igdb.com/igdb/image/upload/t_screenshot_med/sc10snd.jpg',
      'https://images.igdb.com/igdb/image/upload/t_screenshot_med/sc10sne.jpg',
    ],
    genre: 'استراتيجية • تقمص أدوار',
    developers: ['Tatamibeya'],
    publishers: ['WorldMap', 'WhisperGames'],
    releaseDate: '2027-01-11', // Official v1.0 launch (Gematsu)
    releaseWindow: null,
    tba: false,
    isDlc: false,
    isEarlyAccess: false,
    platforms: ['PC', 'PS5', 'Xbox'],
    rating: null,
    descriptionAr:
      'لعبة تقمص أدوار واستراتيجية في عالم مفتوح مستوحى من العصور الوسطى. تبدأ رحلتك كمغامر مجهول تتقاطع مصائره مع شخصيات متعددة تتنازع بين التعاون والخيانة، ولك مطلق الحرية في اختيار طريقك داخل العالم.',
  },
];

// Clean, natural Arabic translation polish rules
const TEXT_POLISH_RULES = [
  [/Panzer Dragoon Zwei:\s*Remake DEMO\s*متاح هنا\s*/gi, ''],
  [/لعبة إطلاق نار كلاسيكية على السكك الحديدية/g, 'لعبة تصويب موجهة المسار كلاسيكية'],
  [/مطلق النار الديناميكي على السكك الحديدية/g, 'التصويب الديناميكي موجه المسار'],
  [/إطلاق نار على السكك الحديدية/g, 'تصويب موجه المسار'],
  [/على السكك الحديدية/g, 'موجهة المسار'],
  [/العدو،\s*إلهة القصاص،\s*خرج عن نطاق السيطرة/g, 'نيميسيس، إلهة الانتقام، خرجت عن السيطرة'],
  [/العدو،\s*إلهة القصاص/g, 'نيميسيس، إلهة الانتقام'],
  [/^The Arctic Calls\.?\s*/i, 'نداء القطب الشمالي. '],
  [/يقوم يونيو بالتحقيق/g, 'تقوم جون بالتحقيق'],
  [/بتسوية الفريق/g, 'بمستوطنة الفريق'],
  [/تسوية الفريق/g, 'مستوطنة الفريق'],
  [/هو فيلم إثارة غامض/g, 'هي لعبة إثارة وغموض'],
  [/في فيلم\s*[""«]([^""»]+)[""»]/g, 'في لعبة «$1»'],
  [/تدور أحداث الفيلم في/g, 'تدور أحداث اللعبة في'],
  [/فيلم زراعي جريء/g, 'لعبة زراعة جريئة'],
  [/بناء سطح السفينة/g, 'بناء مجموعة البطاقات'],
  [/سطح السفينة/g, 'مجموعة البطاقات'],
  [/قتال الكلاب/g, 'القتال الجوي'],
  [/سفينة رأسمالية/g, 'سفينة حربية ضخمة'],
  [/سفن رأسمالية/g, 'سفن حربية ضخمة'],
  [/\s+([،.؛:!؟])/g, '$1'],
  [/\s{2,}/g, ' '],
];

const PLATFORM_MAP = {
  'PlayStation 5': 'PS5',
  'PlayStation 4': 'PS4',
  'Xbox Series S/X': 'Xbox',
  'Xbox One': 'Xbox',
  PC: 'PC',
  'Nintendo Switch': 'Switch',
  'Nintendo Switch 2': 'Switch 2',
  iOS: 'iOS',
  Android: 'Android',
};

const IGDB_PLATFORM_MAP = {
  167: 'PS5',
  48: 'PS4',
  169: 'Xbox',
  49: 'Xbox',
  6: 'PC',
  130: 'Switch',
  508: 'Switch 2',
  39: 'iOS',
  34: 'Android',
};

const GENRE_AR = {
  Action: 'أكشن',
  Adventure: 'مغامرة',
  RPG: 'تقمص أدوار',
  'Role-playing (RPG)': 'تقمص أدوار',
  Shooter: 'تصويب',
  Strategy: 'استراتيجية',
  'Real Time Strategy (RTS)': 'استراتيجية فورية',
  'Turn-based strategy (TBS)': 'استراتيجية أدوار',
  Sports: 'رياضة',
  Sport: 'رياضة',
  Racing: 'سباقات',
  Simulation: 'محاكاة',
  Simulator: 'محاكاة',
  Puzzle: 'ألغاز',
  Indie: 'ألعاب مستقلة',
  Platformer: 'منصات',
  Platform: 'منصات',
  Fighting: 'قتال',
  Horror: 'رعب',
  Casual: 'ترفيه خفيف',
  Arcade: 'آركيد',
  Family: 'عائلية',
  'Board Games': 'ألعاب لوحية',
  'Card & Board Game': 'بطاقات وألعاب لوحية',
  Educational: 'تعليمية',
  Card: 'بطاقات',
  'Massively Multiplayer': 'لعب جماعي ضخم',
  'Multi-player Online Battle Arena': 'ساحة معارك جماعية',
  'Multiplayer Online Battle Arena': 'ساحة معارك جماعية',
  MOBA: 'ساحة معارك جماعية',
  'Visual Novel': 'رواية بصرية',
  Music: 'موسيقية',
  Rhythm: 'إيقاعية',
  Stealth: 'تسلل',
  Survival: 'بقاء',
  Sandbox: 'عالم حر',
  'Open World': 'عالم مفتوح',
  "Hack and slash/Beat 'em up": 'قتال سريع',
  Tactical: 'تكتيكية',
  'Point-and-click': 'تأشير ونقر',
  Quiz: 'مسابقات',
  'Quiz/Trivia': 'أسئلة ومعلومات',
  Pinball: 'بينبول',
};

const MONTHS_AR = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

function loadEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (key && !process.env[key]) process.env[key] = val;
  }
}

function loadDetailsCache() {
  try {
    if (fs.existsSync(DETAILS_CACHE_FILE)) {
      return JSON.parse(fs.readFileSync(DETAILS_CACHE_FILE, 'utf8')) || {};
    }
  } catch {
    // Ignore corrupted cache
  }
  return {};
}

function saveDetailsCache(cache) {
  fs.mkdirSync(path.dirname(DETAILS_CACHE_FILE), { recursive: true });
  fs.writeFileSync(DETAILS_CACHE_FILE, JSON.stringify(cache, null, 2), 'utf8');
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchJson(url, options = {}, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      headers: { ...HEADERS, ...(options.headers || {}) },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function getRiyadhTodayDateStr() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Riyadh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function addDaysToDateStr(dateStr, days) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Canonical title normalization for permanent IDs and duplicate elimination:
 *   - Strips trailing parentheticals like "(2027)" or "(Archetype Entertainment)"
 *   - Strips known subtitle qualifiers like "Wild Hunt -" on DLC entries
 *   - Normalizes trailing/standalone Roman numerals (II -> 2, III -> 3, IV -> 4, V -> 5, VI -> 6)
 */
function canonicalTitleClean(title = '') {
  return String(title || '')
    .replace(/\s*\([^)]*\)\s*$/g, '')
    .replace(/\bwild hunt\s*[-:]\s*/gi, '')
    .replace(/\bVI\b/g, '6')
    .replace(/\bIV\b/g, '4')
    .replace(/\bIII\b/g, '3')
    .replace(/\bII\b/g, '2')
    .replace(/\bV\b(?=\s|$)/g, '5')
    .trim();
}

function normalizeTitleKey(title = '') {
  return canonicalTitleClean(title)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Permanent, human-readable slug ID immune to switching primary APIs (IGDB/RAWG/Steam).
 */
function makeStableSlugId(title = '') {
  const slug = canonicalTitleClean(title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || `game-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeDateOnly(raw) {
  if (!raw) return null;
  const match = String(raw).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

function isYearEndPlaceholder(dateOnly) {
  return Boolean(dateOnly && dateOnly.endsWith('-12-31'));
}

function isQuarterEndPlaceholder(dateOnly) {
  return Boolean(dateOnly && /-(03-31|06-30|09-30|12-31)$/.test(dateOnly));
}

function sanitizeReleaseWindow(win, todayYear) {
  if (!win) return null;
  const m = String(win).match(/(20\d{2})/);
  if (m && Number(m[1]) < todayYear + 1) {
    // Drop stale 2026 / Q4 2026 labels when year is ending (Dec 30, 2026)
    return null;
  }
  return win;
}

function formatGameTitle(raw = '') {
  const name = String(raw || '').trim();
  if (!name) return name;
  if (/^[a-z0-9\s:'\-!&.,]+$/.test(name) && name === name.toLowerCase()) {
    return name.replace(/\b([a-z])/g, (ch) => ch.toUpperCase());
  }
  if (name.includes(' ') && /^[A-Z0-9\s:'\-!&.,]+$/.test(name) && name.length > 10) {
    return name
      .toLowerCase()
      .replace(/\b([a-z])/g, (ch) => ch.toUpperCase())
      .replace(/\b(Of|The|And|In|To|For|At|On|A|An)\b/g, (w, _m, offset) =>
        offset === 0 ? w : w.toLowerCase()
      );
  }
  return name;
}

function mapGenresToArabic(rawGenres = []) {
  const mapped = rawGenres
    .map((g) => GENRE_AR[g?.name || g] || null)
    .filter(Boolean);
  return [...new Set(mapped)].slice(0, 2).join(' • ') || 'ألعاب فيديو';
}

function polishArabicText(text = '') {
  let out = String(text || '').trim();
  for (const [pattern, replacement] of TEXT_POLISH_RULES) {
    out = out.replace(pattern, replacement);
  }
  return out.trim();
}

function isLikelyDlcTitle(title = '') {
  return /\b(DLC|Expansion|Season Pass|Story Pack)\b/i.test(title);
}

function isEditionOrUpdateEntry(title = '') {
  return (
    /\b(Deluxe Edition|Digital Deluxe|Ultimate Edition|Collector'?s Edition|Premium Edition|Gold Edition|Limited Edition|Special Edition|DX Pack|Limited Set|Premium Box|Exclusive Set|Combo Set)\b/i.test(
      title
    ) || /\b(Update|Patch|Version)\s*\d+(\.\d+)?\b/i.test(title)
  );
}

function isNsfwEntry(title = '', desc = '', themes = []) {
  if (Array.isArray(themes) && themes.includes(42)) return true; // IGDB Erotic theme
  return /\b(nsfw|hentai|erotic|porn|femboy|sex with|adult only|18\+|explicit sexual|beautiful sakura|splash girls)\b/i.test(
    `${title} ${desc}`
  );
}

function isLikelyNonGameEntry(title = '', rawDesc = '', platforms = []) {
  if (!platforms.length && /https?:\/\//i.test(rawDesc || '')) return true;
  if (/pictionary/i.test(rawDesc || '') && !platforms.length) return true;
  return false;
}

function humanWindowToArabic(human = '') {
  const h = String(human || '').trim();
  if (!h || /^TBD$/i.test(h)) return null;
  let m = h.match(/^Q([1-4])\s+(\d{4})$/i);
  if (m) {
    const qMap = { 1: 'الربع الأول', 2: 'الربع الثاني', 3: 'الربع الثالث', 4: 'الربع الرابع' };
    return `${qMap[m[1]]} ${m[2]}`;
  }
  m = h.match(/^(\d{4})$/);
  if (m) return m[1];
  m = h.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (m) {
    const idx = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(
      m[1].slice(0, 3).toLowerCase()
    );
    if (idx !== -1) return `${MONTHS_AR[idx]} ${m[2]}`;
  }
  return null;
}

async function translateToArabic(text = '') {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (/[\u0600-\u06FF]/.test(clean) && (clean.match(/[\u0600-\u06FF]/g) || []).length > clean.length * 0.4) {
    return polishArabicText(clean);
  }
  const truncated =
    clean.length > 1000 ? `${clean.slice(0, clean.lastIndexOf('.', 1000) + 1 || 1000)}` : clean;
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ar&dt=t&q=${encodeURIComponent(truncated)}`;
    const json = await fetchJson(url, {}, 15000);
    const out = Array.isArray(json?.[0]) ? json[0].map((part) => part?.[0] || '').join('') : '';
    return polishArabicText(out);
  } catch (err) {
    console.warn('  ! Translation skipped:', err.message);
    return '';
  }
}

async function translateBatchWithCache(items, detailsCache, limit = 160) {
  let translatedCount = 0;
  for (const item of items) {
    if (item.descriptionAr && item.descriptionAr !== 'لم يُنشر وصف رسمي لهذه اللعبة بعد.') continue;
    if (!item._rawSummary) continue;
    const cached = detailsCache[item._cacheKey];
    if (cached?.descriptionAr) {
      item.descriptionAr = polishArabicText(cached.descriptionAr);
      continue;
    }
    if (translatedCount >= limit) continue;
    const ar = await translateToArabic(item._rawSummary);
    if (ar) {
      item.descriptionAr = ar;
      detailsCache[item._cacheKey] = {
        ...(cached || {}),
        descriptionAr: ar,
        fetchedAt: new Date().toISOString(),
      };
      translatedCount += 1;
      await sleep(70);
    }
  }
  return translatedCount;
}

async function fetchAllPages(baseUrl, maxPages = 3) {
  const all = [];
  for (let page = 1; page <= maxPages; page++) {
    try {
      const json = await fetchJson(`${baseUrl}&page=${page}`);
      const results = json?.results || [];
      all.push(...results);
      if (!json?.next || results.length === 0) break;
      await sleep(180);
    } catch (err) {
      console.warn(`  ! Page ${page} skipped: ${err.message}`);
      break;
    }
  }
  return all;
}

async function fetchRawgScreenshots(apiKey, rawgId, coverUrl) {
  try {
    const json = await fetchJson(
      `https://api.rawg.io/api/games/${rawgId}/screenshots?key=${encodeURIComponent(apiKey)}`
    );
    return (json?.results || [])
      .map((s) => s.image)
      .filter((u) => u && u !== coverUrl)
      .slice(0, 6);
  } catch {
    return [];
  }
}

async function fetchAndCacheDetail(apiKey, rawgId, cache) {
  const key = String(rawgId);
  const existing = cache[key];
  if (existing && existing.descriptionAr !== undefined && existing.fetchedAt && existing.screenshotsFetched) {
    const ageDays = (Date.now() - Date.parse(existing.fetchedAt)) / 86400000;
    if (ageDays < 14 && (existing.descriptionAr || !existing.hasRawDescription)) {
      return existing;
    }
  }

  try {
    const detail = await fetchJson(`https://api.rawg.io/api/games/${rawgId}?key=${encodeURIComponent(apiKey)}`);
    const rawDesc = String(detail?.description_raw || '').trim();
    const descriptionAr = rawDesc ? await translateToArabic(rawDesc) : '';
    const record = {
      hasRawDescription: Boolean(rawDesc),
      rawDescriptionSample: rawDesc.slice(0, 300),
      descriptionAr,
      developers: (detail?.developers || []).map((d) => d.name).filter(Boolean),
      publishers: (detail?.publishers || []).map((p) => p.name).filter(Boolean),
      released: normalizeDateOnly(detail?.released),
      tba: Boolean(detail?.tba),
      screenshotsFetched: existing?.screenshotsFetched || false,
      extraScreenshots: existing?.extraScreenshots || [],
      fetchedAt: new Date().toISOString(),
    };
    cache[key] = record;
    return record;
  } catch (err) {
    console.warn(`  ! Detail fetch failed for RAWG ${rawgId}: ${err.message}`);
    return (
      existing || {
        hasRawDescription: false,
        rawDescriptionSample: '',
        descriptionAr: '',
        developers: [],
        publishers: [],
        released: null,
        tba: false,
      }
    );
  }
}

function resolveIgdbDates(row, today, todayYear) {
  const rds = Array.isArray(row.release_dates) ? row.release_dates : [];

  const coarseRaw = rds
    .filter((rd) => rd.human && rd.date_format !== 0 && rd.date_format !== 7)
    .map((rd) => humanWindowToArabic(rd.human))
    .filter(Boolean);
  const bestCoarse = sanitizeReleaseWindow(coarseRaw[0] || null, todayYear);

  // Only reject year-end placeholders (-12-31) automatically; keep official quarter-end dates like Squadron 42 (2027-06-30)
  const exactUpcoming = rds
    .filter((rd) => rd.date && rd.date_format === 0)
    .map((rd) => new Date(rd.date * 1000).toISOString().slice(0, 10))
    .filter((d) => d >= today && !isYearEndPlaceholder(d))
    .sort();

  if (exactUpcoming.length > 0) {
    return { releaseDate: exactUpcoming[0], releaseWindow: null };
  }

  if (bestCoarse) {
    return { releaseDate: null, releaseWindow: bestCoarse };
  }

  if (row.first_release_date) {
    const frd = new Date(row.first_release_date * 1000).toISOString().slice(0, 10);
    if (isQuarterEndPlaceholder(frd)) {
      const yearWin = sanitizeReleaseWindow(frd.slice(0, 4), todayYear);
      return { releaseDate: null, releaseWindow: yearWin };
    }
    if (frd >= today) {
      return { releaseDate: frd, releaseWindow: null };
    }
  }
  return { releaseDate: null, releaseWindow: null };
}

async function fetchIgdbUpcomingGames(today, endWindow, todayYear, detailsCache) {
  const clientId = process.env.IGDB_CLIENT_ID;
  const clientSecret = process.env.IGDB_CLIENT_SECRET;
  if (!clientId || !clientSecret) return [];

  console.log('  🎮 IGDB credentials active — querying IGDB global release calendar...');
  try {
    const tokenRes = await fetchJson(
      `https://id.twitch.tv/oauth2/token?client_id=${encodeURIComponent(clientId)}&client_secret=${encodeURIComponent(clientSecret)}&grant_type=client_credentials`,
      { method: 'POST' }
    );
    const accessToken = tokenRes?.access_token;
    if (!accessToken) throw new Error('No Twitch access token returned');

    const headers = {
      'Client-ID': clientId,
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
      'Content-Type': 'text/plain',
    };

    const startEpoch = Math.floor(Date.parse(`${today}T00:00:00+03:00`) / 1000);
    const soonEndEpoch = Math.floor(Date.parse(`${addDaysToDateStr(today, 90)}T23:59:59+03:00`) / 1000);
    const endEpoch = Math.floor(Date.parse(`${endWindow}T23:59:59+03:00`) / 1000);
    const fields =
      'fields id,name,summary,game_type,themes,hypes,first_release_date,release_dates.date,release_dates.date_format,release_dates.human,platforms,genres.name,involved_companies.developer,involved_companies.publisher,involved_companies.company.name,cover.image_id,screenshots.image_id,videos.name,videos.video_id,aggregated_rating;';
    const platFilter = 'platforms = (167,48,169,49,6,130,508,39,34)';
    // Do NOT put `themes != (42)` or `game_type != (...)` in IGDB SQL — it drops rows where those fields are null!
    // We filter themes/game_type safely in JavaScript below.
    const EXCLUDED_GAME_TYPES = new Set([3, 5, 6, 7, 13, 14]);

    const q = async (body) => {
      const r = await fetchJson('https://api.igdb.com/v4/games', { method: 'POST', headers, body });
      await sleep(260);
      return Array.isArray(r) ? r : [];
    };

    const hypedRows = await q(
      `${fields} where first_release_date >= ${startEpoch} & first_release_date <= ${endEpoch} & cover != null & ${platFilter}; sort hypes desc; limit 160;`
    );
    const soonRows = await q(
      `${fields} where first_release_date >= ${startEpoch} & first_release_date <= ${soonEndEpoch} & cover != null & platforms = (167,48,169,49,130,508); sort first_release_date asc; limit 140;`
    );
    const soonHypedRows = await q(
      `${fields} where first_release_date >= ${startEpoch} & first_release_date <= ${soonEndEpoch} & cover != null & platforms = (167,48,169,49,130,508) & hypes >= 1; sort hypes desc; limit 160;`
    );
    const mobileRows = await q(
      `${fields} where first_release_date >= ${startEpoch} & first_release_date <= ${endEpoch} & cover != null & platforms = (39,34) & hypes >= 1; sort hypes desc; limit 40;`
    );
    const mobileSoonRows = await q(
      `${fields} where first_release_date >= ${startEpoch} & first_release_date <= ${soonEndEpoch} & cover != null & platforms = (39,34) & release_dates.date_format = 0; sort first_release_date asc; limit 30;`
    );

    const seen = new Set();
    const out = [];
    for (const row of [...hypedRows, ...soonRows, ...soonHypedRows, ...mobileRows, ...mobileSoonRows]) {
      if (!row?.id || !row?.name || !row?.cover?.image_id || seen.has(row.id)) continue;
      seen.add(row.id);

      if (row.game_type != null && EXCLUDED_GAME_TYPES.has(row.game_type)) continue;
      const title = formatGameTitle(row.name);
      const tKey = normalizeTitleKey(title);
      if (EXCLUDED_GAME_IDS.has(`igdb-${row.id}`) || EXCLUDED_TITLE_KEYS.has(tKey)) continue;
      if (isEditionOrUpdateEntry(title)) continue;
      if (isNsfwEntry(title, row.summary, row.themes)) continue;

      const platforms = [...new Set((row.platforms || []).map((pid) => IGDB_PLATFORM_MAP[pid]).filter(Boolean))];
      if (!platforms.length) continue;

      const override = VERIFIED_OVERRIDES_BY_TITLE[tKey] || {};
      const resolved = resolveIgdbDates(row, today, todayYear);
      const releaseDate =
        override.releaseDate !== undefined ? normalizeDateOnly(override.releaseDate) : resolved.releaseDate;
      const releaseWindow =
        override.releaseWindow !== undefined
          ? override.releaseWindow
          : sanitizeReleaseWindow(resolved.releaseWindow, todayYear);

      const developers = (row.involved_companies || [])
        .filter((c) => c.developer && c.company?.name)
        .map((c) => c.company.name);
      const publishers = (row.involved_companies || [])
        .filter((c) => c.publisher && c.company?.name)
        .map((c) => c.company.name);

      const cacheKey = `igdb-${row.id}`;
      const cachedDesc = detailsCache[cacheKey]?.descriptionAr;

      out.push({
        id: makeStableSlugId(override.title || title),
        rawgId: null,
        igdbId: row.id,
        title: override.title || title,
        cover: `https://images.igdb.com/igdb/image/upload/t_cover_big/${row.cover.image_id}.jpg`,
        screenshots: (row.screenshots || [])
          .slice(0, 6)
          .map((s) => `https://images.igdb.com/igdb/image/upload/t_screenshot_med/${s.image_id}.jpg`),
        genre: mapGenresToArabic(row.genres || []),
        developers: override.developers || [...new Set(developers)],
        publishers: override.publishers || [...new Set(publishers)],
        releaseDate,
        releaseWindow,
        tba: !releaseDate,
        isDlc:
          override.isDlc !== undefined
            ? override.isDlc
            : row.game_type === 1 || row.game_type === 2 || DLC_TITLE_KEYS.has(tKey) || isLikelyDlcTitle(title),
        isEarlyAccess: Boolean(override.isEarlyAccess),
        platforms: override.platforms ? [...new Set(override.platforms)] : platforms,
        rating: row.aggregated_rating ? Math.round(row.aggregated_rating) : null,
        trailerUrl: pickTrailerUrl(row.videos),
        searchAliases: getArabicAliases(override.title || title),
        descriptionAr: polishArabicText(override.descriptionAr || cachedDesc || ''),
        _rawSummary: String(row.summary || '').trim(),
        _cacheKey: cacheKey,
      });
    }

    console.log(`  ✓ Collected ${out.length} clean upcoming games from IGDB`);
    return out;
  } catch (err) {
    console.warn(`  ! IGDB sync skipped: ${err.message}`);
    return [];
  }
}

async function fetchRawgGames(apiKey, today, endWindow, todayYear, detailsCache) {
  const byAdded = await fetchAllPages(
    `https://api.rawg.io/api/games?key=${encodeURIComponent(apiKey)}&dates=${today},${endWindow}&ordering=-added&page_size=40`,
    3
  );
  const byReleased = await fetchAllPages(
    `https://api.rawg.io/api/games?key=${encodeURIComponent(apiKey)}&dates=${today},${endWindow}&ordering=released&page_size=40`,
    2
  );
  const byMobile = await fetchAllPages(
    `https://api.rawg.io/api/games?key=${encodeURIComponent(apiKey)}&dates=${today},${endWindow}&platforms=3,21&ordering=-added&page_size=40`,
    1
  );

  const seenRawg = new Set();
  const rawList = [];
  for (const g of [...byAdded, ...byReleased, ...byMobile]) {
    if (!g?.id || seenRawg.has(g.id)) continue;
    if (EXCLUDED_GAME_IDS.has(`rawg-${g.id}`)) continue;
    if (!g.background_image) continue;
    seenRawg.add(g.id);
    rawList.push(g);
  }

  const games = [];
  for (const g of rawList) {
    const rawgKey = `rawg-${g.id}`;
    if (EXCLUDED_GAME_IDS.has(rawgKey)) continue;

    const detail = await fetchAndCacheDetail(apiKey, g.id, detailsCache);
    const title = formatGameTitle(g.name);
    const tKey = normalizeTitleKey(title);
    if (EXCLUDED_TITLE_KEYS.has(tKey)) continue;
    if (isEditionOrUpdateEntry(title)) continue;
    if (isNsfwEntry(title, detail.rawDescriptionSample || detail.descriptionAr, [])) continue;

    const override = VERIFIED_OVERRIDES_BY_TITLE[tKey] || {};
    const rawPlatforms = [
      ...new Set(
        (g.platforms || [])
          .map((p) => PLATFORM_MAP[p.platform?.name])
          .filter(Boolean)
      ),
    ];
    const platforms = override.platforms ? [...new Set(override.platforms)] : rawPlatforms;

    if (
      !override.platforms &&
      isLikelyNonGameEntry(title, detail.rawDescriptionSample || detail.descriptionAr, platforms)
    ) {
      continue;
    }

    const isTba = override.tba !== undefined ? override.tba : Boolean(g.tba || detail.tba);
    let releaseDate = null;
    if (override.releaseDate !== undefined) {
      releaseDate = normalizeDateOnly(override.releaseDate);
    } else if (!isTba) {
      const candidate = normalizeDateOnly(detail.released || g.released);
      releaseDate = candidate && !isYearEndPlaceholder(candidate) ? candidate : null;
    }
    if (releaseDate && releaseDate < today) continue;

    const releaseWindow =
      override.releaseWindow !== undefined
        ? override.releaseWindow
        : null;

    let screenshots = (g.short_screenshots || [])
      .map((s) => s.image)
      .filter((u) => u && u !== g.background_image)
      .slice(0, 6);

    if (screenshots.length === 0) {
      if (!detail.screenshotsFetched) {
        const fetched = await fetchRawgScreenshots(apiKey, g.id, g.background_image);
        detail.extraScreenshots = fetched;
        detail.screenshotsFetched = true;
        detailsCache[String(g.id)] = detail;
        await sleep(120);
      }
      screenshots = detail.extraScreenshots || [];
    }

    const isDlc =
      override.isDlc !== undefined
        ? override.isDlc
        : DLC_GAME_IDS.has(rawgKey) || DLC_TITLE_KEYS.has(tKey) || isLikelyDlcTitle(title);

    games.push({
      id: makeStableSlugId(override.title || title),
      rawgId: g.id,
      igdbId: null,
      title: override.title || title,
      cover: g.background_image,
      screenshots,
      genre: override.genre || mapGenresToArabic(g.genres || []),
      developers: override.developers || detail.developers || [],
      publishers: override.publishers || detail.publishers || [],
      releaseDate,
      releaseWindow: sanitizeReleaseWindow(releaseWindow, todayYear),
      tba: !releaseDate,
      isDlc,
      isEarlyAccess: Boolean(override.isEarlyAccess),
      platforms,
      rating: g.metacritic || null,
      trailerUrl: null,
      searchAliases: getArabicAliases(override.title || title),
      descriptionAr: polishArabicText(override.descriptionAr || detail.descriptionAr || ''),
    });

    await sleep(90);
  }

  console.log(`  ✓ Collected ${games.length} clean games from RAWG`);
  return games;
}

function mergeGames(primary, secondary) {
  const byKey = new Map();
  for (const g of primary) {
    byKey.set(normalizeTitleKey(g.title), g);
  }
  for (const g of secondary) {
    const key = normalizeTitleKey(g.title);
    if (!byKey.has(key)) {
      byKey.set(key, g);
      continue;
    }
    const existing = byKey.get(key);
    if (g.rawgId && !existing.rawgId) existing.rawgId = g.rawgId;
    if (g.igdbId && !existing.igdbId) existing.igdbId = g.igdbId;
    if (!existing.developers?.length && g.developers?.length) existing.developers = g.developers;
    if (!existing.publishers?.length && g.publishers?.length) existing.publishers = g.publishers;
    if (!existing.screenshots?.length && g.screenshots?.length) existing.screenshots = g.screenshots;
    if (!existing.descriptionAr && g.descriptionAr) existing.descriptionAr = g.descriptionAr;
    if (!existing.trailerUrl && g.trailerUrl) existing.trailerUrl = g.trailerUrl;
    if (g.searchAliases?.length) {
      existing.searchAliases = [...new Set([...(existing.searchAliases || []), ...g.searchAliases])];
    }
    if (!existing.releaseDate && g.releaseDate) {
      existing.releaseDate = g.releaseDate;
      existing.tba = false;
      existing.releaseWindow = null;
    }
    if (!existing.releaseDate && !existing.releaseWindow && g.releaseWindow) {
      existing.releaseWindow = g.releaseWindow;
    }
    if (g.isDlc) existing.isDlc = true;
    if (g.isEarlyAccess) existing.isEarlyAccess = true;
    if (g.platforms?.length) {
      existing.platforms = [...new Set([...existing.platforms, ...g.platforms])];
    }
  }
  return [...byKey.values()];
}

async function main() {
  loadEnv();
  const rawgKey = process.env.RAWG_API_KEY;
  if (!rawgKey) {
    console.error('❌ RAWG_API_KEY is missing. Add it to .env locally or GitHub Secrets.');
    process.exit(1);
  }

  console.log('🌊 Starting Muheet Games (IGDB + RAWG Global Calendar) sync...');
  const detailsCache = loadDetailsCache();

  const today = getRiyadhTodayDateStr();
  const todayYear = Number(today.slice(0, 4));
  const endWindow = addDaysToDateStr(today, 730);

  const [igdbGames, rawgGames] = await Promise.all([
    fetchIgdbUpcomingGames(today, endWindow, todayYear, detailsCache),
    fetchRawgGames(rawgKey, today, endWindow, todayYear, detailsCache),
  ]);

  let merged = mergeGames(igdbGames, rawgGames);

  // Add verified supplemental titles (e.g. The End of History leaving Early Access Jan 11)
  const suppWithIds = SUPPLEMENTAL_GAMES.map((s) => ({ ...s, id: makeStableSlugId(s.title) }));
  merged = mergeGames(merged, suppWithIds);

  // Re-apply title-level verified overrides AFTER merge so nothing ever overwrites official dates/platforms
  merged = merged.map((g) => {
    const key = normalizeTitleKey(g.title);
    const ov = VERIFIED_OVERRIDES_BY_TITLE[key];
    if (!ov) return g;
    return {
      ...g,
      ...ov,
      id: makeStableSlugId(ov.title || g.title),
      tba: ov.releaseDate !== undefined ? !ov.releaseDate : g.tba,
      platforms: ov.platforms ? [...new Set(ov.platforms)] : g.platforms,
    };
  });

  // Translate any newly added IGDB summaries not yet cached
  const translated = await translateBatchWithCache(merged, detailsCache, 180);
  if (translated > 0) {
    console.log(`  ✓ Translated ${translated} new game descriptions to Arabic`);
  }

  const games = merged
    .map(({ _rawSummary, _cacheKey, ...clean }) => ({
      ...clean,
      trailerUrl: clean.trailerUrl || null,
      searchAliases: [...new Set([...(clean.searchAliases || []), ...getArabicAliases(clean.title)])],
      releaseWindow: clean.releaseDate ? null : sanitizeReleaseWindow(clean.releaseWindow, todayYear),
      descriptionAr:
        polishArabicText(clean.descriptionAr || '') ||
        (clean.isEarlyAccess
          ? `لعبة ${clean.genre} قادمة بنسخة الوصول المبكر على ${clean.platforms.length ? clean.platforms.join('، ') : 'أجهزة الألعاب'}.`
          : 'لم يُنشر وصف رسمي لهذه اللعبة بعد.'),
    }))
    .filter((g) => !EXCLUDED_TITLE_KEYS.has(normalizeTitleKey(g.title)))
    .filter((g) => !isEditionOrUpdateEntry(g.title))
    .filter((g) => !isNsfwEntry(g.title, g.descriptionAr, []))
    .filter((g) => g.platforms && g.platforms.length > 0);

  games.sort((a, b) => {
    if (a.releaseDate && !b.releaseDate) return -1;
    if (!a.releaseDate && b.releaseDate) return 1;
    if (!a.releaseDate && !b.releaseDate) {
      if (a.releaseWindow && !b.releaseWindow) return -1;
      if (!a.releaseWindow && b.releaseWindow) return 1;
      if (a.releaseWindow && b.releaseWindow && a.releaseWindow !== b.releaseWindow) {
        return a.releaseWindow.localeCompare(b.releaseWindow, 'ar');
      }
      return a.title.localeCompare(b.title);
    }
    return a.releaseDate.localeCompare(b.releaseDate) || a.title.localeCompare(b.title);
  });

  saveDetailsCache(detailsCache);

  const sources = igdbGames.length > 0 ? ['IGDB', 'RAWG.io'] : ['RAWG.io'];
  const payload = {
    updatedAt: new Date().toISOString(),
    source: sources.join(' + '),
    timezone: 'Asia/Riyadh',
    totalGames: games.length,
    games,
  };

  const serialized = JSON.stringify(payload, null, 2);
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, serialized, 'utf8');
  fs.mkdirSync(path.dirname(PUBLIC_OUT_FILE), { recursive: true });
  fs.writeFileSync(PUBLIC_OUT_FILE, serialized, 'utf8');

  console.log(`✅ Saved ${games.length} verified global games (${sources.join(' + ')}) to liveCache.json`);
}

main().catch((err) => {
  console.error('Fatal sync error:', err);
  process.exit(1);
});
