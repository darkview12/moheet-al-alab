/**
 * Muheet Games (محيط الألعاب) — Multi-Source Global Game Release Calendar Sync
 * Sources:
 *   1. RAWG.io API (clickable attribution required by RAWG ToS)
 *   2. Optional IGDB API (Twitch) — auto-enabled when IGDB_CLIENT_ID & IGDB_CLIENT_SECRET are set
 *      Provides broader coverage (incl. mobile, Switch 2, indie), exact release precision flags,
 *      DLC categories, screenshots, developers & publishers with far fewer placeholders.
 *   3. VERIFIED_OVERRIDES — explicit official announcements correcting lagged RAWG records
 *
 * Automated Hygiene:
 *   - Automatically rejects RAWG placeholder "YYYY-12-31" dates (turns them into "يُعلن لاحقاً")
 *   - Automatically drops non-game entries (no platforms + URL in description, or excluded IDs)
 *   - Automatically fetches /games/{id}/screenshots when short_screenshots is empty (e.g. Witchbrook)
 *   - Stores date-only releaseDate ("YYYY-MM-DD") to prevent UTC -1 day shifts across timezones
 *   - Supports releaseWindow ("ربيع 2027", "2028", etc.) when only a season/year is officially announced
 *   - Tags DLC/Expansions (isDlc: true) and Early Access (isEarlyAccess: true)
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
  'User-Agent': 'MuheetGames/1.1 (Arabic global game release calendar)',
  Accept: 'application/json',
};

// Explicitly excluded canceled/delisted titles or non-game web entries returned by RAWG
const EXCLUDED_GAME_IDS = new Set([
  'rawg-490430', // Prince of Persia: The Sands of Time Remake — canceled by Ubisoft (Jan 2026)
  'rawg-264720', // Gerenimot — online drawing website (not a video game release)
]);

// Explicitly verified DLC / Expansion IDs (in addition to automatic title/IGDB category checks)
const DLC_GAME_IDS = new Set([
  'rawg-1021186', // Forza Horizon 6: Racers Paradise — official expansion DLC
  'rawg-1021183', // Resident Evil Requiem: Echoes of Spencer — official story DLC expansion
  'rawg-1018013', // The Witcher 3: Songs of the Past — official CD Projekt Red expansion DLC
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
  // Official Steam / Revolution Software announcement: Jan 21, 2027
  'rawg-1021412': {
    releaseDate: '2027-01-21',
    tba: false,
    platforms: ['PC', 'PS5', 'Xbox', 'Switch', 'Switch 2'],
  },
  // Official announcement (Gematsu): delayed to Jan 20, 2027
  'rawg-973370': {
    releaseDate: '2027-01-20',
    tba: false,
  },
  // Official announcement (Gematsu): Jan 27, 2027 on PC and PS5
  'rawg-1021086': {
    title: 'Prison of Husks',
    releaseDate: '2027-01-27',
    tba: false,
    platforms: ['PC', 'PS5'],
  },
  // Official Nine Dots Studio announcement (Gematsu): Early Access Feb 8, 2027 on PC
  'rawg-1011366': {
    releaseDate: '2027-02-08',
    tba: false,
    isEarlyAccess: true,
    platforms: ['PC'],
  },
  // Official announcement (Gematsu / Sony): Spring 2027 (no exact day yet — do NOT show fake May 31)
  'rawg-1009837': {
    releaseDate: null,
    tba: true,
    releaseWindow: 'ربيع 2027',
  },
  // Official delay report (GameSpot): pushed to 2028
  'rawg-1015411': {
    releaseDate: null,
    tba: true,
    releaseWindow: '2028',
  },
  // Nintendo Switch 2 exclusive
  'rawg-1019941': {
    platforms: ['Switch 2'],
    developers: ['MercurySteam', 'Nintendo EPD'],
    publishers: ['Nintendo'],
  },
  // Marvelous confirmed platforms
  'rawg-1019940': {
    platforms: ['Switch 2', 'PS5', 'Xbox', 'PC'],
    developers: ['Marvelous'],
    publishers: ['Marvelous'],
  },
  // Bandai Namco confirmed platforms
  'rawg-1019803': {
    platforms: ['PS5', 'Xbox', 'PC'],
    publishers: ['Bandai Namco Entertainment'],
  },
  // Creative Assembly / SEGA confirmed platforms (no exact date yet)
  'rawg-1018092': {
    releaseDate: null,
    tba: true,
    platforms: ['PC', 'PS5', 'Xbox', 'Switch 2'],
    developers: ['Creative Assembly'],
    publishers: ['SEGA'],
  },
  // CD Projekt Red / Fool's Theory official expansion (2027 window)
  'rawg-1018013': {
    isDlc: true,
    releaseDate: null,
    tba: true,
    releaseWindow: '2027',
    platforms: ['PC', 'PS5', 'Xbox', 'Switch 2'],
    developers: ['CD Projekt Red', "Fool's Theory"],
    publishers: ['CD Projekt Red'],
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
    releaseDate: '2027-01-07',
    releaseWindow: null,
    tba: false,
    isDlc: false,
    isEarlyAccess: false,
    platforms: ['PS5', 'Xbox', 'PC', 'Switch 2'],
    rating: null,
    descriptionAr:
      'لعبة تصويب وأكشن من منظور الشخص الثالث بأسلوب «روغلايت»، تدور في باريس مدمّرة تجتاحها الوحوش. تتولى فيها دور محارب خارق مسلّح بقدرات سماوية وترسانة نارية في رحلة للوصول إلى بوابة خفية تنقذ ما تبقى من البشرية.',
  },
];

// Clean, natural Arabic translation polish for known awkward machine-translated phrases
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

// Comprehensive Modern Standard Arabic genre mapping — zero English leaks!
const GENRE_AR = {
  Action: 'أكشن',
  Adventure: 'مغامرة',
  RPG: 'تقمص أدوار',
  "Role-playing (RPG)": 'تقمص أدوار',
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

async function fetchJson(url, options = {}, timeoutMs = 18000) {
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

function normalizeDateOnly(raw) {
  if (!raw) return null;
  const match = String(raw).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

/**
 * Automatically rejects common store/database year-end placeholder dates (YYYY-12-31).
 */
