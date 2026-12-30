/**
 * Automated live data sync script for "محيط الألعاب"
 * Zero API key required:
 *   1. Xbox Game Pass SA (Coming Soon, Leaving Soon, Featured Console games + Arabic descriptions + SAR prices)
 *   2. PlayStation.Blog RSS (PS5 releases/pre-orders + PS Plus Monthly Games & Catalog)
 *   3. Epic Games Store freeGamesPromotions (SA / Arabic locale)
 *   4. CheapShark API (top-rated Metacritic 75+ PC deals)
 *   5. Steam Store featuredcategories + appdetails (SA prices + Arabic detection)
 * Optional (when RAWG_API_KEY is set in .env):
 *   6. RAWG API for expanded PS5 / Xbox / Switch upcoming releases calendar
 *
 * Output: src/data/liveCache.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'src', 'data', 'liveCache.json');
const PUBLIC_OUT_FILE = path.join(ROOT, 'public', 'data', 'liveCache.json');

const HEADERS = {
  'User-Agent': 'MoheetAlAlab/0.3 (Arabic PlayStation & Xbox gaming tracker)',
  Accept: 'application/json, application/xml, text/xml',
};

const ARABIC_MONTHS = {
  يناير: 0, فبراير: 1, مارس: 2, أبريل: 3, ابريل: 3, مايو: 4,
  يونيو: 5, يوليو: 6, أغسطس: 7, اغسطس: 7, سبتمبر: 8,
  أكتوبر: 9, اكتوبر: 9, نوفمبر: 10, ديسمبر: 11,
};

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

async function fetchJson(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: HEADERS, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchText(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: HEADERS, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function stripHtml(str = '') {
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#8217;|&rsquo;/g, "'")
    .replace(/&#8216;|&lsquo;/g, "'")
    .replace(/&#8211;|&#8212;|&ndash;|&mdash;/g, ' - ')
    .replace(/&#038;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function isCleanGameTitle(name = '') {
  return !/\b(demo|playtest|soundtrack|dlc|beta|prologue)\b/i.test(name);
}

function detectArabicFromSteam(supportedLanguages = '') {
  if (!supportedLanguages) return { status: 'unconfirmed', source: 'غير مذكور في Steam' };
  const clean = String(supportedLanguages);
  if (/(Arabic|العربية)\s*<strong>\*<\/strong>/i.test(clean)) {
    return { status: 'dubbed', source: 'بيانات Steam التلقائية (دبلجة)' };
  }
  if (/(Arabic|العربية)/i.test(clean)) {
    return { status: 'subtitled', source: 'بيانات Steam التلقائية (ترجمة/واجهة)' };
  }
  return { status: 'none', source: 'بيانات Steam التلقائية' };
}

function parseSteamDate(dateObj, fallbackDays = 0) {
  const raw = dateObj?.date;
  if (raw) {
    const m = raw.match(/(\d{1,2})\s+([^\s,،]+)[,،]?\s+(\d{4})/);
    if (m && ARABIC_MONTHS[m[2]] !== undefined) {
      const d = new Date(Date.UTC(Number(m[3]), ARABIC_MONTHS[m[2]], Number(m[1]), 17, 0, 0));
      if (!Number.isNaN(d.getTime())) return d.toISOString();
    }
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return new Date(parsed).toISOString();
  }
  if (fallbackDays == null) return null;
  const d = new Date();
  d.setDate(d.getDate() + fallbackDays);
  d.setHours(18, 0, 0, 0);
  return d.toISOString();
}

function normalizeImageUrl(uri) {
  if (!uri) return '';
  if (uri.startsWith('//')) return `https:${uri}`;
  return uri;
}

// ============================================================
// 1. XBOX GAME PASS SA (Official Public Microsoft Endpoints)
// ============================================================
async function fetchXboxProductsByIds(ids = []) {
  if (!ids.length) return [];
  const clean = ids.filter(Boolean).slice(0, 12);
  const url = `https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=${clean.join(',')}&market=SA&languages=ar-sa,en-us&MS-CV=DGU1mW%2BWBVg`;
  const json = await fetchJson(url);
  return json?.Products || [];
}

function pickXboxImage(images = []) {
  const order = ['SuperHeroArt', 'Poster', 'BoxArt', 'TitledHeroArt', 'FeaturePromotionalSquareArt', 'BrandedKeyArt'];
  for (const purpose of order) {
    const found = images.find((i) => i.ImagePurpose === purpose && i.Uri);
    if (found) return normalizeImageUrl(found.Uri);
  }
  return normalizeImageUrl(images[0]?.Uri || '');
}

// Explicitly excluded canceled/delisted titles still returned by third-party APIs
const EXCLUDED_GAME_IDS = new Set([
  'rawg-490430', // Prince of Persia: The Sands of Time Remake — canceled by Ubisoft (Jan 2026)
]);

const GENRE_AR = {
  Action: 'أكشن',
  'Action & adventure': 'أكشن ومغامرة',
  Adventure: 'مغامرة',
  RPG: 'تقمص أدوار',
  'Role playing': 'تقمص أدوار',
  Shooter: 'تصويب',
  Strategy: 'استراتيجية',
  Sports: 'رياضة',
  Racing: 'سباقات',
  'Racing & flying': 'سباقات وطيران',
  Simulation: 'محاكاة',
  Puzzle: 'ألغاز',
  Indie: 'إندي',
  Platformer: 'منصات',
  Fighting: 'قتال',
  Horror: 'رعب',
  Other: 'متنوعة',
};

function hasArabicText(str = '') {
  return /[\u0600-\u06FF]/.test(String(str));
}

function buildArabicSummary({ genre = 'لعبة', platforms = [], storeLabel = 'المتجر الرسمي', isUpcoming = false, isFree = false, arabicStatus = 'unconfirmed', priceSar = null }) {
  const platText = platforms.length ? platforms.join(' و ') : 'الأجهزة الحديثة';
  const arNote =
    arabicStatus === 'dubbed'
      ? 'وتدعم الدبلجة العربية الكاملة.'
      : arabicStatus === 'subtitled'
        ? 'وتدعم اللغة العربية (ترجمة/واجهة).'
        : arabicStatus === 'menus'
          ? 'وتدعم القوائم العربية.'
          : arabicStatus === 'none'
            ? 'ولا تدعم اللغة العربية حالياً (وفق بيانات المتجر).'
            : 'وبانتظار تأكيد دعم اللغة العربية.';
  const statusText = isUpcoming
    ? `لعبة ${genre} قادمة على ${platText}`
    : `لعبة ${genre} متوفرة على ${platText}`;
  const priceText = isFree
    ? 'متاحة مجاناً'
    : priceSar != null && priceSar > 0
      ? `بسعر ${priceSar} ر.س تقريباً`
      : '';
  return [statusText, priceText ? `(${priceText} عبر ${storeLabel})` : `عبر ${storeLabel}`, arNote]
    .filter(Boolean)
    .join(' ');
}

function cleanUniqueTags(tags = [], platforms = []) {
  const platSet = new Set(platforms.map((p) => String(p).toLowerCase()));
  const seen = new Set();
  const out = [];
  for (const t of tags) {
    const clean = String(t || '').trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key) || platSet.has(key)) continue;
    if (key === 'game pass' && out.some((existing) => /game pass/i.test(existing))) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

const EN_MONTHS_AR = {
  january: 'يناير', february: 'فبراير', march: 'مارس', april: 'أبريل',
  may: 'مايو', june: 'يونيو', july: 'يوليو', august: 'أغسطس',
  september: 'سبتمبر', october: 'أكتوبر', november: 'نوفمبر', december: 'ديسمبر',
};

function localizePlayStationHeadline(title = '') {
  const t = String(title || '').trim();
  const monthRepl = (m) => EN_MONTHS_AR[m.toLowerCase()] || m;

  let m = t.match(/^PlayStation Plus Monthly Games for (\w+):\s*(.+)$/i);
  if (m) return `ألعاب PS Plus الشهرية (${monthRepl(m[1])}): ${m[2]}`;

  m = t.match(/^PlayStation Plus Game Catalog for (\w+):\s*(.+)$/i);
  if (m) return `إضافات كتالوج PS Plus (${monthRepl(m[1])}): ${m[2]}`;

  m = t.match(/^(\d+)\s+PlayStation PS Plus Classics added in (\d{4})/i);
  if (m) return `أبرز ${m[1]} ألعاب كلاسيكية أُضيفت إلى PS Plus في ${m[2]}`;

  m = t.match(/^PlayStation Store.s (.+?) promotion starts (.+)$/i);
  if (m) return `انطلاق ${m[1]} على متجر PlayStation`;

  if (/mods arrive on PS5/i.test(t)) {
    const game = t.replace(/\s*mods arrive on PS5.*$/i, '').trim();
    return `وصول دعم المودات للعبة ${game} على PS5`;
  }
  m = t.match(/^Inside\s+(.+?)\s+with\s+(.+?)(?:,\s*pre-orders live today)?$/i);
  if (m) {
    const pre = /pre-orders live today/i.test(t) ? ' (الطلب المسبق متاح)' : '';
    return `نظرة من الداخل ومقابلة: ${m[1]} — ${m[2]}${pre}`;
  }
  if (/pre-orders live today/i.test(t)) {
    return `انطلاق الطلب المسبق — ${t.replace(/,?\s*pre-orders live today/i, '').trim()}`;
  }
  if (/joins .+ on PS5/i.test(t)) {
    return `إعلان شخصية جديدة على PS5: ${t.replace(/\s*on PS5.*$/i, '').trim()}`;
  }
  return t;
}

function mapXboxProduct(p, badge, status) {
  const loc = p?.LocalizedProperties?.[0] || {};
  const title = loc.ProductTitle || 'Xbox Game';
  const rawDesc = stripHtml(loc.ShortDescription || loc.ProductDescription || '');
  const hasArabicDesc = hasArabicText(rawDesc);
  const priceObj =
    p?.DisplaySkuAvailabilities?.[0]?.Availabilities?.[0]?.OrderManagementData?.Price;
  const priceSar = priceObj?.CurrencyCode === 'SAR' ? Number(priceObj.ListPrice || 0) : null;
  const priceUsd = priceSar != null ? Number((priceSar / 3.75).toFixed(2)) : Number(priceObj?.ListPrice || 0);
  // Only use a REAL release date from Microsoft DisplayCatalog (ignore placeholder years like 2099 / 9999)
  const releaseRaw = p?.MarketProperties?.[0]?.OriginalReleaseDate;
  const parsedMs = releaseRaw ? Date.parse(releaseRaw) : NaN;
  const releaseYear = !Number.isNaN(parsedMs) ? new Date(parsedMs).getUTCFullYear() : 0;
  const isValidRealDate = !Number.isNaN(parsedMs) && releaseYear >= 2000 && releaseYear <= 2035;
  const releaseIso = isValidRealDate ? new Date(parsedMs).toISOString() : null;
  const rawCat = p?.Properties?.Category || '';
  const arCat = GENRE_AR[rawCat] || rawCat || 'ألعاب Xbox';
  const platforms = ['Xbox'];
  const summary = hasArabicDesc
    ? rawDesc
    : buildArabicSummary({
        genre: arCat,
        platforms,
        storeLabel: 'Xbox Game Pass السعودية',
        isUpcoming: status === 'upcoming',
        priceSar,
      });

  return {
    id: `xbox-${p.ProductId}`,
    title,
    englishTitle: title,
    cover: pickXboxImage(loc.Images || []),
    genre: `${arCat} • Game Pass`,
    studio: loc.DeveloperName || loc.PublisherName || 'Xbox',
    releaseDate: releaseIso,
    status,
    delayed: false,
    platforms,
    arabicStatus: 'unconfirmed',
    arabicVotes: 0,
    arabicSource: hasArabicDesc ? 'وصف المتجر بالعربية (بانتظار تأكيد تعريب اللعبة)' : 'بانتظار تأكيد المجتمع',
    hype: status === 'upcoming' ? 90 : 84,
    rating: null,
    priceUsd,
    priceSar,
    storeLabel: 'Xbox Store السعودية',
    storeUrl: `https://www.xbox.com/ar-sa/games/store/${encodeURIComponent(title.toLowerCase().replace(/[^a-z0-9]+/g, '-'))}/${p.ProductId}`,
    summary,
    tags: cleanUniqueTags([badge, 'Game Pass'], platforms),
    featured: false,
    isLive: true,
    xboxBadge: badge,
  };
}

async function fetchXboxGamePass() {
  const comingSoonId = '095bda36-f5cd-43f2-9ee1-0a72f371fb96';
  const leavingSoonId = '393f05bf-e596-4ef6-9487-6d4fa0eab987';
  const consoleAllId = 'f6f1f99f-9b49-4ccd-b3bf-4d9767a77f5e';

  const [comingList, leavingList, allList] = await Promise.all([
    fetchJson(`https://catalog.gamepass.com/sigls/v2?id=${comingSoonId}&language=en-us&market=US`).catch(() => []),
    fetchJson(`https://catalog.gamepass.com/sigls/v2?id=${leavingSoonId}&language=en-us&market=US`).catch(() => []),
    fetchJson(`https://catalog.gamepass.com/sigls/v2?id=${consoleAllId}&language=en-us&market=US`).catch(() => []),
  ]);

  const comingIds = Array.isArray(comingList) ? comingList.slice(1, 7).map((x) => x.id).filter(Boolean) : [];
  const leavingIds = Array.isArray(leavingList) ? leavingList.slice(1, 5).map((x) => x.id).filter(Boolean) : [];
  const sampleCatalogIds = Array.isArray(allList) ? allList.slice(1, 5).map((x) => x.id).filter(Boolean) : [];

  const [comingProds, leavingProds, catalogProds] = await Promise.all([
    fetchXboxProductsByIds(comingIds),
    fetchXboxProductsByIds(leavingIds),
    fetchXboxProductsByIds(sampleCatalogIds),
  ]);

  const comingGames = comingProds.map((p) => mapXboxProduct(p, 'قادمة لـ Game Pass', 'upcoming'));
  const leavingGames = leavingProds.map((p) => mapXboxProduct(p, 'ستُزال قريباً', 'released'));
  const catalogDeals = catalogProds.map((p) => {
    const g = mapXboxProduct(p, 'ضمن Game Pass', 'released');
    return {
      id: `gp-deal-${p.ProductId}`,
      gameId: g.id,
      title: g.title,
      cover: g.cover,
      platform: 'Xbox',
      store: 'Xbox Game Pass',
      badge: 'ضمن Game Pass',
      type: 'subscription',
      oldPriceUsd: g.priceUsd || 59.99,
      newPriceUsd: 0,
      oldPriceSar: g.priceSar || 199,
      newPriceSar: 0,
      discountPercent: 0,
      expiresAt: null,
      expiresInDays: null,
      summary: g.summary,
      genre: g.genre,
      studio: g.studio,
      arabicStatus: 'unconfirmed',
      arabicSource: g.arabicSource,
      storeUrl: g.storeUrl,
      source: 'Xbox Game Pass Live',
    };
  });

  const leavingDeals = leavingGames.slice(0, 3).map((g) => ({
    id: `gp-leave-${g.id}`,
    gameId: g.id,
    title: g.title,
    cover: g.cover,
    platform: 'Xbox',
    store: 'Xbox Game Pass',
    badge: 'آخر فرصة',
    type: 'leaving',
    oldPriceUsd: g.priceUsd || 49.99,
    newPriceUsd: 0,
    oldPriceSar: g.priceSar || 169,
    newPriceSar: 0,
    discountPercent: 0,
    expiresAt: null,
    expiresInDays: null,
    summary: `العبها قبل إزالتها من مكتبة Game Pass. ${g.summary}`,
    genre: g.genre,
    studio: g.studio,
    arabicStatus: 'unconfirmed',
    arabicSource: g.arabicSource,
    storeUrl: g.storeUrl,
    source: 'Xbox Game Pass Live',
  }));

  return {
    totalCatalog: Array.isArray(allList) ? Math.max(0, allList.length - 1) : 0,
    games: [...comingGames],
    deals: [...leavingDeals, ...catalogDeals],
  };
}

// ============================================================
// 2. PLAYSTATION.BLOG OFFICIAL RSS (PS5 & PS Plus)
// ============================================================
function parseRssItems(xml = '', defaultTag = 'PS5', limit = 6) {
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  const items = [];
  for (const block of blocks) {
    const title = stripHtml((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
    const link = stripHtml((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '');
    const pubDate = stripHtml((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '');
    const descRaw = (block.match(/<description>([\s\S]*?)<\/description>/) || [])[1] || '';
    const desc = stripHtml(descRaw).slice(0, 220);
    // Extract first real image URL (skip .mp4 videos and slow YouTube thumbs)
    const imgCandidates = [
      ...[...block.matchAll(/<media:content[^>]+url=["'](https:\/\/[^"']+)["']/gi)].map((m) => m[1]),
      ...[...block.matchAll(/<enclosure[^>]+url=["'](https:\/\/[^"']+)["']/gi)].map((m) => m[1]),
      ...[...block.matchAll(/<img[^>]+src=["'](https:\/\/[^"']+)["']/gi)].map((m) => m[1]),
    ];
    const cover =
      imgCandidates.find(
        (u) => !/\.(mp4|webm|mov)(\?|$)/i.test(u) && !/ytimg\.com/i.test(u)
      ) || '';
    if (!title || !link) continue;

    items.push({
      title,
      link,
      pubDate: pubDate && !Number.isNaN(Date.parse(pubDate)) ? new Date(pubDate).toISOString() : new Date().toISOString(),
      desc,
      cover,
      tag: defaultTag,
    });
    if (items.length >= limit) break;
  }
  return items;
}

async function fetchPlayStationFeeds() {
  const [ps5Xml, psPlusXml] = await Promise.all([
    fetchText('https://blog.playstation.com/category/ps5/feed/').catch(() => ''),
    fetchText('https://blog.playstation.com/category/ps-plus/feed/').catch(() => ''),
  ]);

  const ps5Items = parseRssItems(ps5Xml, 'PS5', 5);
  const psPlusItems = parseRssItems(psPlusXml, 'PS Plus', 4);

  // Only include actual PS Plus Monthly Games / Game Catalog lineup announcements (skip "10 classics worth revisiting" articles!)
  const psPlusDeals = psPlusItems
    .filter((it) => /^playstation plus (monthly games|game catalog)/i.test(it.title.trim()))
    .slice(0, 2)
    .map((it, idx) => {
      const isMonthly = /monthly games/i.test(it.title);
      return {
        id: `psplus-${idx}-${it.link.slice(-12).replace(/[^a-z0-9]/gi, '')}`,
        gameId: null,
        title: localizePlayStationHeadline(it.title),
        cover: it.cover || '/assets/cover-abyss.jpg',
        platform: 'PS5',
        store: 'PlayStation Plus',
        badge: isMonthly ? 'ألعاب الشهر PS Plus' : 'كتالوج PS Plus',
        type: 'announcement',
        isAnnouncement: true,
        oldPriceUsd: 0,
        newPriceUsd: 0,
        oldPriceSar: null,
        newPriceSar: 0,
        discountPercent: 0,
        expiresInDays: 14,
        summary: isMonthly
          ? 'قائمة ألعاب PlayStation Plus الشهرية المعلَنة رسمياً — اضغط بالأسفل لفتح الإعلان الكامل في مدونة PlayStation.'
          : 'أحدث إضافات كتالوج PlayStation Plus الرسمية — اضغط بالأسفل لفتح القائمة الكاملة.',
        genre: 'إعلان اشتراك • PS5 / PS4',
        studio: 'PlayStation.Blog',
        arabicStatus: 'unconfirmed',
        arabicSource: 'إعلان رسمي من PlayStation',
        storeUrl: it.link,
        source: 'PlayStation.Blog Live',
      };
    });

  // Keep PlayStation.Blog posts strictly in the News/Radar tab (NOT mixed into Games Releases!)
  const news = [...ps5Items.slice(0, 4), ...psPlusItems.slice(0, 3)].map((it, idx) => ({
    id: `ps-news-${idx}`,
    title: localizePlayStationHeadline(it.title),
    originalTitle: it.title,
    time: new Intl.DateTimeFormat('ar-SA', { day: 'numeric', month: 'short' }).format(new Date(it.pubDate)),
    tag: it.tag,
    url: it.link,
  }));

  return { ps5Count: ps5Items.length, psPlusCount: psPlusItems.length, ps5Games: [], psPlusDeals, news };
}

// ============================================================
// 3. EPIC GAMES FREEBIES (Saudi Arabia)
// ============================================================
async function fetchEpicFreebies() {
  const url =
    'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=ar&country=SA&allowCountries=SA';
  const json = await fetchJson(url);
  const elements = json?.data?.Catalog?.searchStore?.elements || [];
  const deals = [];
  for (const el of elements) {
    const offerGroup = el?.promotions?.promotionalOffers?.[0]?.promotionalOffers?.[0];
    if (!offerGroup || offerGroup?.discountSetting?.discountPercentage !== 0) continue;
    const img =
      el.keyImages?.find((k) => k.type === 'OfferImageWide')?.url ||
      el.keyImages?.find((k) => k.type === 'DieselStoreFrontWide')?.url ||
      el.keyImages?.[0]?.url || '';
    const origPriceMinor = el?.price?.totalPrice?.originalPrice || 0;
    const origUsd = origPriceMinor > 0 ? Number((origPriceMinor / 100 / 3.75).toFixed(2)) : 29.99;
    const slug = el?.catalogNs?.mappings?.[0]?.pageSlug || el?.productSlug || el?.urlSlug || '';
    const endDate = offerGroup.endDate || new Date(Date.now() + 5 * 86400000).toISOString();
    deals.push({
      id: `epic-${el.id}`,
      gameId: null,
      title: el.title,
      cover: img,
      platform: 'PC',
      store: 'Epic Games',
      badge: 'مجانية الآن على Epic',
      type: 'free',
      oldPriceUsd: origUsd,
      newPriceUsd: 0,
      discountPercent: 100,
      expiresAt: endDate,
      expiresInDays: Math.max(1, Math.ceil((Date.parse(endDate) - Date.now()) / 86400000)),
      arabicStatus: 'unconfirmed',
      storeUrl: slug ? `https://store.epicgames.com/ar/p/${slug}` : 'https://store.epicgames.com/ar/free-games',
      source: 'Epic Games Live',
    });
  }
  return deals;
}

// ============================================================
// 4. STEAM SA SPECIALS & ARABIC DETECTION
// ============================================================
async function fetchSteamDetails(appId) {
  try {
    const json = await fetchJson(`https://store.steampowered.com/api/appdetails?appids=${appId}&cc=sa&l=arabic`);
    const entry = json?.[String(appId)];
    return entry?.success ? entry.data : null;
  } catch {
    return null;
  }
}

async function lookupArabicOnSteamByTitle(title = '') {
  const cleanTitle = String(title || '').replace(/\(\d{4}\)/g, '').trim();
  if (!cleanTitle || cleanTitle.length < 3) return null;
  try {
    const json = await fetchJson(
      `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(cleanTitle)}&cc=sa&l=arabic`
    );
    const items = json?.items || [];
    const normTarget = cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '');
    const exact = items.find(
      (it) => String(it.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '') === normTarget
    );
    if (!exact?.id) return null;
    const details = await fetchSteamDetails(exact.id);
    if (!details) return null;
    const ar = detectArabicFromSteam(details.supported_languages);
    // Only treat as free when store EXPLICITLY marks is_free === true!
    const priceSar = details?.price_overview?.final != null
      ? Number((details.price_overview.final / 100).toFixed(2))
      : details?.is_free === true
        ? 0
        : null;
    // Also return exact Steam release date when confirmed & up to 6 real screenshots
    const realSteamDate = details?.release_date?.date
      ? parseSteamDate(details.release_date, null)
      : null;
    const screenshots = (details?.screenshots || [])
      .slice(0, 6)
      .map((s) => s.path_thumbnail || s.path_full)
      .filter(Boolean);
    if (ar.status === 'unconfirmed' && priceSar == null && !realSteamDate && !screenshots.length) return null;
    return { ...ar, priceSar, realReleaseDate: realSteamDate, screenshots };
  } catch {
    return null;
  }
}

async function fetchSteamSpecialsAndGames() {
  const json = await fetchJson('https://store.steampowered.com/api/featuredcategories?cc=sa&l=arabic');
  const pickUnique = (items = [], limit = 4) => {
    const seen = new Set();
    const out = [];
    for (const item of items) {
      if (!item?.id || seen.has(item.id) || item.type !== 0 || !isCleanGameTitle(item.name)) continue;
      seen.add(item.id);
      out.push(item);
      if (out.length >= limit) break;
    }
    return out;
  };

  const specialsRaw = pickUnique(json?.specials?.items, 4);
  const comingRaw = pickUnique(json?.coming_soon?.items, 3);
  const newReleasedRaw = pickUnique(json?.new_releases?.items, 4);
  const saSpecialDeals = [];
  const games = [];

  for (const sp of specialsRaw) {
    if (!sp.discounted || !sp.original_price || !sp.final_price) continue;
    const details = await fetchSteamDetails(sp.id);
    const ar = detectArabicFromSteam(details?.supported_languages);
    const oldSar = Number((sp.original_price / 100).toFixed(2));
    const newSar = Number((sp.final_price / 100).toFixed(2));
    saSpecialDeals.push({
      id: `steam-sa-${sp.id}`,
      steamAppId: String(sp.id),
      gameId: null,
      title: sp.name,
      cover: details?.header_image || sp.large_capsule_image || sp.header_image,
      platform: 'PC',
      store: 'Steam السعودية',
      badge: `خصم ${sp.discount_percent}%`,
      type: 'discount',
      oldPriceUsd: Number((oldSar / 3.75).toFixed(2)),
      newPriceUsd: Number((newSar / 3.75).toFixed(2)),
      oldPriceSar: oldSar,
      newPriceSar: newSar,
      discountPercent: sp.discount_percent,
      expiresAt: sp.discount_expiration ? new Date(sp.discount_expiration * 1000).toISOString() : null,
      expiresInDays: sp.discount_expiration
        ? Math.max(1, Math.ceil((sp.discount_expiration * 1000 - Date.now()) / 86400000))
        : null,
      metacritic: details?.metacritic?.score || null,
      summary: (() => {
        const raw = stripHtml(details?.short_description || '');
        const arGenre = (details?.genres || []).map((g) => g.description).slice(0, 2).join(' • ') || 'PC';
        return hasArabicText(raw)
          ? raw
          : buildArabicSummary({
              genre: arGenre,
              platforms: ['PC'],
              storeLabel: 'Steam السعودية',
              arabicStatus: ar.status,
              priceSar: newSar,
            });
      })(),
      genre: (details?.genres || []).map((g) => g.description).slice(0, 2).join(' • ') || 'لعبة PC',
      studio: details?.developers?.[0] || 'Steam',
      arabicStatus: ar.status,
      arabicSource: ar.source,
      storeUrl: `https://store.steampowered.com/app/${sp.id}`,
      source: 'Steam SA Live',
    });
    await sleep(140);
  }

  for (const item of comingRaw) {
    const details = await fetchSteamDetails(item.id);
    if (details && details.type !== 'game') continue;
    const ar = detectArabicFromSteam(details?.supported_languages);
    const rawDesc = stripHtml(details?.short_description || '');
    const arGenre = (details?.genres || []).map((g) => g.description).slice(0, 2).join(' • ') || 'ألعاب PC';
    const priceSar = item.final_price != null && item.final_price > 0
      ? Number((item.final_price / 100).toFixed(2))
      : details?.is_free === true
        ? 0
        : null;
    const priceUsd = priceSar != null ? Number((priceSar / 3.75).toFixed(2)) : null;
    const platforms = ['PC'];
    const screenshots = (details?.screenshots || []).slice(0, 6).map((s) => s.path_thumbnail || s.path_full).filter(Boolean);
    games.push({
      id: `steam-${item.id}`,
      title: details?.name || item.name,
      englishTitle: item.name,
      cover: details?.header_image || item.large_capsule_image || item.header_image,
      screenshots,
      genre: arGenre,
      studio: details?.developers?.[0] || 'Steam',
      releaseDate: parseSteamDate(details?.release_date, 5),
      status: 'upcoming',
      delayed: false,
      platforms,
      arabicStatus: ar.status,
      arabicVotes: 0,
      arabicSource: ar.source,
      hype: 80,
      rating: details?.metacritic?.score || null,
      priceUsd,
      priceSar,
      storeLabel: 'Steam السعودية',
      storeUrl: `https://store.steampowered.com/app/${item.id}`,
      summary: hasArabicText(rawDesc)
        ? rawDesc
        : buildArabicSummary({
            genre: arGenre,
            platforms,
            storeLabel: 'Steam السعودية',
            isUpcoming: true,
            isFree: details?.is_free === true,
            arabicStatus: ar.status,
            priceSar,
          }),
      tags: cleanUniqueTags(['Steam', details?.is_free ? 'مجانية' : ''], platforms),
      featured: false,
      isLive: true,
    });
    await sleep(140);
  }

  for (const item of newReleasedRaw) {
    if (games.some((g) => g.id === `steam-${item.id}`)) continue;
    const details = await fetchSteamDetails(item.id);
    if (details && details.type !== 'game') continue;
    const ar = detectArabicFromSteam(details?.supported_languages);
    const rawDesc = stripHtml(details?.short_description || '');
    const arGenre = (details?.genres || []).map((g) => g.description).slice(0, 2).join(' • ') || 'ألعاب PC';
    const priceSar = item.final_price != null && item.final_price > 0
      ? Number((item.final_price / 100).toFixed(2))
      : details?.is_free === true
        ? 0
        : null;
    const priceUsd = priceSar != null ? Number((priceSar / 3.75).toFixed(2)) : null;
    const platforms = ['PC'];
    const screenshots = (details?.screenshots || []).slice(0, 6).map((s) => s.path_thumbnail || s.path_full).filter(Boolean);
    games.push({
      id: `steam-${item.id}`,
      title: details?.name || item.name,
      englishTitle: item.name,
      cover: details?.header_image || item.large_capsule_image || item.header_image,
      screenshots,
      genre: arGenre,
      studio: details?.developers?.[0] || 'Steam',
      releaseDate: parseSteamDate(details?.release_date, -2),
      status: 'released',
      delayed: false,
      platforms,
      arabicStatus: ar.status,
      arabicVotes: 0,
      arabicSource: ar.source,
      hype: 82,
      rating: details?.metacritic?.score || null,
      priceUsd,
      priceSar,
      storeLabel: 'Steam السعودية',
      storeUrl: `https://store.steampowered.com/app/${item.id}`,
      summary: hasArabicText(rawDesc)
        ? rawDesc
        : buildArabicSummary({
            genre: arGenre,
            platforms,
            storeLabel: 'Steam السعودية',
            isUpcoming: false,
            isFree: details?.is_free === true,
            arabicStatus: ar.status,
            priceSar,
          }),
      tags: cleanUniqueTags(['جديدة', 'Steam', details?.is_free ? 'مجانية' : ''], platforms),
      featured: false,
      isLive: true,
    });
    await sleep(140);
  }

  return { games, saSpecialDeals };
}

// ============================================================
// 5. CHEAPSHARK TOP DEALS (WITH ARABIC DETECTION)
// ============================================================
async function fetchCheapSharkDeals() {
  const json = await fetchJson('https://www.cheapshark.com/api/1.0/deals?storeID=1&pageSize=8&sortBy=DealRating&metacritic=80');
  if (!Array.isArray(json)) return [];
  const deals = [];
  const seen = new Set();
  for (const d of json) {
    if (seen.has(d.title)) continue;
    seen.add(d.title);
    const steamId = d.steamAppID || null;
    const deal = {
      id: `cs-${d.dealID}`,
      steamAppId: steamId,
      gameId: null,
      title: d.title,
      cover: steamId
        ? `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${steamId}/header.jpg`
        : d.thumb,
      platform: 'PC',
      store: 'Steam',
      badge: Number(d.metacriticScore) >= 90 ? `تحفة ${d.metacriticScore}` : `خصم ${Math.round(d.savings)}%`,
      type: Number(d.salePrice) === 0 ? 'free' : 'discount',
      oldPriceUsd: Number(d.normalPrice) || 0,
      newPriceUsd: Number(d.salePrice) || 0,
      discountPercent: Math.round(Number(d.savings) || 0),
      expiresAt: null,
      expiresInDays: null,
      metacritic: Number(d.metacriticScore) || null,
      arabicStatus: 'unconfirmed',
      storeUrl: steamId ? `https://store.steampowered.com/app/${steamId}` : `https://www.cheapshark.com/redirect?dealID=${d.dealID}`,
      source: 'CheapShark + Steam',
    };
    if (steamId) {
      const details = await fetchSteamDetails(steamId);
      if (details) {
        const ar = detectArabicFromSteam(details.supported_languages);
        deal.arabicStatus = ar.status;
        deal.arabicSource = ar.source;
        if (details.header_image) deal.cover = details.header_image;
      }
      await sleep(140);
    }
    deals.push(deal);
    if (deals.length >= 5) break;
  }
  return deals;
}

// ============================================================
// 6. OPTIONAL RAWG (PS5 / Xbox / Switch Full Release Calendar)
// ============================================================
async function fetchRawgUpcomingIfConfigured() {
  const key = process.env.RAWG_API_KEY;
  if (!key) return [];
  const today = new Date().toISOString().slice(0, 10);
  const future = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
  const url = `https://api.rawg.io/api/games?key=${encodeURIComponent(key)}&dates=${today},${future}&ordering=-added&page_size=12&platforms=187,186,1,18`;
  const json = await fetchJson(url);
  const platMap = {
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
  const mapped = (json?.results || [])
    .filter((g) => g.background_image && !EXCLUDED_GAME_IDS.has(`rawg-${g.id}`))
    .map((g) => {
      const platforms = [...new Set((g.platforms || []).map((p) => platMap[p.platform?.name]).filter(Boolean))];
      const arGenre = (g.genres || []).map((x) => GENRE_AR[x.name] || x.name).slice(0, 2).join(' • ') || 'إصدار كونسول';
      const screenshots = (g.short_screenshots || [])
        .map((s) => s.image)
        .filter((u) => u && u !== g.background_image)
        .slice(0, 6);
      return {
        id: `rawg-${g.id}`,
        title: g.name,
        englishTitle: g.name,
        cover: g.background_image,
        screenshots,
        genre: arGenre,
        studio: 'RAWG',
        releaseDate: g.released ? new Date(g.released).toISOString() : null,
        status: 'upcoming',
        delayed: false,
        platforms,
        arabicStatus: 'unconfirmed',
        arabicVotes: 0,
        arabicSource: 'بانتظار تأكيد المجتمع',
        hype: Math.min(99, 75 + Math.round((g.rating || 4) * 5)),
        rating: g.metacritic || null,
        priceUsd: null,
        priceSar: null,
        storeLabel: 'RAWG',
        storeUrl: `https://rawg.io/games/${g.slug}`,
        summary: buildArabicSummary({
          genre: arGenre,
          platforms,
          storeLabel: 'RAWG',
          isUpcoming: true,
          arabicStatus: 'unconfirmed',
        }),
        tags: cleanUniqueTags(['إصدار قادم', 'RAWG'], platforms),
        featured: false,
        isLive: true,
      };
    });
  // Sort soonest releases first
  return mapped.sort((a, b) => Date.parse(a.releaseDate) - Date.parse(b.releaseDate));
}

async function main() {
  loadEnv();
  console.log('🌊 Starting Moheet Al-Alab Console-First live sync...');

  const errors = [];
  let xbox = { totalCatalog: 0, games: [], deals: [] };
  let ps = { ps5Count: 0, psPlusCount: 0, ps5Games: [], psPlusDeals: [], news: [] };
  let epicDeals = [];
  let steam = { games: [], saSpecialDeals: [] };
  let csDeals = [];
  let rawgGames = [];

  try {
    xbox = await fetchXboxGamePass();
    console.log(`  ✓ Xbox Game Pass SA: ${xbox.totalCatalog} catalog, ${xbox.games.length} coming soon, ${xbox.deals.length} deals/leaving`);
  } catch (e) {
    errors.push(`Xbox: ${e.message}`);
    console.warn(`  ! Xbox failed: ${e.message}`);
  }

  try {
    ps = await fetchPlayStationFeeds();
    console.log(`  ✓ PlayStation.Blog: ${ps.ps5Games.length} PS5 spotlights, ${ps.psPlusDeals.length} PS Plus lineups, ${ps.news.length} news`);
  } catch (e) {
    errors.push(`PlayStation: ${e.message}`);
    console.warn(`  ! PlayStation failed: ${e.message}`);
  }

  try {
    epicDeals = await fetchEpicFreebies();
    console.log(`  ✓ Epic freebies: ${epicDeals.length}`);
  } catch (e) {
    errors.push(`Epic: ${e.message}`);
  }

  try {
    steam = await fetchSteamSpecialsAndGames();
    console.log(`  ✓ Steam SA: ${steam.games.length} games, ${steam.saSpecialDeals.length} specials`);
  } catch (e) {
    errors.push(`Steam: ${e.message}`);
  }

  try {
    csDeals = await fetchCheapSharkDeals();
    console.log(`  ✓ CheapShark deals: ${csDeals.length}`);
  } catch (e) {
    errors.push(`CheapShark: ${e.message}`);
  }

  if (process.env.RAWG_API_KEY) {
    try {
      rawgGames = await fetchRawgUpcomingIfConfigured();
      console.log(`  ✓ RAWG console releases: ${rawgGames.length}`);
    } catch (e) {
      errors.push(`RAWG: ${e.message}`);
    }
  }

  // Console-first ordering + deduplicate across RAWG & Xbox Game Pass (merge Game Pass badge onto matching title!)
  const games = [];
  const byNormTitle = new Map();
  for (const g of [...rawgGames, ...ps.ps5Games, ...xbox.games, ...steam.games]) {
    if (EXCLUDED_GAME_IDS.has(g.id)) continue;
    const key = (g.englishTitle || g.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '').trim();
    if (key && byNormTitle.has(key)) {
      const existing = byNormTitle.get(key);
      if (g.xboxBadge && !existing.xboxBadge) existing.xboxBadge = g.xboxBadge;
      if (g.platforms) {
        existing.platforms = [...new Set([...existing.platforms, ...g.platforms])];
      }
      if (g.summary && g.summary.length > (existing.summary?.length || 0) && /[\u0600-\u06FF]/.test(g.summary)) {
        existing.summary = g.summary;
      }
      continue;
    }
    if (key) byNormTitle.set(key, g);
    games.push(g);
  }

  // Enrich RAWG & Xbox Game Pass titles with REAL Steam Arabic language detection when exact title exists on Steam
  let crossChecked = 0;
  for (const g of games) {
    if (g.arabicStatus !== 'unconfirmed') continue;
    const matched = await lookupArabicOnSteamByTitle(g.englishTitle || g.title);
    if (matched) {
      if (matched.status && matched.status !== 'unconfirmed') {
        g.arabicStatus = matched.status;
        g.arabicSource = `${matched.source} (مطابقة العنوان)`;
      }
      if (g.priceSar == null && matched.priceSar != null) {
        g.priceSar = matched.priceSar;
        g.priceUsd = Number((matched.priceSar / 3.75).toFixed(2));
        g.storeLabel = 'Steam السعودية / المتاجر';
      }
      if (!g.releaseDate && matched.realReleaseDate) {
        g.releaseDate = matched.realReleaseDate;
      }
      if ((!g.screenshots || !g.screenshots.length) && matched.screenshots?.length) {
        g.screenshots = matched.screenshots;
      }
      g.summary = buildArabicSummary({
        genre: g.genre.replace(/\s*•\s*Game Pass/i, ''),
        platforms: g.platforms,
        storeLabel: g.storeLabel,
        isUpcoming: g.status === 'upcoming',
        isFree: g.priceSar === 0,
        arabicStatus: g.arabicStatus,
        priceSar: g.priceSar ?? null,
      });
      crossChecked += 1;
    }
    await sleep(120);
  }
  if (crossChecked > 0) {
    console.log(`  ✓ Steam cross-check verified Arabic status for ${crossChecked} console/Game Pass titles`);
  }

  // Sort final games list cleanly: upcoming WITH confirmed date soonest-first, then TBD upcoming, then newly released newest-first
  games.sort((a, b) => {
    const aUp = a.status === 'upcoming';
    const bUp = b.status === 'upcoming';
    if (aUp && !bUp) return -1;
    if (!aUp && bUp) return 1;
    if (aUp) {
      const aHas = Boolean(a.releaseDate);
      const bHas = Boolean(b.releaseDate);
      if (aHas && !bHas) return -1;
      if (!aHas && bHas) return 1;
      if (!aHas && !bHas) return 0;
      return Date.parse(a.releaseDate) - Date.parse(b.releaseDate);
    }
    return Date.parse(b.releaseDate || 0) - Date.parse(a.releaseDate || 0);
  });

  // Console-first deals ordering: skip expired deals right away!
  const nowMs = Date.now();
  const seenTitles = new Set();
  const deals = [];
  for (const d of [...ps.psPlusDeals, ...xbox.deals, ...epicDeals, ...steam.saSpecialDeals, ...csDeals]) {
    if (d.expiresAt && Date.parse(d.expiresAt) <= nowMs) continue;
    const key = d.title.toLowerCase().trim();
    if (seenTitles.has(key)) continue;
    seenTitles.add(key);
    deals.push(d);
  }

  // Rolling news archive (keep up to 40 items across syncs for Radar pagination)
  let prevNews = [];
  try {
    if (fs.existsSync(OUT_FILE)) {
      prevNews = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'))?.news || [];
    }
  } catch {
    prevNews = [];
  }
  const seenNewsUrls = new Set();
  const archivedNews = [];
  for (const item of [...ps.news, ...prevNews]) {
    const key = item.url || item.title;
    if (!key || seenNewsUrls.has(key)) continue;
    seenNewsUrls.add(key);
    archivedNews.push(item);
    if (archivedNews.length >= 40) break;
  }

  const payload = {
    updatedAt: new Date().toISOString(),
    sources: {
      ps5: ps.ps5Games.length,
      psPlus: ps.psPlusDeals.length,
      xboxCatalog: xbox.totalCatalog,
      xboxComingSoon: xbox.games.length,
      xboxDeals: xbox.deals.length,
      epic: epicDeals.length,
      steamGames: steam.games.length,
      steamSpecials: steam.saSpecialDeals.length,
      cheapShark: csDeals.length,
      rawg: rawgGames.length,
    },
    rawgEnabled: Boolean(process.env.RAWG_API_KEY),
    errors,
    games,
    deals,
    news: archivedNews,
  };

  const serialized = JSON.stringify(payload, null, 2);
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, serialized, 'utf8');
  fs.mkdirSync(path.dirname(PUBLIC_OUT_FILE), { recursive: true });
  fs.writeFileSync(PUBLIC_OUT_FILE, serialized, 'utf8');
  console.log(`✅ Saved ${games.length} live games (PS5 + Xbox + PC), ${deals.length} deals, & ${ps.news.length} PS news to src/data/liveCache.json & public/data/liveCache.json`);
}

main().catch((err) => {
  console.error('Fatal sync error:', err);
  process.exit(1);
});
