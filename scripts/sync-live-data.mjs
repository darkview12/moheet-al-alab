/**
 * Muheet Games (محيط الألعاب) — Multi-Source Global Game Release Calendar Sync
 * Primary Sources:
 *   1. IGDB API (Twitch) — auto-enabled when IGDB_CLIENT_ID & IGDB_CLIENT_SECRET are set
 *      Provides rich coverage across PS5, PS4, Xbox, PC, Switch, Switch 2, iOS & Android,
 *      with real release_dates precision flags (exact day vs month/quarter/year/TBD),
 *      official game_type (DLC/Expansion detection), covers, screenshots, devs & publishers.
 *   2. RAWG.io API — supplemental metadata & coverage (clickable attribution required by ToS).
 *   3. VERIFIED_OVERRIDES — explicit official announcements correcting lagged database records.
 *
 * Automated Hygiene:
 *   - Never emits fake YYYY-12-31 placeholder dates (converts to releaseWindow or "يُعلن لاحقاً")
 *   - Converts IGDB month/quarter/year release_dates into natural Arabic releaseWindow values
 *   - Automatically drops non-game web entries (no platforms + URL in description, or excluded IDs)
 *   - Stores date-only releaseDate ("YYYY-MM-DD") to prevent UTC -1 day shifts across timezones
 *   - Deduplicates cleanly across IGDB + RAWG + supplemental entries by normalized title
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
  'User-Agent': 'MuheetGames/1.2 (Arabic global game release calendar)',
  Accept: 'application/json',
};

// Explicitly excluded canceled/delisted titles or non-game entries
const EXCLUDED_GAME_IDS = new Set([
  'rawg-490430', // Prince of Persia: The Sands of Time Remake — canceled by Ubisoft (Jan 2026)
  'rawg-264720', // Gerenimot — online drawing website (not a video game release)
]);

const EXCLUDED_TITLE_KEYS = new Set([
  'princeofpersiathesandsoftimeremake',
  'gerenimot',
]);

// Explicitly verified DLC / Expansion IDs (in addition to automatic IGDB game_type & title checks)
const DLC_GAME_IDS = new Set([
  'rawg-1021186', // Forza Horizon 6: Racers Paradise — official expansion DLC
  'rawg-1021183', // Resident Evil Requiem: Echoes of Spencer — official story DLC expansion
  'rawg-1018013', // The Witcher 3: Songs of the Past — official CD Projekt Red expansion DLC
]);

const DLC_TITLE_KEYS = new Set([
  'forzahorizon6racersparadise',
  'residentevilrequiemechoesofspencer',
  'thewitcher3songsofthepast',
]);

// Verified official overrides keyed by normalized title OR record ID
const VERIFIED_OVERRIDES_BY_ID = {
  'rawg-482919': {
    releaseDate: '2027-01-28',
    tba: false,
    platforms: ['PC', 'PS5', 'Xbox', 'Switch', 'Switch 2'],
    developers: ['Chucklefish', 'Robotality'],
    publishers: ['Chucklefish'],
  },
  'rawg-1021124': {
    releaseDate: '2027-01-21',
    tba: false,
    platforms: ['PS5', 'Xbox', 'Switch 2', 'PC'],
  },
  'rawg-1021412': {
    releaseDate: '2027-01-21',
    tba: false,
    platforms: ['PC', 'PS5', 'Xbox', 'Switch', 'Switch 2'],
  },
  'rawg-973370': {
    releaseDate: '2027-01-20',
    tba: false,
  },
  'rawg-1021086': {
    title: 'Prison of Husks',
    releaseDate: '2027-01-27',
    tba: false,
    platforms: ['PC', 'PS5'],
  },
  'rawg-1011366': {
    releaseDate: '2027-02-08',
    tba: false,
    isEarlyAccess: true,
    platforms: ['PC'],
  },
  'rawg-1009837': {
    releaseDate: null,
    tba: true,
    releaseWindow: 'ربيع 2027',
  },
  'rawg-1015411': {
    releaseDate: null,
    tba: true,
    releaseWindow: '2028',
  },
  'rawg-1019941': {
    platforms: ['Switch 2'],
    developers: ['MercurySteam', 'Nintendo EPD'],
    publishers: ['Nintendo'],
  },
  'rawg-1019940': {
    platforms: ['Switch 2', 'PS5', 'Xbox', 'PC'],
    developers: ['Marvelous'],
    publishers: ['Marvelous'],
  },
  'rawg-1019803': {
    platforms: ['PS5', 'Xbox', 'PC'],
    publishers: ['Bandai Namco Entertainment'],
  },
  'rawg-1018092': {
    releaseDate: null,
    tba: true,
    platforms: ['PC', 'PS5', 'Xbox', 'Switch 2'],
    developers: ['Creative Assembly'],
    publishers: ['SEGA'],
  },
  'rawg-1018013': {
    isDlc: true,
    releaseDate: null,
    tba: true,
    releaseWindow: '2027',
    platforms: ['PC', 'PS5', 'Xbox', 'Switch 2'],
    developers: ['CD Projekt Red', "Fool's Theory"],
    publishers: ['CD Projekt Red'],
  },
  'rawg-1021186': {
    isDlc: true,
    releaseDate: '2027-01-21',
    tba: false,
    platforms: ['PS5', 'Xbox', 'PC'],
  },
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
  'rawg-994083': {
    developers: ['Naked Rain'],
    publishers: ['NetEase Games'],
  },
};

// Title-level official overrides applied regardless of source (IGDB or RAWG)
const VERIFIED_OVERRIDES_BY_TITLE = {
  witchbrook: {
    releaseDate: '2027-01-28',
    releaseWindow: null,
    tba: false,
    platforms: ['PC', 'PS5', 'Xbox', 'Switch', 'Switch 2'],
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
  },
  ananta: {
    developers: ['Naked Rain'],
    publishers: ['NetEase Games'],
  },
};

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

function normalizeTitleKey(title = '') {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function normalizeDateOnly(raw) {
  if (!raw) return null;
  const match = String(raw).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

function isPlaceholderDate(dateOnly) {
  return Boolean(dateOnly && dateOnly.endsWith('-12-31'));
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

function resolveIgdbDates(row, today) {
  const rds = Array.isArray(row.release_dates) ? row.release_dates : [];
  // Prefer exact-day upcoming dates (date_format === 0) that are not Dec 31 placeholders
  const exactUpcoming = rds
    .filter((rd) => rd.date && rd.date_format === 0)
    .map((rd) => new Date(rd.date * 1000).toISOString().slice(0, 10))
    .filter((d) => d >= today && !isPlaceholderDate(d))
    .sort();

  if (exactUpcoming.length > 0) {
    return { releaseDate: exactUpcoming[0], releaseWindow: null };
  }

  // Otherwise map coarse precision (Month / Quarter / Year) into natural Arabic releaseWindow
  const coarse = rds
    .filter((rd) => rd.human && rd.date_format !== 0 && rd.date_format !== 7)
    .map((rd) => humanWindowToArabic(rd.human))
    .filter(Boolean);

  if (coarse.length > 0) {
    return { releaseDate: null, releaseWindow: coarse[0] };
  }

  // Fallback to first_release_date year if it's Dec 31 placeholder (e.g. 2027-12-31 -> "2027")
  if (row.first_release_date) {
    const frd = new Date(row.first_release_date * 1000).toISOString().slice(0, 10);
    if (isPlaceholderDate(frd)) {
      return { releaseDate: null, releaseWindow: frd.slice(0, 4) };
    }
    if (frd >= today) {
      return { releaseDate: frd, releaseWindow: null };
    }
  }
  return { releaseDate: null, releaseWindow: null };
}

async function fetchIgdbUpcomingGames(today, endWindow, detailsCache) {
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
      'fields id,name,summary,game_type,hypes,first_release_date,release_dates.date,release_dates.date_format,release_dates.human,platforms,genres.name,involved_companies.developer,involved_companies.publisher,involved_companies.company.name,cover.image_id,screenshots.image_id,aggregated_rating;';
    const platFilter = 'platforms = (167,48,169,49,6,130,508,39,34)';

    const q = async (body) => {
      const r = await fetchJson('https://api.igdb.com/v4/games', { method: 'POST', headers, body });
      await sleep(260); // IGDB limit: 4 req/sec
      return Array.isArray(r) ? r : [];
    };

    // 1. Top 120 most hyped upcoming games across 2027-2028
    const hypedRows = await q(
      `${fields} where first_release_date >= ${startEpoch} & first_release_date <= ${endEpoch} & cover != null & ${platFilter}; sort hypes desc; limit 120;`
    );

    // 2. Soonest 90 days console/PC/Switch 2 games with exact hype signal (captures Armatus, Danganronpa 2x2, Tropico 7, etc.)
    const soonRows = await q(
      `${fields} where first_release_date >= ${startEpoch} & first_release_date <= ${soonEndEpoch} & cover != null & platforms = (167,48,169,49,130,508) & hypes >= 0; sort first_release_date asc; limit 100;`
    );

    // 3. Dedicated mobile upcoming pass (iOS / Android)
    const mobileRows = await q(
      `${fields} where first_release_date >= ${startEpoch} & first_release_date <= ${endEpoch} & cover != null & platforms = (39,34) & hypes >= 1; sort hypes desc; limit 40;`
    );
    const mobileSoonRows = await q(
      `${fields} where first_release_date >= ${startEpoch} & first_release_date <= ${soonEndEpoch} & cover != null & platforms = (39,34) & release_dates.date_format = 0; sort first_release_date asc; limit 30;`
    );

    const seen = new Set();
    const out = [];
    for (const row of [...hypedRows, ...soonRows, ...mobileRows, ...mobileSoonRows]) {
      if (!row?.id || !row?.name || !row?.cover?.image_id || seen.has(row.id)) continue;
      seen.add(row.id);

      const title = formatGameTitle(row.name);
      const tKey = normalizeTitleKey(title);
      if (EXCLUDED_TITLE_KEYS.has(tKey)) continue;

      const platforms = [...new Set((row.platforms || []).map((pid) => IGDB_PLATFORM_MAP[pid]).filter(Boolean))];
      if (!platforms.length) continue;

      const override = VERIFIED_OVERRIDES_BY_TITLE[tKey] || {};
      const resolved = resolveIgdbDates(row, today);
      const releaseDate =
        override.releaseDate !== undefined ? normalizeDateOnly(override.releaseDate) : resolved.releaseDate;
      const releaseWindow =
        override.releaseWindow !== undefined ? override.releaseWindow : resolved.releaseWindow;

      const developers = (row.involved_companies || [])
        .filter((c) => c.developer && c.company?.name)
        .map((c) => c.company.name);
      const publishers = (row.involved_companies || [])
        .filter((c) => c.publisher && c.company?.name)
        .map((c) => c.company.name);

      const cacheKey = `igdb-${row.id}`;
      const cachedDesc = detailsCache[cacheKey]?.descriptionAr;

      out.push({
        id: `igdb-${row.id}`,
        rawgId: null,
        igdbId: row.id,
        title,
        cover: `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/${row.cover.image_id}.jpg`,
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
        hypes: row.hypes || 0,
        descriptionAr: cachedDesc ? polishArabicText(cachedDesc) : '',
        _rawSummary: String(row.summary || '').trim(),
        _cacheKey: cacheKey,
      });
    }

    console.log(`  ✓ Collected ${out.length} curated upcoming games from IGDB`);
    return out;
  } catch (err) {
    console.warn(`  ! IGDB sync skipped: ${err.message}`);
    return [];
  }
}

async function fetchRawgGames(apiKey, today, endWindow, detailsCache) {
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

  const overrideRawgIds = Object.keys(VERIFIED_OVERRIDES_BY_ID)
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
      console.warn(`  ! Override RAWG ${rawgId} fetch failed: ${err.message}`);
    }
  }

  const games = [];
  for (const g of rawList) {
    const id = `rawg-${g.id}`;
    if (EXCLUDED_GAME_IDS.has(id)) continue;

    const idOverride = VERIFIED_OVERRIDES_BY_ID[id] || {};
    const detail = await fetchAndCacheDetail(apiKey, g.id, detailsCache);

    const rawPlatforms = [
      ...new Set(
        (g.platforms || [])
          .map((p) => PLATFORM_MAP[p.platform?.name])
          .filter(Boolean)
      ),
    ];
    const title = formatGameTitle(idOverride.title || g.name);
    const tKey = normalizeTitleKey(title);
    if (EXCLUDED_TITLE_KEYS.has(tKey)) continue;

    const titleOverride = VERIFIED_OVERRIDES_BY_TITLE[tKey] || {};
    const override = { ...titleOverride, ...idOverride };
    const platforms = override.platforms ? [...new Set(override.platforms)] : rawPlatforms;

    if (
      !override.title &&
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
      releaseDate = candidate && !isPlaceholderDate(candidate) ? candidate : null;
    }
    if (releaseDate && releaseDate < today) continue;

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

    const genre = override.genre || mapGenresToArabic(g.genres || []);
    const isDlc =
      override.isDlc !== undefined
        ? override.isDlc
        : DLC_GAME_IDS.has(id) || DLC_TITLE_KEYS.has(tKey) || isLikelyDlcTitle(title);

    games.push({
      id,
      rawgId: g.id,
      igdbId: null,
      title,
      cover: g.background_image,
      screenshots,
      genre,
      developers: override.developers || detail.developers || [],
      publishers: override.publishers || detail.publishers || [],
      releaseDate,
      releaseWindow: override.releaseWindow || null,
      tba: !releaseDate,
      isDlc,
      isEarlyAccess: Boolean(override.isEarlyAccess),
      platforms,
      rating: g.metacritic || null,
      hypes: 0,
      descriptionAr: polishArabicText(override.descriptionAr || detail.descriptionAr || ''),
    });

    await sleep(90);
  }

  console.log(`  ✓ Collected ${games.length} verified games from RAWG`);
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
    // Enrich existing record with any missing details from the secondary source
    const existing = byKey.get(key);
    if (g.rawgId && !existing.rawgId) existing.rawgId = g.rawgId;
    if (g.igdbId && !existing.igdbId) existing.igdbId = g.igdbId;
    if (!existing.developers?.length && g.developers?.length) existing.developers = g.developers;
    if (!existing.publishers?.length && g.publishers?.length) existing.publishers = g.publishers;
    if (!existing.screenshots?.length && g.screenshots?.length) existing.screenshots = g.screenshots;
    if (!existing.descriptionAr && g.descriptionAr) existing.descriptionAr = g.descriptionAr;
    if (!existing.releaseDate && g.releaseDate) {
      existing.releaseDate = g.releaseDate;
      existing.tba = false;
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
  const endWindow = addDaysToDateStr(today, 730);

  const [igdbGames, rawgGames] = await Promise.all([
    fetchIgdbUpcomingGames(today, endWindow, detailsCache),
    fetchRawgGames(rawgKey, today, endWindow, detailsCache),
  ]);

  // Prefer IGDB as primary source (cleaner precision & broader platforms), enriched by RAWG
  const merged = mergeGames(igdbGames, rawgGames);

  // Translate any newly added IGDB summaries not yet cached (up to 180 per sync run)
  const translated = await translateBatchWithCache(merged, detailsCache, 180);
  if (translated > 0) {
    console.log(`  ✓ Translated ${translated} new game descriptions to Arabic`);
  }

  // Strip internal fields & ensure honest fallback descriptions
  const games = merged
    .map(({ _rawSummary, _cacheKey, hypes, ...clean }) => ({
      ...clean,
      descriptionAr:
        polishArabicText(clean.descriptionAr || '') ||
        (clean.isEarlyAccess
          ? `لعبة ${clean.genre} قادمة بنسخة الوصول المبكر على ${clean.platforms.length ? clean.platforms.join('، ') : 'أجهزة الألعاب'}.`
          : 'لم يُنشر وصف رسمي لهذه اللعبة بعد.'),
    }))
    // Re-apply explicit ID/title exclusions safely
    .filter((g) => !EXCLUDED_GAME_IDS.has(g.id) && !EXCLUDED_TITLE_KEYS.has(normalizeTitleKey(g.title)));

  // Sort strictly chronologically: confirmed exact dates soonest-first, then releaseWindow, then TBA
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