function isPlaceholderDate(dateOnly) {
  return Boolean(dateOnly && dateOnly.endsWith('-12-31'));
}

function formatGameTitle(raw = '') {
  const name = String(raw || '').trim();
  if (!name) return name;
  // Convert fully lowercase or ALL-CAPS titles (preserve short acronyms like POLYARIS? Keep <= 8 chars uppercase unless multi-word)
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

function isLikelyNonGameEntry(title = '', rawDesc = '', platforms = []) {
  if (!platforms.length && /https?:\/\//i.test(rawDesc || '')) return true;
  if (/pictionary/i.test(rawDesc || '') && !platforms.length) return true;
  return false;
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
    const json = await fetchJson(url, {}, 15000);
    const out = Array.isArray(json?.[0]) ? json[0].map((part) => part?.[0] || '').join('') : '';
    return polishArabicText(out);
  } catch (err) {
    console.warn('  ! Translation skipped:', err.message);
    return '';
  }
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

/**
 * Optional IGDB integration (Twitch Developer Credentials).
 * Activated automatically whenever IGDB_CLIENT_ID and IGDB_CLIENT_SECRET are set.
 */
async function fetchIgdbUpcomingGames(today, endWindow, detailsCache) {
  const clientId = process.env.IGDB_CLIENT_ID;
  const clientSecret = process.env.IGDB_CLIENT_SECRET;
  if (!clientId || !clientSecret) return [];

  console.log('  🎮 IGDB credentials detected — fetching verified upcoming releases from IGDB...');
  try {
    const tokenRes = await fetchJson(
      `https://id.twitch.tv/oauth2/token?client_id=${encodeURIComponent(clientId)}&client_secret=${encodeURIComponent(clientSecret)}&grant_type=client_credentials`,
      { method: 'POST' }
    );
    const accessToken = tokenRes?.access_token;
    if (!accessToken) throw new Error('No Twitch access token returned');

    const startEpoch = Math.floor(Date.parse(`${today}T00:00:00+03:00`) / 1000);
    const endEpoch = Math.floor(Date.parse(`${endWindow}T23:59:59+03:00`) / 1000);

    const body = `
      fields id,name,summary,category,first_release_date,release_dates.date,release_dates.date_format,platforms,genres.name,involved_companies.developer,involved_companies.publisher,involved_companies.company.name,cover.image_id,screenshots.image_id,aggregated_rating;
      where first_release_date >= ${startEpoch} & first_release_date <= ${endEpoch} & cover != null;
      sort first_release_date asc;
      limit 250;
    `;

    const rows = await fetchJson('https://api.igdb.com/v4/games', {
      method: 'POST',
      headers: {
        'Client-ID': clientId,
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
        'Content-Type': 'text/plain',
      },
      body,
    });

    const out = [];
    for (const row of rows || []) {
      if (!row?.id || !row?.name || !row?.cover?.image_id) continue;
      const exactRelease = (row.release_dates || []).find((rd) => rd.date && rd.date_format === 0);
      const epoch = exactRelease?.date || null;
      const dateStr = epoch ? new Date(epoch * 1000).toISOString().slice(0, 10) : null;
      const safeDate = dateStr && !isPlaceholderDate(dateStr) ? dateStr : null;
      const platforms = [...new Set((row.platforms || []).map((pid) => IGDB_PLATFORM_MAP[pid]).filter(Boolean))];
      if (!platforms.length) continue;

      const cacheKey = `igdb-${row.id}`;
      let descAr = detailsCache[cacheKey]?.descriptionAr;
      if (descAr === undefined && row.summary) {
        descAr = await translateToArabic(row.summary);
        detailsCache[cacheKey] = { descriptionAr: descAr, fetchedAt: new Date().toISOString() };
        await sleep(80);
      }

      const developers = (row.involved_companies || [])
        .filter((c) => c.developer && c.company?.name)
        .map((c) => c.company.name);
      const publishers = (row.involved_companies || [])
        .filter((c) => c.publisher && c.company?.name)
        .map((c) => c.company.name);

      out.push({
        id: `igdb-${row.id}`,
        rawgId: null,
        igdbId: row.id,
        title: formatGameTitle(row.name),
        cover: `https://images.igdb.com/igdb/image/upload/t_cover_big/${row.cover.image_id}.jpg`,
        screenshots: (row.screenshots || [])
          .slice(0, 6)
          .map((s) => `https://images.igdb.com/igdb/image/upload/t_screenshot_med/${s.image_id}.jpg`),
        genre: mapGenresToArabic(row.genres || []),
        developers: [...new Set(developers)],
        publishers: [...new Set(publishers)],
        releaseDate: safeDate,
        releaseWindow: null,
        tba: !safeDate,
        isDlc: row.category === 1 || row.category === 2 || isLikelyDlcTitle(row.name),
        isEarlyAccess: false,
        platforms,
        rating: row.aggregated_rating ? Math.round(row.aggregated_rating) : null,
        descriptionAr: polishArabicText(descAr || '') || 'لم يُنشر وصف رسمي لهذه اللعبة بعد.',
      });
    }
    console.log(`  ✓ IGDB contributed ${out.length} upcoming games`);
    return out;
  } catch (err) {
    console.warn(`  ! IGDB sync skipped: ${err.message}`);
    return [];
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
  const endWindow = addDaysToDateStr(today, 730);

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

  console.log(`  ✓ Collected ${rawList.length} upcoming candidate entries from RAWG`);

  const games = [];
  let detailFetched = 0;

  for (const g of rawList) {
    const id = `rawg-${g.id}`;
    if (EXCLUDED_GAME_IDS.has(id)) continue;

    const override = VERIFIED_OVERRIDES[id] || {};
    const detail = await fetchAndCacheDetail(apiKey, g.id, detailsCache);
    detailFetched += 1;

    const rawPlatforms = [
      ...new Set(
        (g.platforms || [])
          .map((p) => PLATFORM_MAP[p.platform?.name])
          .filter(Boolean)
      ),
    ];
    const platforms = override.platforms ? [...new Set(override.platforms)] : rawPlatforms;

    const title = formatGameTitle(override.title || g.name);
    if (
      !override.title &&
      !override.platforms &&
      isLikelyNonGameEntry(title, detail.rawDescriptionSample || detail.descriptionAr, platforms)
    ) {
      console.log(`  – Skipped non-game entry: ${title} (${id})`);
      continue;
    }

    // Strict date hygiene: reject YYYY-12-31 placeholders automatically unless explicitly overridden
    const isTba = override.tba !== undefined ? override.tba : Boolean(g.tba || detail.tba);
    let releaseDate = null;
    if (override.releaseDate !== undefined) {
      releaseDate = normalizeDateOnly(override.releaseDate);
    } else if (!isTba) {
      const candidate = normalizeDateOnly(detail.released || g.released);
      releaseDate = candidate && !isPlaceholderDate(candidate) ? candidate : null;
    }

    if (releaseDate && releaseDate < today) continue;

    let screenshots = (g.short_screenshots || [])
      .map((s) => s.image)
      .filter((u) => u && u !== g.background_image)
      .slice(0, 6);

    // Backfill screenshots from /games/{id}/screenshots (e.g. Witchbrook) when list response omits them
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

    const genre = override.genre || mapGenresToArabic(g.genres || []);
    const isDlc =
      override.isDlc !== undefined ? override.isDlc : DLC_GAME_IDS.has(id) || isLikelyDlcTitle(title);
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
      releaseWindow: override.releaseWindow || null,
      tba: !releaseDate,
      isDlc,
      isEarlyAccess,
      platforms,
      rating: g.metacritic || null,
      descriptionAr,
    });

    await sleep(100);
  }

  // Optional IGDB expansion (auto-merges by normalized title without duplicating RAWG entries)
  const igdbGames = await fetchIgdbUpcomingGames(today, endWindow, detailsCache);
  const existingKeys = new Set(games.map((x) => x.title.toLowerCase().replace(/[^a-z0-9]/g, '')));
  for (const ig of igdbGames) {
    const key = ig.title.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (existingKeys.has(key)) continue;
    existingKeys.add(key);
    games.push(ig);
  }

  // Append verified official games not yet indexed on RAWG/IGDB (e.g. Armatus)
  for (const supp of SUPPLEMENTAL_GAMES) {
    if (supp.releaseDate && supp.releaseDate < today) continue;
    const key = supp.title.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (existingKeys.has(key)) continue;
    existingKeys.add(key);
    games.push(supp);
  }

  // Sort strictly chronologically: confirmed upcoming dates soonest-first, then releaseWindow, then TBA
  games.sort((a, b) => {
    if (a.releaseDate && !b.releaseDate) return -1;
    if (!a.releaseDate && b.releaseDate) return 1;
    if (!a.releaseDate && !b.releaseDate) {
      if (a.releaseWindow && !b.releaseWindow) return -1;
      if (!a.releaseWindow && b.releaseWindow) return 1;
      return a.title.localeCompare(b.title);
    }
    return a.releaseDate.localeCompare(b.releaseDate) || a.title.localeCompare(b.title);
  });

  saveDetailsCache(detailsCache);

  const sources = igdbGames.length > 0 ? ['RAWG.io', 'IGDB'] : ['RAWG.io'];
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

  console.log(`✅ Saved ${games.length} verified global games (${sources.join(' + ')}, processed ${detailFetched} RAWG details)`);
}

main().catch((err) => {
  console.error('Fatal sync error:', err);
  process.exit(1);
});
