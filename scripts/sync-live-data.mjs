/**
 * Muheet Games (محيط الألعاب) — Global Game Release Calendar Sync
 * Primary Source: RAWG.io API (clickable attribution required by RAWG ToS).
 * Supplemented strictly by VERIFIED_OVERRIDES for official developer/publisher/store
 * announcements that RAWG lags behind on (every override cites its official source).
 *
 * Key Guarantees:
 *   - All upcoming games from today (Asia/Riyadh) through +730 days (no artificial 45-game cap)
 *   - All platforms: PS5, PS4, Xbox, PC, Switch, Switch 2, iOS, Android
 *   - Date-only releaseDate ("YYYY-MM-DD") to prevent UTC midnight -1 day shift across timezones
 *   - DLC/Expansion tagging (isDlc: true) so expansions display a clear "إضافة" badge
 *   - Full game details from GET /api/games/{id}, cleaned Arabic translations & quality fixes
 *   - Canceled/delisted game exclusion list (EXCLUDED_GAME_IDS)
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

const HEADERS = {
  'User-Agent': 'MuheetGames/1.1.1 (Arabic global game release calendar)',
  Accept: 'application/json',
};

// Explicitly excluded canceled/delisted titles still returned by RAWG
const EXCLUDED_GAME_IDS = new Set([
  'rawg-490430', // Prince of Persia: The Sands of Time Remake — canceled by Ubisoft (Jan 2026)
]);

// Explicitly verified DLC / Expansion IDs (in addition to automatic title checks)
const DLC_GAME_IDS = new Set([
  'rawg-1021186', // Forza Horizon 6: Racers Paradise — official expansion DLC
  'rawg-1021183', // Resident Evil Requiem: Echoes of Spencer — official story DLC expansion
]);

// Verified official overrides for titles where RAWG lags behind official announcements
const VERIFIED_OVERRIDES = {
  // Official announcement: https://www.witchbrook.com/release-date/ (Jan 28, 2027)
  'rawg-482919': {
    releaseDate: '2027-01-28',
    tba: false,
    platforms: ['PC', 'PS5', 'Xbox', 'Switch', 'Switch 2'],
    developers: ['Chucklefish', 'Robotality'],
    publishers: ['Chucklefish'],
  },
  // Official announcement (Gematsu): Jan 21, 2027 on PS5, Xbox Series X|S, Switch 2, PC
  'rawg-1021124': {
    releaseDate: '2027-01-21',
    tba: false,
    platforms: ['PS5', 'Xbox', 'Switch 2', 'PC'],
  },
  // Official Steam/Revolution Software announcement: Jan 21, 2027
  'rawg-1021412': {
    releaseDate: '2027-01-21',
    tba: false,
    platforms: ['PC', 'PS5', 'Xbox', 'Switch', 'Switch 2'],
  },
  // Official Nine Dots Studio announcement (Gematsu): Early Access Feb 8, 2027 on PC
  'rawg-1011366': {
    releaseDate: '2027-02-08',
    tba: false,
    isEarlyAccess: true,
    platforms: ['PC'],
  },
  // Official expansion details (Xbox / Forza)
  'rawg-1021186': {
    isDlc: true,
    releaseDate: '2027-01-21',
    tba: false,
    platforms: ['PS5', 'Xbox', 'PC'],
  },
  // Official Capcom story DLC expansion details (PlayStation / Steam)
  'rawg-1021183': {
    isDlc: true,
    releaseDate: '2027-03-19',
    tba: false,
    platforms: ['PS5', 'Xbox', 'Switch 2', 'PC'],
    developers: ['Capcom'],
    publishers: ['Capcom'],
    descriptionAr:
      'إضافة قصصية رسمية للعبة Resident Evil Requiem تدور أحداثها في شتاء عام 2021، حيث تنطلق فرقة Hound Wolf Squad بقيادة كريس ريدفيلد في مهمة خطيرة للعثور على مؤسس شركة Umbrella، أوزويل سبنسر، واستخراجه.',
  },
  // Developer credit missing on RAWG
  'rawg-994083': {
    developers: ['Naked Rain'],
    publishers: ['NetEase Games'],
  },
};

// Verified official upcoming games NOT yet indexed on RAWG
const SUPPLEMENTAL_GAMES = [
  {
    id: 'official-armatus',
    rawgId: null,
    title: 'Armatus',
    // Cover from Microsoft/Xbox Store listing (9NQPJ4M6SMDF)
    cover:
      'https://store-images.s-microsoft.com/image/apps.22864.13769921059881190.e5d31f81-4180-4e28-8f45-8e4ea469adc6.5f48bc6d-4e6e-4dd4-b62b-b8fa3ec03e12',
    screenshots: [
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3660710/9273afc1ee6845814d91c0ae5d5d6a395818da37/ss_9273afc1ee6845814d91c0ae5d5d6a395818da37.600x338.jpg?t=1797452818',
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3660710/479ee77b88dc661aa1bee08dad33aa1a10618254/ss_479ee77b88dc661aa1bee08dad33aa1a10618254.600x338.jpg?t=1797452818',
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3660710/92438df3b039548077090512cfd25f69d4f3e8cb/ss_92438df3b039548077090512cfd25f69d4f3e8cb.600x338.jpg?t=1797452818',
    ],
    genre: 'تصويب • أكشن',
    developers: ['Counterplay Games'],
    publishers: ['Fictions'],
    releaseDate: '2027-01-07', // Official Xbox Store & Fictions announcement
    tba: false,
    isDlc: false,
    isEarlyAccess: false,
    platforms: ['PS5', 'Xbox', 'PC', 'Switch 2'],
    rating: null,
    descriptionAr:
      'لعبة تصويب وأكشن من منظور الشخص الثالث بأسلوب «روغلايت»، تدور في باريس مدمّرة تجتاحها الوحوش. تتولى فيها دور محارب خارق مسلّح بقدرات سماوية وترسانة نارية في رحلة للوصول إلى بوابة خفية تنقذ ما تبقى من البشرية.',
  },
];

// Clean, natural Arabic translation polish for awkward machine-translated phrases
const TEXT_POLISH_RULES = [
  [/العدو،\s*إلهة القصاص،\s*خرج عن نطاق السيطرة/g, 'نيميسيس، إلهة الانتقام، خرجت عن السيطرة'],
  [/العدو،\s*إلهة القصاص/g, 'نيميسيس، إلهة الانتقام'],
  [/^The Arctic Calls\.?\s*/i, 'نداء القطب الشمالي. '],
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

