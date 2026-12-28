import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  Gift,
  Globe,
  Newspaper,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Tv,
  Wifi,
} from 'lucide-react';
import CoverArt from './components/CoverArt.jsx';
import GameDetailModal from './components/GameDetailModal.jsx';
import {
  ARABIC_STATUS,
  DEALS_DATA as DEMO_DEALS,
  GAMES_DATA as DEMO_GAMES,
  NEWS_SNIPPETS as DEMO_NEWS,
} from './data/games.js';
import liveCache from './data/liveCache.json';
import {
  CURRENCIES,
  detectTextDir,
  formatArabicDate,
  formatPrice,
  getCountdownParts,
  pluralDays,
  pluralDeals,
  pluralGames,
  useNow,
} from './utils/format.js';

const STORAGE_KEY = 'moheet_al_alab_state_v4';

const CONSOLE_PLATFORMS = [
  { id: 'ALL', label: 'الكل' },
  { id: 'PS5', label: 'PS5' },
  { id: 'Xbox', label: 'Xbox' },
  { id: 'PC', label: 'PC' },
];

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function isArabicSupported(status) {
  return status === 'dubbed' || status === 'subtitled' || status === 'menus';
}

function dealToModalGame(deal) {
  return {
    id: deal.id,
    title: deal.title,
    englishTitle: deal.title,
    cover: deal.cover,
    genre: deal.genre || (deal.type === 'free' ? 'عرض مجاني لفترة محدودة' : deal.type === 'subscription' ? 'اشتراك كونسول' : 'تخفيض رقمي'),
    studio: deal.studio || deal.store,
    releaseDate: deal.expiresAt || null,
    expiresInDays: deal.expiresInDays ?? null,
    isDeal: true,
    dealType: deal.type,
    isAnnouncement: Boolean(deal.isAnnouncement),
    oldPriceUsd: deal.oldPriceUsd || 0,
    oldPriceSar: deal.oldPriceSar ?? null,
    discountPercent: deal.discountPercent || 0,
    status: 'released',
    delayed: false,
    platforms: [deal.platform],
    arabicStatus: deal.arabicStatus || 'unconfirmed',
    arabicVotes: 0,
    arabicSource: deal.arabicSource || deal.source || 'المتجر الرسمي',
    hype: deal.metacritic || 88,
    rating: deal.metacritic || null,
    priceUsd: deal.newPriceUsd,
    priceSar: deal.newPriceSar ?? null,
    storeLabel: deal.store,
    storeUrl: deal.storeUrl || null,
    summary:
      deal.summary ||
      (deal.type === 'subscription'
        ? `متوفرة ضمن ${deal.store} — افتح الصفحة الرسمية للتفاصيل.`
        : deal.newPriceUsd === 0
          ? `اللعبة متوفرة حالياً مجاناً عبر ${deal.store} — احصل عليها قبل انتهاء العرض!`
          : `تخفيض بنسبة ${deal.discountPercent}% حالياً على ${deal.store}.`),
    tags: [deal.badge, deal.source || deal.store],
  };
}

