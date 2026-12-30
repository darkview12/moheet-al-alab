/**
 * Muheet Games (محيط الألعاب) — Pure Global Game Release Calendar Sync
 * Source: RAWG API ONLY (strictly official dates; TBA games show "يُعلن لاحقاً").
 * Features:
 *   - All platforms: PS5, PS4, Xbox Series X|S, Xbox One, PC, Switch, Switch 2, iOS, Android
 *   - Full game details from GET /api/games/{id}: description_raw (auto-translated to MSA Arabic),
 *     developers, publishers, and high-res screenshots gallery
 *   - Persistent details/translation cache (src/data/gameDetailsCache.json) to save API quota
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
  'User-Agent': 'MuheetGames/1.1 (Arabic global game release calendar)',
  Accept: 'application/json',
};

// Explicitly excluded canceled/delisted titles still returned by RAWG
const EXCLUDED_GAME_IDS = new Set([
  'rawg-490430', // Prince of Persia: The Sands of Time Remake — canceled by Ubisoft (Jan 2026)
]);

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

async function translateToArabic(text = '') {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  // Skip if already Arabic
  if (/[\u0600-\u06FF]/.test(clean) && (clean.match(/[\u0600-\u06FF]/g) || []).length > clean.length * 0.4) {
    return clean;
  }
  // Keep up to ~1,200 chars cleanly (split at sentence boundary if longer)
  const truncated =
    clean.length > 1200 ? `${clean.slice(0, clean.lastIndexOf('.', 1200) + 1 || 1200)}` : clean;
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ar&dt=t&q=${encodeURIComponent(truncated)}`;
    const json = await fetchJson(url, 15000);
    const out = Array.isArray(json?.[0]) ? json[0].map((part) => part?.[0] || '').join('') : '';
    return out.trim() || '';
  } catch (err) {
    console.warn('  ! Translation skipped:', err.message);
    return '';
  }
}

async function fetchRawgGameList(apiKey, url) {
  const json = await fetchJson(url);
  return json?.results || [];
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
      released: detail?.released || null,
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

  console.log('🌊 Starting Muheet Games (RAWG Global Calendar) sync...');
  const detailsCache = loadDetailsCache();

  const today = new Date().toISOString().slice(0, 10);
  const nextYear = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
  // Cover ALL platforms: PS5(187), PS4(18), Xbox Series(186), Xbox One(1), PC(4), Switch(7), iOS(3), Android(21)
  const allPlatforms = '187,18,186,1,4,7,3,21';

  const page1 = await fetchRawgGameList(
    apiKey,
    `https://api.rawg.io/api/games?key=${encodeURIComponent(apiKey)}&dates=${today},${nextYear}&platforms=${allPlatforms}&ordering=-added&page_size=40&page=1`
  );
  await sleep(200);
  const page2 = await fetchRawgGameList(
    apiKey,
    `https://api.rawg.io/api/games?key=${encodeURIComponent(apiKey)}&dates=${today},${nextYear}&platforms=${allPlatforms}&ordering=released&page_size=25&page=1`
  ).catch(() => []);

  const seenRawg = new Set();
  const rawList = [];
  for (const g of [...page1, ...page2]) {
    if (!g?.id || seenRawg.has(g.id)) continue;
    if (EXCLUDED_GAME_IDS.has(`rawg-${g.id}`)) continue;
    if (!g.background_image) continue;
    seenRawg.add(g.id);
    rawList.push(g);
    if (rawList.length >= 45) break;
  }

  console.log(`  ✓ Collected ${rawList.length} upcoming global games from RAWG`);

  const games = [];
  let detailFetched = 0;

  for (const g of rawList) {
    const id = `rawg-${g.id}`;
    const detail = await fetchAndCacheDetail(apiKey, g.id, detailsCache);
    detailFetched += 1;

    // Strictly use RAWG's official release date; if tba === true or missing, set null ("يُعلن لاحقاً")
    const isTba = Boolean(g.tba || detail.tba);
    const officialDate = !isTba && (detail.released || g.released) ? detail.released || g.released : null;
    const parsedMs = officialDate ? Date.parse(officialDate) : NaN;
    const releaseDate = !Number.isNaN(parsedMs) ? new Date(parsedMs).toISOString() : null;

    const platforms = [
      ...new Set(
        (g.platforms || [])
          .map((p) => PLATFORM_MAP[p.platform?.name])
          .filter(Boolean)
      ),
    ];

    const screenshots = (g.short_screenshots || [])
      .map((s) => s.image)
      .filter((u) => u && u !== g.background_image)
      .slice(0, 6);

    const genre = mapGenresToArabic(g.genres || []);

    games.push({
      id,
      rawgId: g.id,
      title: formatGameTitle(g.name),
      cover: g.background_image,
      screenshots,
      genre,
      developers: detail.developers || [],
      publishers: detail.publishers || [],
      releaseDate,
      tba: !releaseDate,
      platforms,
      rating: g.metacritic || null,
      descriptionAr:
        detail.descriptionAr ||
        `لعبة ${genre} قادمة على ${platforms.length ? platforms.join('، ') : 'أجهزة الألعاب'}. لا يتوفر وصف تفصيلي حالياً.`,
    });

    await sleep(160);
  }

  // Sort strictly chronologically: confirmed upcoming dates soonest-first, then TBA ("يُعلن لاحقاً")
  games.sort((a, b) => {
    if (a.releaseDate && !b.releaseDate) return -1;
    if (!a.releaseDate && b.releaseDate) return 1;
    if (!a.releaseDate && !b.releaseDate) return a.title.localeCompare(b.title);
    return Date.parse(a.releaseDate) - Date.parse(b.releaseDate);
  });

  saveDetailsCache(detailsCache);

  const payload = {
    updatedAt: new Date().toISOString(),
    source: 'RAWG.io',
    totalGames: games.length,
    games,
  };

  const serialized = JSON.stringify(payload, null, 2);
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, serialized, 'utf8');
  fs.mkdirSync(path.dirname(PUBLIC_OUT_FILE), { recursive: true });
  fs.writeFileSync(PUBLIC_OUT_FILE, serialized, 'utf8');

  console.log(`✅ Saved ${games.length} verified global games (processed ${detailFetched} details) to liveCache.json`);
}

main().catch((err) => {
  console.error('Fatal sync error:', err);
  process.exit(1);
});