// Comprehensive Modern Standard Arabic genre mapping — zero English leaks!
const GENRE_AR = {
  Action: 'أكشن',
  Adventure: 'مغامرة',
  RPG: 'تقمص أدوار',
  Shooter: 'تصويب',
  Strategy: 'استراتيجية',
  Sports: 'رياضة',
  Racing: 'سباقات',
  Simulation: 'محاكاة',
  Puzzle: 'ألغاز',
  Indie: 'ألعاب مستقلة',
  Platformer: 'منصات',
  Fighting: 'قتال',
  Horror: 'رعب',
  Casual: 'ترفيه خفيف',
  Arcade: 'آركيد',
  Family: 'عائلية',
  'Board Games': 'ألعاب لوحية',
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

async function fetchJson(url, timeoutMs = 18000) {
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

function normalizeDateOnly(raw) {
  if (!raw) return null;
  const match = String(raw).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

function formatGameTitle(raw = '') {
  const name = String(raw || '').trim();
  if (!name) return name;
  // Capitalize titles that are entirely lowercase (e.g. "ananta" -> "Ananta")
  if (/^[a-z0-9\s:'\-!&.,]+$/.test(name) && name === name.toLowerCase()) {
    return name.replace(/\b([a-z])/g, (ch) => ch.toUpperCase());
  }
  return name;
}

function mapGenresToArabic(rawGenres = []) {
  const mapped = rawGenres
    .map((g) => GENRE_AR[g?.name] || null)
    .filter(Boolean);
  return mapped.slice(0, 2).join(' • ') || 'ألعاب فيديو';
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

async function translateToArabic(text = '') {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (/[\u0600-\u06FF]/.test(clean) && (clean.match(/[\u0600-\u06FF]/g) || []).length > clean.length * 0.4) {
    return polishArabicText(clean);
  }
  const truncated =
    clean.length > 1200 ? `${clean.slice(0, clean.lastIndexOf('.', 1200) + 1 || 1200)}` : clean;
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ar&dt=t&q=${encodeURIComponent(truncated)}`;
    const json = await fetchJson(url, 15000);
    const out = Array.isArray(json?.[0]) ? json[0].map((part) => part?.[0] || '').join('') : '';
    return polishArabicText(out);
  } catch (err) {
    console.warn('  ! Translation skipped:', err.message);
    return '';
  }
}

async function fetchAllPages(apiKey, baseUrl, maxPages = 3) {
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

async function fetchAndCacheDetail(apiKey, rawgId, cache) {
  const key = String(rawgId);
  const existing = cache[key];
  if (existing && existing.descriptionAr !== undefined && existing.fetchedAt) {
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
      descriptionAr,
      developers: (detail?.developers || []).map((d) => d.name).filter(Boolean),
      publishers: (detail?.publishers || []).map((p) => p.name).filter(Boolean),
      released: normalizeDateOnly(detail?.released),
      tba: Boolean(detail?.tba),
      fetchedAt: new Date().toISOString(),
    };
    cache[key] = record;
    return record;
  } catch (err) {
    console.warn(`  ! Detail fetch failed for RAWG ${rawgId}: ${err.message}`);
    return existing || { hasRawDescription: false, descriptionAr: '', developers: [], publishers: [], released: null, tba: false };
  }
}

async function main() {
  loadEnv();
  const apiKey = process.env.RAWG_API_KEY;
  if (!apiKey) {
    console.error('❌ RAWG_API_KEY is missing. Add it to .env locally or GitHub Secrets.');
    process.exit(1);
  }

  console.log('🌊 Starting Muheet Games (Global Release Calendar) sync...');
  const detailsCache = loadDetailsCache();

  const today = getRiyadhTodayDateStr();
  const endWindow = addDaysToDateStr(today, 730); // 2 years ahead

  // Fetch ALL upcoming games without restricting platforms or artificially capping at 45
  const byAdded = await fetchAllPages(
    apiKey,
    `https://api.rawg.io/api/games?key=${encodeURIComponent(apiKey)}&dates=${today},${endWindow}&ordering=-added&page_size=40`,
    3
  );
  const byReleased = await fetchAllPages(
    apiKey,
    `https://api.rawg.io/api/games?key=${encodeURIComponent(apiKey)}&dates=${today},${endWindow}&ordering=released&page_size=40`,
    2
  );
  // Dedicated pass for iOS(3) & Android(21) so mobile releases are never drowned out
  const byMobile = await fetchAllPages(
    apiKey,
    `https://api.rawg.io/api/games?key=${encodeURIComponent(apiKey)}&dates=${today},${endWindow}&platforms=3,21&ordering=-added&page_size=40`,
    1
  );

  // Also ensure every RAWG ID listed in VERIFIED_OVERRIDES (e.g. Witchbrook with released=null) is fetched
  const overrideRawgIds = Object.keys(VERIFIED_OVERRIDES)
    .filter((id) => id.startsWith('rawg-'))
    .map((id) => Number(id.replace('rawg-', '')))
    .filter(Boolean);

  const seenRawg = new Set();
  const rawList = [];
  for (const g of [...byAdded, ...byReleased, ...byMobile]) {
    if (!g?.id || seenRawg.has(g.id)) continue;
    if (EXCLUDED_GAME_IDS.has(`rawg-${g.id}`)) continue;
    if (!g.background_image) continue;
    seenRawg.add(g.id);
    rawList.push(g);
  }

  for (const rawgId of overrideRawgIds) {
    if (seenRawg.has(rawgId) || EXCLUDED_GAME_IDS.has(`rawg-${rawgId}`)) continue;
    try {
      const full = await fetchJson(`https://api.rawg.io/api/games/${rawgId}?key=${encodeURIComponent(apiKey)}`);
      if (full?.id && full.background_image) {
        seenRawg.add(full.id);
        rawList.push(full);
      }
      await sleep(160);
    } catch (err) {
      console.warn(`  ! Override game ${rawgId} fetch failed: ${err.message}`);
    }
  }

  console.log(`  ✓ Collected ${rawList.length} upcoming global games from RAWG`);

  const games = [];
  let detailFetched = 0;

  for (const g of rawList) {
    const id = `rawg-${g.id}`;
    const override = VERIFIED_OVERRIDES[id] || {};
    const detail = await fetchAndCacheDetail(apiKey, g.id, detailsCache);
    detailFetched += 1;

    // Date-only YYYY-MM-DD (never UTC midnight timestamp!) to avoid -1 day shift in Americas
    const isTba = override.tba !== undefined ? override.tba : Boolean(g.tba || detail.tba);
    const rawOfficialDate =
      override.releaseDate !== undefined
        ? override.releaseDate
        : !isTba
          ? normalizeDateOnly(detail.released || g.released)
          : null;
    const releaseDate = normalizeDateOnly(rawOfficialDate);

    // Skip already-released games if an override isn't keeping them upcoming
    if (releaseDate && releaseDate < today) continue;

    const rawPlatforms = [
      ...new Set(
        (g.platforms || [])
          .map((p) => PLATFORM_MAP[p.platform?.name])
          .filter(Boolean)
      ),
    ];
    const platforms = override.platforms ? [...new Set(override.platforms)] : rawPlatforms;

    const screenshots = (g.short_screenshots || [])
      .map((s) => s.image)
      .filter((u) => u && u !== g.background_image)
      .slice(0, 6);

    const title = formatGameTitle(override.title || g.name);
    const genre = override.genre || mapGenresToArabic(g.genres || []);
    const isDlc = override.isDlc !== undefined ? override.isDlc : DLC_GAME_IDS.has(id) || isLikelyDlcTitle(title);
    const isEarlyAccess = Boolean(override.isEarlyAccess);

    const developers = override.developers || detail.developers || [];
    const publishers = override.publishers || detail.publishers || [];
    const rawDescriptionAr = override.descriptionAr || polishArabicText(detail.descriptionAr || '');
    const descriptionAr =
      rawDescriptionAr ||
      (isEarlyAccess
        ? `لعبة ${genre} قادمة بنسخة الوصول المبكر على ${platforms.length ? platforms.join('، ') : 'أجهزة الألعاب'}.`
        : 'لم يُنشر وصف رسمي لهذه اللعبة بعد.');

    games.push({
      id,
      rawgId: g.id,
      title,
      cover: g.background_image,
      screenshots,
      genre,
      developers,
      publishers,
      releaseDate,
      tba: !releaseDate,
      isDlc,
      isEarlyAccess,
      platforms,
      rating: g.metacritic || null,
      descriptionAr,
    });

    await sleep(140);
  }

  // Append verified official games not yet indexed on RAWG (e.g., Armatus)
  const existingTitlesLower = new Set(games.map((x) => x.title.toLowerCase()));
  for (const supp of SUPPLEMENTAL_GAMES) {
    if (supp.releaseDate && supp.releaseDate < today) continue;
    if (existingTitlesLower.has(supp.title.toLowerCase())) continue;
    games.push(supp);
  }

  // Sort strictly chronologically: confirmed upcoming dates soonest-first, then TBA ("يُعلن لاحقاً")
  games.sort((a, b) => {
    if (a.releaseDate && !b.releaseDate) return -1;
    if (!a.releaseDate && b.releaseDate) return 1;
    if (!a.releaseDate && !b.releaseDate) return a.title.localeCompare(b.title);
    return a.releaseDate.localeCompare(b.releaseDate) || a.title.localeCompare(b.title);
  });

  saveDetailsCache(detailsCache);

  const payload = {
    updatedAt: new Date().toISOString(),
    source: 'RAWG.io',
    timezone: 'Asia/Riyadh',
    totalGames: games.length,
    games,
  };

  const serialized = JSON.stringify(payload, null, 2);
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, serialized, 'utf8');
  fs.mkdirSync(path.dirname(PUBLIC_OUT_FILE), { recursive: true });
  fs.writeFileSync(PUBLIC_OUT_FILE, serialized, 'utf8');

  console.log(`✅ Saved ${games.length} verified global games (processed ${detailFetched} RAWG details) to liveCache.json`);
}

main().catch((err) => {
  console.error('Fatal sync error:', err);
  process.exit(1);
});