function formatSyncTime(iso) {
  if (!iso) return 'بيانات تجريبية';
  try {
    const time = new Intl.DateTimeFormat('ar-SA', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
    return `مباشر PS5 & Xbox • ${time}`;
  } catch {
    return 'مباشر PS5 & Xbox';
  }
}

export default function App() {
  const saved = useMemo(() => loadState(), []);
  const now = useNow(1000);

  const hasLiveData = liveCache?.games?.length > 0 || liveCache?.deals?.length > 0;

  const [activeTab, setActiveTab] = useState('releases');
  const [dataMode, setDataMode] = useState(saved?.dataMode ?? (hasLiveData ? 'live' : 'demo'));
  const [platform, setPlatform] = useState('ALL');
  const [arabicOnly, setArabicOnly] = useState(false);
  const [releaseFilter, setReleaseFilter] = useState('all');
  const [dealFilter, setDealFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [watchlist, setWatchlist] = useState(
    saved?.watchlist ??
      (hasLiveData
        ? liveCache.games.slice(0, 2).map((g) => g.id).filter(Boolean)
        : ['abyss-chronicles'])
  );
  const [arabicVotes, setArabicVotes] = useState(saved?.arabicVotes ?? {});
  const [currency, setCurrency] = useState(saved?.currency ?? 'SAR');
  const [showAds, setShowAds] = useState(saved?.showAds ?? true);
  const [rewardUnlocked, setRewardUnlocked] = useState(saved?.rewardUnlocked ?? false);
  const [selectedGame, setSelectedGame] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [toast, setToast] = useState(null);
  const [alertPrefs, setAlertPrefs] = useState(
    saved?.alertPrefs ?? { launch: true, delay: true, freebies: true }
  );

  const activeGames = dataMode === 'live' && liveCache?.games?.length ? liveCache.games : DEMO_GAMES;
  const activeDeals = dataMode === 'live' && liveCache?.deals?.length ? liveCache.deals : DEMO_DEALS;
  const activeNews = dataMode === 'live' && liveCache?.news?.length ? liveCache.news : DEMO_NEWS;

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ dataMode, watchlist, arabicVotes, currency, showAds, rewardUnlocked, alertPrefs })
      );
    } catch {
      // Ignore storage errors
    }
  }, [dataMode, watchlist, arabicVotes, currency, showAds, rewardUnlocked, alertPrefs]);

  function showToast(msg) {
    setToast(msg);
    clearTimeout(window.__moheetToast);
    window.__moheetToast = setTimeout(() => setToast(null), 2800);
  }

  function handleToggleSave(itemId) {
    setWatchlist((prev) => {
      if (prev.includes(itemId)) {
        showToast('تمت الإزالة من قائمة أترقبها');
        return prev.filter((id) => id !== itemId);
      }
      if (!rewardUnlocked && prev.length >= 3) {
        showToast('شاهد إعلان مكافأة سريع في تبويب أترقبها لفتح تنبيهات غير محدودة');
        return prev;
      }
      showToast('تمت الإضافة! سيصلك إشعار عند الإطلاق أو التحديث');
      return [...prev, itemId];
    });
  }

  function handleVoteArabic(gameId, statusKey) {
    setArabicVotes((prev) => ({ ...prev, [gameId]: statusKey }));
    showToast(`شكراً لمساهمتك! تم تسجيل صوتك: ${ARABIC_STATUS[statusKey].label}`);
  }

  function handleSimulateSync() {
    if (isSyncing) return;
    setIsSyncing(true);
    setTimeout(() => {
      setIsSyncing(false);
      showToast('لتحديث الكونسول من الطرفية شغّل: npm run sync (يتحول لـ Cron سحابي لاحقاً)');
    }, 850);
  }

  function handleSimulateRewardAd() {
    showToast('جاري تشغيل إعلان المكافأة التجريبي...');
    setTimeout(() => {
      setRewardUnlocked(true);
      showToast('تم فتح التنبيهات غير المحدودة + أرشيف العروض 🎉');
    }, 1000);
  }

  function handleShare(game, mode = 'share') {
    if (mode === 'store') {
      if (game.storeUrl) {
        window.open(game.storeUrl, '_blank', 'noopener,noreferrer');
      } else {
        showToast(`سيتم فتح صفحة ${game.englishTitle} في ${game.storeLabel}`);
      }
      return;
    }
    const arLabel = ARABIC_STATUS[arabicVotes[game.id] || game.arabicStatus].label;
    const text = `${game.title} (${game.platforms.join('/')}) — ${arLabel} عبر تطبيق Muheet Games`;
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
    showToast('تم نسخ البطاقة للمشاركة في الواتساب أو إكس');
  }

  const featuredGame = useMemo(() => {
    const matchPlat =
      platform === 'ALL' ? activeGames : activeGames.filter((g) => g.platforms.includes(platform));
    return matchPlat.find((g) => g.platforms.includes('PS5') || g.platforms.includes('Xbox')) || matchPlat[0] || activeGames[0];
  }, [activeGames, platform]);
  const featuredCd = getCountdownParts(featuredGame.releaseDate, now);

  const filteredGames = useMemo(() => {
    return activeGames.filter((g) => {
      const matchPlatform = platform === 'ALL' || g.platforms.includes(platform);
      const matchStatus =
        releaseFilter === 'all' ||
        (releaseFilter === 'upcoming' && g.status === 'upcoming') ||
        (releaseFilter === 'released' && g.status === 'released');
      const arKey = arabicVotes[g.id] || g.arabicStatus;
      const matchArabic = !arabicOnly || isArabicSupported(arKey);
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.englishTitle.toLowerCase().includes(q) ||
        g.genre.toLowerCase().includes(q);
      return matchPlatform && matchStatus && matchArabic && matchSearch;
    });
  }, [activeGames, platform, releaseFilter, arabicOnly, arabicVotes, searchQuery]);

  const psPlusAnnouncements = useMemo(
    () => activeDeals.filter((d) => d.isAnnouncement),
    [activeDeals]
  );

  const filteredDeals = useMemo(() => {
    return activeDeals.filter((d) => {
      if (d.isAnnouncement) return false;
      const arKey = arabicVotes[d.id] || d.arabicStatus;
      const matchArabic = !arabicOnly || isArabicSupported(arKey);
      const matchFilter =
        dealFilter === 'all' ||
        (dealFilter === 'psplus' && d.platform === 'PS5') ||
        (dealFilter === 'gamepass' && d.platform === 'Xbox') ||
        (dealFilter === 'free' && d.type === 'free') ||
        (dealFilter === 'discount' && d.type === 'discount');
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q || d.title.toLowerCase().includes(q) || d.store.toLowerCase().includes(q);
      return matchArabic && matchFilter && matchSearch;
    });
  }, [activeDeals, dealFilter, arabicOnly, arabicVotes, searchQuery]);

  const watchedItems = useMemo(() => {
    const allPool = [
      ...(liveCache.games || []),
      ...DEMO_GAMES,
      ...(liveCache.deals || []).map(dealToModalGame),
      ...DEMO_DEALS.map(dealToModalGame),
    ];
    const seen = new Set();
    return allPool.filter((item) => {
      if (!watchlist.includes(item.id) || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [watchlist]);

  const consoleCount = useMemo(
    () => activeGames.filter((g) => g.platforms.includes('PS5') || g.platforms.includes('Xbox')).length,
    [activeGames]
  );

  const clockLabel = useMemo(() => {
    const d = new Date(now);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }, [now]);

  const syncLabel =
    dataMode === 'live' ? formatSyncTime(liveCache.updatedAt) : 'عرض الكونسول التجريبي';

  return (
    <div className="stage">
      {/* Desktop Studio Side Panel */}
      <aside className="studio-panel">
        <div className="studio-brand">
          <img src="/assets/app-logo.jpg" alt="شعار محيط الألعاب" className="studio-logo" />
          <div>
            <div className="studio-title">Muheet Games</div>
            <div className="studio-sub">محيط الألعاب • PlayStation & Xbox</div>
          </div>
        </div>

        <p className="studio-note">
          مربوط الآن مباشرة بـ <strong><bdi dir="ltr">Xbox Game Pass SA</bdi></strong> (أكثر من{' '}
          <strong>{liveCache?.sources?.xboxCatalog ?? 631}</strong> لعبة + القادمة والمغادرة بوصف عربي وأسعار الريال)،
          ومدونة <strong><bdi dir="ltr">PlayStation (PS5 & PS Plus)</bdi></strong> الرسمية، مع{' '}
          <bdi dir="ltr"><code>Epic</code></bdi> و <bdi dir="ltr"><code>Steam SA</code></bdi>.
        </p>

        <div className="studio-kpis">
          <div className="kpi-box">
            <div className="kpi-num">{consoleCount}</div>
            <div className="kpi-label">PS5 & Xbox</div>
          </div>
          <div className="kpi-box">
            <div className="kpi-num">{liveCache?.sources?.xboxCatalog ?? 631}</div>
            <div className="kpi-label">Game Pass</div>
          </div>
          <div className="kpi-box">
            <div className="kpi-num">{activeDeals.length}</div>
            <div className="kpi-label">عروض واشتراكات</div>
          </div>
        </div>

        <div className="studio-controls">
          <div className="control-row">
            <span>مصدر البيانات</span>
            <select
              className="studio-select"
              value={dataMode}
              onChange={(e) => setDataMode(e.target.value)}
            >
              <option value="live">مباشر (PS5 + Xbox + PC)</option>
              <option value="demo">تجريبي (تصميم الكونسول)</option>
            </select>
          </div>

          <div className="control-row">
            <span>فلتر: يدعم العربية فقط</span>
            <button
              className={`toggle-btn ${arabicOnly ? 'active' : ''}`}
              onClick={() => setArabicOnly((v) => !v)}
              aria-label="فلترة الألعاب التي تدعم العربية فقط"
            >
              <span className="toggle-knob" />
            </button>
          </div>

          <div className="control-row">
            <span>معاينة إعلانات AdMob</span>
            <button
              className={`toggle-btn ${showAds ? 'active' : ''}`}
              onClick={() => setShowAds((v) => !v)}
              aria-label="إظهار أو إخفاء الإعلانات"
            >
              <span className="toggle-knob" />
            </button>
          </div>

          <div className="control-row">
            <span>العملة المحلية</span>
            <select
              className="studio-select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {Object.entries(CURRENCIES).map(([code, c]) => (
                <option key={code} value={code}>
                  {c.name} ({c.label})
                </option>
              ))}
            </select>
          </div>
        </div>

        <button className="studio-sync-btn" onClick={handleSimulateSync}>
          <RefreshCw size={16} className={isSyncing ? 'spin-anim' : ''} />
          {isSyncing ? 'جاري التحقق من التحديث...' : 'التحقق من المزامنة التلقائية'}
        </button>
      </aside>

      {/* Mobile Phone Interactive Frame */}
      <main className="phone-frame" aria-label="معاينة تطبيق محيط الألعاب">
        {/* Status Bar */}
        <div className="status-bar">
          <span>{clockLabel}</span>
          <div className="notch-pill" />
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            5G <Wifi size={12} />
          </span>
        </div>

        {/* App Header */}
        <header className="app-header">
          <div className="brand-group">
            <img src="/assets/app-logo.jpg" alt="محيط الألعاب" className="brand-logo" />
            <div>
              <div className="brand-name">Muheet Games</div>
              <div className="brand-sync">
                <span
                  className="sync-dot"
                  style={dataMode === 'demo' ? { background: '#f59e0b', boxShadow: '0 0 8px #f59e0b' } : undefined}
                />
                {syncLabel}
              </div>
            </div>
          </div>

          <div className="header-actions">
            <button
              className="icon-btn"
              onClick={() => setDataMode((m) => (m === 'live' ? 'demo' : 'live'))}
              title="تبديل بين البيانات الحية والتجريبية"
              aria-label="تبديل مصدر البيانات"
            >
              <RefreshCw size={16} />
            </button>
            <button
              className="icon-btn"
              onClick={() => setActiveTab('watchlist')}
              title="التنبيهات"
              aria-label="التنبيهات"
            >
              <Bell size={16} />
              {watchedItems.length > 0 && <span className="notif-badge" />}
            </button>
          </div>
        </header>

        {/* Main Scroll Content */}
        <div className="app-scroll">
          {/* TAB 1: RELEASES (CONSOLE FIRST) */}
          {activeTab === 'releases' && (
            <>
              <div className="search-bar">
                <Search size={16} color="#647b9e" />
                <input
                  type="text"
                  placeholder="ابحث عن لعبة PS5 أو Xbox..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="chips-row" role="tablist" aria-label="فلترة المنصات">
                {CONSOLE_PLATFORMS.map((p) => (
                  <button
                    key={p.id}
                    className={`chip ${platform === p.id && !(p.id === 'ALL' && arabicOnly) ? 'active' : ''}`}
                    onClick={() => {
                      setPlatform(p.id);
                      if (p.id === 'ALL') setArabicOnly(false);
                    }}
                  >
                    {p.label}
                  </button>
                ))}
                <button
                  className={`chip ${arabicOnly ? 'active' : ''}`}
                  onClick={() => setArabicOnly((v) => !v)}
                  style={
                    arabicOnly
                      ? { background: 'linear-gradient(135deg, #059669, #10b981)', borderColor: '#34d399' }
                      : { borderColor: 'rgba(16, 185, 129, 0.38)', color: '#6ee7b7' }
                  }
                >
                  <Globe size={11} style={{ verticalAlign: '-2px', marginLeft: 4 }} />
                  عربي
                </button>
              </div>

              {/* Featured Hero Game */}
              {!searchQuery && !arabicOnly && featuredGame && (
                <div className="hero-card" onClick={() => setSelectedGame(featuredGame)}>
                  <CoverArt cover={featuredGame.cover} alt={featuredGame.title} />
                  <div className="hero-overlay">
                    <div className="hero-top">
                      <span className="hero-kicker">
                        <Flame size={12} />{' '}
                        {platform === 'Xbox'
                          ? 'بارز على Xbox'
                          : platform === 'PC'
                            ? 'بارز على PC'
                            : featuredGame.platforms.includes('PS5')
                              ? 'بارز على PS5'
                              : featuredGame.platforms.includes('Xbox')
                                ? 'قادم لـ Game Pass'
                                : 'مباشر'}
                      </span>
                      {isArabicSupported(arabicVotes[featuredGame.id] || featuredGame.arabicStatus) && (
                        <span
                          className="ar-badge"
                          style={{
                            color: ARABIC_STATUS[arabicVotes[featuredGame.id] || featuredGame.arabicStatus].color,
                            background: 'rgba(3, 10, 24, 0.78)',
                            borderColor: ARABIC_STATUS[arabicVotes[featuredGame.id] || featuredGame.arabicStatus].border,
                          }}
                        >
                          <Globe size={11} />
                          {ARABIC_STATUS[arabicVotes[featuredGame.id] || featuredGame.arabicStatus].shortLabel}
                        </span>
                      )}
                    </div>

                    <div>
                      <div className="hero-title" style={{ fontSize: '1.02rem' }}>
                        <bdi dir={detectTextDir(featuredGame.title)}>{featuredGame.title}</bdi>
                      </div>
                      <div className="hero-meta">
                        {featuredGame.platforms.join(' • ')} — {formatArabicDate(featuredGame.releaseDate)}
                      </div>
                      {!featuredCd.passed && !featuredCd.tbd && (
                        <div className="hero-countdown">
                          <div className="cd-unit">
                            <span className="cd-val">{String(featuredCd.days).padStart(2, '0')}</span>
                            <span className="cd-lbl">يوم</span>
                          </div>
                          <span className="cd-sep">:</span>
                          <div className="cd-unit">
                            <span className="cd-val">{String(featuredCd.hours).padStart(2, '0')}</span>
                            <span className="cd-lbl">ساعة</span>
                          </div>
                          <span className="cd-sep">:</span>
                          <div className="cd-unit">
                            <span className="cd-val">{String(featuredCd.minutes).padStart(2, '0')}</span>
                            <span className="cd-lbl">دقيقة</span>
                          </div>
                          <span className="cd-sep">:</span>
                          <div className="cd-unit">
                            <span className="cd-val">{String(featuredCd.seconds).padStart(2, '0')}</span>
                            <span className="cd-lbl">ثانية</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="segmented">
                <button
                  className={`seg-btn ${releaseFilter === 'upcoming' ? 'active' : ''}`}
                  onClick={() => setReleaseFilter('upcoming')}
                >
                  قريباً
                </button>
                <button
                  className={`seg-btn ${releaseFilter === 'released' ? 'active' : ''}`}
                  onClick={() => setReleaseFilter('released')}
                >
                  حديثاً
                </button>
                <button
                  className={`seg-btn ${releaseFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setReleaseFilter('all')}
                >
                  الكل
                </button>
              </div>

              <div className="section-head">
                <span>أحدث إصدارات وإعلانات الكونسول</span>
                <span className="section-sub">{pluralGames(filteredGames.length)}</span>
              </div>

              {filteredGames.map((game, idx) => {
                const arKey = arabicVotes[game.id] || game.arabicStatus;
                const ar = ARABIC_STATUS[arKey];
                const isSaved = watchlist.includes(game.id);
                const cd = getCountdownParts(game.releaseDate, now);

                return (
                  <React.Fragment key={game.id}>
                    <article className="game-card" onClick={() => setSelectedGame(game)}>
                      <CoverArt cover={game.cover} alt={game.title} className="game-thumb" />
                      <div className="game-info">
                        <div className="game-title-row">
                          <div style={{ minWidth: 0 }}>
                            <div
                              className="game-title"
                              style={{
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                              }}
                            >
                              <bdi dir={detectTextDir(game.title)}>{game.title}</bdi>
                            </div>
                            <div className="game-genre">{game.genre}</div>
                          </div>
                          <button
                            className={`watch-btn ${isSaved ? 'saved' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleSave(game.id);
                            }}
                            aria-label={isSaved ? 'إزالة من أترقبها' : 'إضافة لأترقبها'}
                          >
                            {isSaved ? <BellRing size={15} /> : <Bell size={15} />}
                          </button>
                        </div>

                        <div className="game-plats">
                          {game.platforms.map((p) => (
                            <span
                              key={p}
                              className="plat-tag"
                              style={
                                p === 'PS5'
                                  ? { background: 'rgba(0, 112, 209, 0.3)', color: '#93c5fd' }
                                  : p === 'Xbox'
                                    ? { background: 'rgba(16, 185, 129, 0.2)', color: '#6ee7b7' }
                                    : undefined
                              }
                            >
                              {p}
                            </span>
                          ))}
                          {game.xboxBadge && (
                            <span className="plat-tag" style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#a7f3d0' }}>
                              {game.xboxBadge}
                            </span>
                          )}
                          {game.delayed && (
                            <span className="delay-badge">
                              <AlertTriangle size={10} /> مؤجلة
                            </span>
                          )}
                        </div>

                        <div className="game-footer">
                          <span className="game-date">
                            <Clock size={12} />
                            {cd.tbd
                              ? 'قريباً (التاريخ يُحدد لاحقاً)'
                              : cd.passed
                                ? 'متوفرة الآن'
                                : cd.days === 0
                                  ? 'اليوم!'
                                  : `بعد ${pluralDays(cd.days, true)}`}
                          </span>
                          {arKey !== 'unconfirmed' && (
                            <span
                              className="ar-badge"
                              style={{ color: ar.color, background: ar.bg, borderColor: ar.border }}
                            >
                              <Globe size={10} />
                              {ar.shortLabel}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>

                    {showAds && idx === 1 && (
                      <div className="ad-native-card">
                        <div>
                          <span className="ad-tag">إعلان مدمج • AdMob Native</span>
                          <div style={{ fontSize: '0.8rem', fontWeight: 800 }}>
                            مكان الإعلان الطبيعي داخل القائمة
                          </div>
                          <div style={{ fontSize: '0.67rem', color: '#9ab0d1' }}>
                            يندمج مع التصميم بدون إزعاج أو نوافذ منبثقة
                          </div>
                        </div>
                        <button
                          className="ad-cta"
                          onClick={() => showToast('هذا موضع معاينة لإعلان Native من AdMob')}
                        >
                          معاينة
                        </button>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}

              {filteredGames.length === 0 && (
                <div className="empty-state">
                  <Search size={28} />
                  <p style={{ fontSize: '0.84rem' }}>لا توجد ألعاب مطابقة للفلتر الحالي</p>
                  {arabicOnly && (
                    <button className="secondary-btn" onClick={() => setArabicOnly(false)}>
                      إلغاء فلتر العربية فقط
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          {/* TAB 2: PS PLUS, GAME PASS, FREE & DEALS */}
          {activeTab === 'deals' && (() => {
            const visiblePsPlus =
              (dealFilter === 'all' || dealFilter === 'psplus') && !arabicOnly
                ? psPlusAnnouncements
                : [];
            const headerCount =
              filteredDeals.length > 0
                ? pluralDeals(filteredDeals.length)
                : visiblePsPlus.length > 0
                  ? visiblePsPlus.length === 1
                    ? 'قائمة رسمية واحدة'
                    : 'قائمتان رسميتان'
                  : 'لا توجد عروض';
            return (
            <>
              <div className="section-head">
                <span>PS Plus • Game Pass • عروض</span>
                <span className="section-sub">{headerCount}</span>
              </div>

              <div className="search-bar">
                <Search size={16} color="#647b9e" />
                <input
                  type="text"
                  placeholder="ابحث (PS Plus, Game Pass, Elden Ring)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="chips-row">
                {[
                  { id: 'all', label: 'الكل' },
                  { id: 'psplus', label: 'PS Plus' },
                  { id: 'gamepass', label: 'Game Pass' },
                  { id: 'discount', label: 'تخفيضات' },
                  { id: 'free', label: 'مجاني' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    className={`chip ${dealFilter === tab.id && !(tab.id === 'all' && arabicOnly) ? 'active' : ''}`}
                    onClick={() => {
                      setDealFilter(tab.id);
                      if (tab.id === 'all') setArabicOnly(false);
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
                <button
                  className={`chip ${arabicOnly ? 'active' : ''}`}
                  onClick={() => setArabicOnly((v) => !v)}
                  style={
                    arabicOnly
                      ? { background: 'linear-gradient(135deg, #059669, #10b981)', borderColor: '#34d399' }
                      : { borderColor: 'rgba(16, 185, 129, 0.38)', color: '#6ee7b7' }
                  }
                >
                  <Globe size={11} style={{ verticalAlign: '-2px', marginLeft: 4 }} />
                  عربي
                </button>
              </div>

              {/* Dedicated official PS Plus lineup updates box (NOT mixed as fake individual games) */}
              {(dealFilter === 'all' || dealFilter === 'psplus') && psPlusAnnouncements.length > 0 && !arabicOnly && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="section-head">
                    <span>قوائم PS Plus الرسمية</span>
                    <span className="section-sub">إعلانات شهرية</span>
                  </div>
                  {psPlusAnnouncements.map((ann) => (
                    <a
                      key={ann.id}
                      href={ann.storeUrl || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="news-item"
                      style={{ textDecoration: 'none', color: 'inherit', borderColor: 'rgba(0,112,209,0.45)', background: 'rgba(0,112,209,0.12)' }}
                    >
                      <div className="news-meta">
                        <span className="news-tag" style={{ color: '#93c5fd' }}>{ann.badge}</span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          PlayStation.Blog <ExternalLink size={10} />
                        </span>
                      </div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, lineHeight: 1.45, textAlign: 'right' }}>
                        <bdi dir={detectTextDir(ann.title)}>{ann.title}</bdi>
                      </div>
                    </a>
                  ))}
                </div>
              )}

              {filteredDeals.map((deal, idx) => {
                const arKey = arabicVotes[deal.id] || deal.arabicStatus;
                const ar = ARABIC_STATUS[arKey] || ARABIC_STATUS.unconfirmed;
                const isSaved = watchlist.includes(deal.id);
                const isPs = deal.platform === 'PS5';
                const isXbox = deal.platform === 'Xbox';
                return (
                  <React.Fragment key={deal.id}>
                    <article
                      className="deal-card"
                      onClick={() => setSelectedGame(dealToModalGame(deal))}
                    >
                      <div className="deal-top">
                        <CoverArt cover={deal.cover} alt={deal.title} />
                        <div className="deal-top-grad" />
                        <span
                          className="discount-pill"
                          style={
                            deal.type === 'leaving'
                              ? { background: '#f43f5e', color: '#fff' }
                              : isPs && deal.type === 'subscription'
                                ? { background: '#0070d1', color: '#fff' }
                                : isXbox && deal.type === 'subscription'
                                  ? { background: '#10b981', color: '#032218' }
                                  : undefined
                          }
                        >
                          {deal.newPriceUsd === 0 ? deal.badge : `-${deal.discountPercent}%`}
                        </span>
                        <span className="store-pill">
                          {deal.store} • {deal.platform}
                        </span>
                      </div>
                      <div className="deal-body">
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              fontSize: '0.84rem',
                              fontWeight: 800,
                              marginBottom: 4,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              <bdi dir={detectTextDir(deal.title)}>{deal.title}</bdi>
                            </span>
                            {isSaved && <BellRing size={12} color="#59d0ff" style={{ flexShrink: 0 }} />}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            {arKey !== 'unconfirmed' && (
                              <span
                                className="ar-badge"
                                style={{ color: ar.color, background: ar.bg, borderColor: ar.border }}
                              >
                                <Globe size={10} />
                                {ar.shortLabel}
                              </span>
                            )}
                            <span style={{ fontSize: '0.66rem', color: '#9ab0d1' }}>
                              {deal.type === 'leaving'
                                ? deal.expiresInDays
                                  ? `تنتهي إتاحتها خلال ${pluralDays(deal.expiresInDays, true)}`
                                  : 'آخر فرصة قبل الإزالة'
                                : deal.type === 'subscription'
                                  ? 'ضمن الاشتراك'
                                  : deal.expiresInDays
                                    ? `ينتهي خلال ${pluralDays(deal.expiresInDays, true)}`
                                    : 'عرض لفترة محدودة'}
                            </span>
                          </div>
                        </div>
                        <div className="price-box">
                          {deal.oldPriceUsd > 0 && (
                            <div className="price-old">
                              {formatPrice(deal.oldPriceUsd, currency, deal.oldPriceSar ?? null)}
                            </div>
                          )}
                          <div className="price-new">
                            {deal.type === 'subscription' || deal.type === 'leaving'
                              ? 'اشتراك'
                              : formatPrice(deal.newPriceUsd, currency, deal.newPriceSar ?? null)}
                          </div>
                        </div>
                      </div>
                    </article>

                    {showAds && idx === 2 && (
                      <div className="ad-native-card">
                        <div>
                          <span className="ad-tag">إعلان مدمج • AdMob</span>
                          <div style={{ fontSize: '0.8rem', fontWeight: 800 }}>
                            مساحة إعلان لبطاقات PS Plus و Game Pass
                          </div>
                          <div style={{ fontSize: '0.67rem', color: '#9ab0d1' }}>
                            موضع عالي العائد ومتناسب تماماً مع جمهور الكونسول
                          </div>
                        </div>
                        <Tag size={20} color="#59d0ff" />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}

              {filteredDeals.length === 0 && visiblePsPlus.length === 0 && (
                <div className="empty-state">
                  <Gift size={28} />
                  <p style={{ fontSize: '0.84rem' }}>لا توجد عروض مطابقة حالياً</p>
                </div>
              )}
            </>
            );
          })()}

          {/* TAB 3: WATCHLIST */}
          {activeTab === 'watchlist' && (
            <>
              <div className="section-head">
                <span>أترقبها والتنبيهات</span>
                <span className="section-sub">
                  {rewardUnlocked ? `${watchedItems.length} (مفتوح)` : `${watchedItems.length} من 3`}
                </span>
              </div>

              {!rewardUnlocked && (
                <div className="reward-card">
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Sparkles size={15} color="#59d0ff" /> افتح تنبيهات غير محدودة
                    </div>
                    <div style={{ fontSize: '0.68rem', color: '#cbd5e1', marginTop: 2 }}>
                      شاهد إعلان مكافأة قصير واحد (AdMob Rewarded) لفتح القائمة كاملة
                    </div>
                  </div>
                  <button className="ad-cta" onClick={handleSimulateRewardAd}>
                    <Play size={12} style={{ verticalAlign: '-2px', marginLeft: 3 }} />
                    شاهد
                  </button>
                </div>
              )}

              {watchedItems.length === 0 ? (
                <div className="empty-state">
                  <Bookmark size={30} />
                  <p style={{ fontSize: '0.84rem' }}>
                    لم تضف أي لعبة بعد. اضغط على أيقونة الجرس في قائمة الإصدارات!
                  </p>
                </div>
              ) : (
                watchedItems.map((game) => {
                  const cd = getCountdownParts(game.releaseDate, now);
                  const ar = ARABIC_STATUS[arabicVotes[game.id] || game.arabicStatus];
                  return (
                    <article
                      key={game.id}
                      className="game-card"
                      onClick={() => setSelectedGame(game)}
                    >
                      <CoverArt cover={game.cover} alt={game.title} className="game-thumb" />
                      <div className="game-info">
                        <div className="game-title-row">
                          <div style={{ minWidth: 0 }}>
                            <div className="game-title">{game.title}</div>
                            <div className="game-genre">{formatArabicDate(game.releaseDate)}</div>
                          </div>
                          <button
                            className="watch-btn saved"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleSave(game.id);
                            }}
                            aria-label="إزالة"
                          >
                            <BellRing size={15} />
                          </button>
                        </div>

                        <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#59d0ff' }}>
                          {cd.tbd
                            ? 'قريباً (بانتظار التاريخ الرسمي)'
                            : cd.passed
                              ? 'متوفرة الآن!'
                              : `${pluralDays(cd.days)} • ${cd.hours} س • ${cd.minutes} د • ${cd.seconds} ث`}
                        </div>

                        <div className="game-footer">
                          {(arabicVotes[game.id] || game.arabicStatus) !== 'unconfirmed' && (
                            <span
                              className="ar-badge"
                              style={{ color: ar.color, background: ar.bg, borderColor: ar.border }}
                            >
                              <Globe size={10} />
                              {ar.shortLabel}
                            </span>
                          )}
                          {game.platforms.map((p) => (
                            <span key={p} className="plat-tag">
                              {p}
                            </span>
                          ))}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}

              <div className="section-head" style={{ marginTop: 4 }}>
                <span>إعدادات الإشعارات التلقائية</span>
              </div>
              {[
                { key: 'launch', label: 'تنبيه عند صدور ألعاب PS5 و Xbox' },
                { key: 'delay', label: 'تنبيه بألعاب PS Plus و Game Pass الشهرية' },
                { key: 'freebies', label: 'تنبيه قبل إزالة أي لعبة من Game Pass' },
              ].map((item) => (
                <div key={item.key} className="control-row">
                  <span style={{ fontSize: '0.78rem' }}>{item.label}</span>
                  <button
                    className={`toggle-btn ${alertPrefs[item.key] ? 'active' : ''}`}
                    onClick={() =>
                      setAlertPrefs((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                    }
                    aria-label={item.label}
                  >
                    <span className="toggle-knob" />
                  </button>
                </div>
              ))}
            </>
          )}

          {/* TAB 4: RADAR / OFFICIAL PS5 & XBOX UPDATES */}
          {activeTab === 'radar' && (
            <>
              <div className="section-head">
                <span>أحدث إعلانات PlayStation الرسمية</span>
                <span className="section-sub">مباشر</span>
              </div>

              {activeNews.map((news) => (
                <a
                  key={news.id}
                  href={news.url || '#'}
                  target={news.url ? '_blank' : undefined}
                  rel={news.url ? 'noopener noreferrer' : undefined}
                  className="news-item"
                  style={{ textDecoration: 'none', color: 'inherit' }}
                >
                  <div className="news-meta">
                    <span className="news-tag">{news.tag}</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      {news.time}
                      {news.url && <ExternalLink size={10} />}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, lineHeight: 1.5, textAlign: 'right' }}>
                    <bdi dir={detectTextDir(news.title)}>{news.title}</bdi>
                  </div>
                </a>
              ))}

              <div className="section-head" style={{ marginTop: 4 }}>
                <span>حالة المصادر التلقائية</span>
              </div>
              {[
                {
                  name: 'Xbox Game Pass السعودية',
                  role: `الكتالوج: ${liveCache?.sources?.xboxCatalog ?? 0} • قادمة: ${liveCache?.sources?.xboxComingSoon ?? 0} • ستُزال/ضمن الاشتراك: ${liveCache?.sources?.xboxDeals ?? 0}`,
                  ok: (liveCache?.sources?.xboxCatalog ?? 0) > 0,
                },
                {
                  name: 'PlayStation.Blog (الأخبار وPS Plus)',
                  role: `أخبار PS5/PS Plus: ${activeNews.length} • قوائم PS Plus: ${liveCache?.sources?.psPlus ?? 0}`,
                  ok: activeNews.length > 0,
                },
                {
                  name: 'Epic & Steam SA & CheapShark',
                  role: `Epic: ${liveCache?.sources?.epic ?? 0} • Steam: ${liveCache?.sources?.steamSpecials ?? 0} • CheapShark: ${liveCache?.sources?.cheapShark ?? 0}`,
                  ok: (liveCache?.sources?.steamSpecials ?? 0) > 0,
                },
                {
                  name: 'RAWG (تقويم إصدارات الكونسول الكامل)',
                  role: liveCache?.rawgEnabled
                    ? `مفعّل: ${liveCache?.sources?.rawg ?? 0} إصدار قادم • البيانات عبر RAWG.io`
                    : 'اختياري: أضف مفتاح RAWG_API_KEY لجدول سنوي كامل',
                  ok: Boolean(liveCache?.rawgEnabled),
                },
              ].map((src) => (
                <div key={src.name} className="control-row">
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 800 }}>{src.name}</div>
                    <div style={{ fontSize: '0.67rem', color: '#9ab0d1' }}>{src.role}</div>
                  </div>
                  <CheckCircle2 size={17} color={src.ok ? '#10b981' : '#f59e0b'} />
                </div>
              ))}

              <div className="section-head" style={{ marginTop: 4 }}>
                <span>إعدادات المعاينة</span>
              </div>
              <div className="control-row">
                <span style={{ fontSize: '0.8rem' }}>العملة</span>
                <select
                  className="studio-select"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {Object.entries(CURRENCIES).map(([code, c]) => (
                    <option key={code} value={code}>
                      {c.name} ({c.label})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>

        {/* Sticky AdMob Banner Preview */}
        {showAds && (
          <div className="ad-banner-slot">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Tv size={13} color="#fbbf24" />
              <span>مساحة إعلان Banner (AdMob)</span>
            </span>
            <span className="ad-tag" style={{ marginBottom: 0 }}>
              تجريبي
            </span>
          </div>
        )}

        {/* Bottom Navigation */}
        <nav className="bottom-nav" aria-label="التنقل الرئيسي">
          <button
            className={`nav-item ${activeTab === 'releases' ? 'active' : ''}`}
            onClick={() => setActiveTab('releases')}
          >
            <Calendar size={19} />
            <span>الإصدارات</span>
          </button>
          <button
            className={`nav-item ${activeTab === 'deals' ? 'active' : ''}`}
            onClick={() => setActiveTab('deals')}
          >
            <Gift size={19} />
            <span>الاشتراكات</span>
          </button>
          <button
            className={`nav-item ${activeTab === 'watchlist' ? 'active' : ''}`}
            onClick={() => setActiveTab('watchlist')}
          >
            <Bookmark size={19} />
            {watchedItems.length > 0 && <span className="nav-count">{watchedItems.length}</span>}
            <span>أترقبها</span>
          </button>
          <button
            className={`nav-item ${activeTab === 'radar' ? 'active' : ''}`}
            onClick={() => setActiveTab('radar')}
          >
            <Newspaper size={19} />
            <span>الرادار</span>
          </button>
        </nav>

        {/* Game Detail Modal */}
        <GameDetailModal
          game={selectedGame}
          now={now}
          currency={currency}
          isSaved={selectedGame ? watchlist.includes(selectedGame.id) : false}
          userVote={selectedGame ? arabicVotes[selectedGame.id] : null}
          onClose={() => setSelectedGame(null)}
          onToggleSave={handleToggleSave}
          onVoteArabic={handleVoteArabic}
          onShare={handleShare}
        />

        {/* Toast Feedback */}
        {toast && <div className="toast">{toast}</div>}
      </main>
    </div>
  );
}
