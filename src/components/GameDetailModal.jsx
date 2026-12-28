import React from 'react';
import {
  Bell,
  BellRing,
  Check,
  Clock,
  ExternalLink,
  Globe,
  Share2,
  Star,
  AlertTriangle,
  X,
} from 'lucide-react';
import CoverArt from './CoverArt.jsx';
import { ARABIC_STATUS } from '../data/games.js';
import { detectTextDir, formatArabicDate, formatPrice, getCountdownParts, pluralDays } from '../utils/format.js';

const VOTE_OPTIONS = ['dubbed', 'subtitled', 'menus', 'none'];

export default function GameDetailModal({
  game,
  now,
  currency,
  isSaved,
  userVote,
  onClose,
  onToggleSave,
  onVoteArabic,
  onShare,
}) {
  if (!game) return null;

  const effectiveStatusKey = userVote || game.arabicStatus;
  const ar = ARABIC_STATUS[effectiveStatusKey] || ARABIC_STATUS.unconfirmed;
  const cd = getCountdownParts(game.releaseDate, now);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={game.title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-hero">
          <CoverArt cover={game.cover} alt={game.title} />
          <div className="modal-hero-grad" />
          <button className="modal-close" onClick={onClose} aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>

        <div className="modal-content">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
              <span
                className="ar-badge"
                style={{ color: ar.color, background: ar.bg, borderColor: ar.border }}
              >
                <Globe size={11} />
                {ar.label}
              </span>
              {game.delayed && (
                <span className="delay-badge">
                  <AlertTriangle size={11} />
                  تأجل الموعد
                </span>
              )}
              {game.rating && (
                <span
                  className="ar-badge"
                  style={{
                    color: '#fde047',
                    background: 'rgba(250, 204, 21, 0.14)',
                    borderColor: 'rgba(250, 204, 21, 0.35)',
                  }}
                >
                  <Star size={11} fill="#fde047" />
                  {game.rating}/100
                </span>
              )}
            </div>
            <h2 style={{ fontSize: '1.22rem', fontWeight: 900, lineHeight: 1.25 }}>
              <bdi dir={detectTextDir(game.title)}>{game.title}</bdi>
            </h2>
            <p style={{ fontSize: '0.76rem', color: '#9ab0d1', marginTop: 2 }}>
              {[
                game.englishTitle && game.englishTitle.toLowerCase() !== game.title.toLowerCase()
                  ? game.englishTitle
                  : null,
                game.studio,
                game.genre,
              ]
                .filter(Boolean)
                .join(' • ')}
            </p>
          </div>

          {/* Date / Deal expiry & price */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 8,
              background: 'rgba(13, 25, 48, 0.72)',
              border: '1px solid rgba(56, 152, 255, 0.18)',
              borderRadius: 14,
              padding: '10px 12px',
            }}
          >
            <div>
              <div style={{ fontSize: '0.66rem', color: '#647b9e', fontWeight: 700 }}>
                {game.dealType === 'leaving'
                  ? 'نهاية الإتاحة'
                  : game.dealType === 'subscription' || game.isAnnouncement
                    ? 'حالة التوفر'
                    : game.isDeal
                      ? 'ينتهي العرض'
                      : 'موعد الإصدار'}
              </div>
              <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#59d0ff', marginTop: 2 }}>
                {game.dealType === 'subscription' || game.isAnnouncement
                  ? 'ضمن الاشتراك الآن'
                  : game.dealType === 'leaving'
                    ? game.expiresInDays
                      ? `خلال ${pluralDays(game.expiresInDays, true)}`
                      : 'ستُزال قريباً'
                    : game.isDeal && !game.releaseDate
                      ? 'لفترة محدودة'
                      : formatArabicDate(game.releaseDate)}
              </div>
              {!cd.passed && !cd.tbd && !game.isDeal && !game.isAnnouncement && (
                <div style={{ fontSize: '0.68rem', color: '#9ab0d1', marginTop: 1 }}>
                  <Clock size={10} style={{ verticalAlign: '-1px', marginLeft: 3 }} />
                  متبقي {pluralDays(cd.days, true)} و {cd.hours} ساعة
                </div>
              )}
              {game.isDeal && game.dealType === 'discount' && game.releaseDate && (
                <div style={{ fontSize: '0.68rem', color: '#9ab0d1', marginTop: 1 }}>
                  تاريخ انتهاء الخصم وليس الإصدار
                </div>
              )}
            </div>
            <div>
              <div style={{ fontSize: '0.66rem', color: '#647b9e', fontWeight: 700 }}>
                {game.isDeal ? 'سعر العرض' : 'السعر التقديري'}
              </div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: game.isDeal && game.priceUsd === 0 ? '#34d399' : '#f1f6ff', marginTop: 2 }}>
                {game.dealType === 'subscription' || game.dealType === 'leaving' || game.isAnnouncement
                  ? 'ضمن الاشتراك'
                  : formatPrice(game.priceUsd, currency, game.priceSar ?? null)}
              </div>
              {game.oldPriceUsd > 0 && game.dealType === 'discount' && game.discountPercent > 0 ? (
                <div style={{ fontSize: '0.66rem', color: '#9ab0d1' }}>
                  <span style={{ textDecoration: 'line-through', marginLeft: 5 }}>
                    {formatPrice(game.oldPriceUsd, currency, game.oldPriceSar ?? null)}
                  </span>
                  <span style={{ color: '#34d399', fontWeight: 700 }}>خصم {game.discountPercent}%</span>
                </div>
              ) : game.oldPriceUsd > 0 && (game.dealType === 'subscription' || game.dealType === 'leaving') ? (
                <div style={{ fontSize: '0.66rem', color: '#9ab0d1' }}>
                  بدل {formatPrice(game.oldPriceUsd, currency, game.oldPriceSar ?? null)} عند الشراء
                </div>
              ) : (
                <div style={{ fontSize: '0.66rem', color: '#9ab0d1' }}>{game.storeLabel}</div>
              )}
            </div>
          </div>

          <div className="game-plats">
            {game.platforms.map((p) => (
              <span key={p} className="plat-tag">
                {p}
              </span>
            ))}
            {game.tags.map((t) => (
              <span
                key={t}
                className="plat-tag"
                style={{ background: 'rgba(0, 112, 209, 0.16)', color: '#7dd3fc' }}
              >
                {t}
              </span>
            ))}
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: 8 }}>
            {!game.isAnnouncement && (
              <button
                className="primary-btn"
                onClick={() => onToggleSave(game.id)}
                style={
                  isSaved
                    ? { background: 'rgba(16, 185, 129, 0.22)', border: '1px solid rgba(16, 185, 129, 0.45)', color: '#6ee7b7', boxShadow: 'none' }
                    : undefined
                }
              >
                {isSaved ? <BellRing size={16} /> : <Bell size={16} />}
                {isSaved ? 'مضافة للتنبيهات' : 'أترقبها + تنبيه'}
              </button>
            )}
            <button className="secondary-btn" onClick={() => onShare(game)} aria-label="مشاركة" style={game.isAnnouncement ? { flex: 1 } : undefined}>
              <Share2 size={16} />
              مشاركة
            </button>
          </div>

          <p style={{ fontSize: '0.82rem', lineHeight: 1.7, color: '#cbd5e1' }}>{game.summary}</p>

          {/* Community Arabic Support Vote */}
          <div
            style={{
              background: 'rgba(9, 19, 39, 0.9)',
              border: '1px solid rgba(56, 152, 255, 0.2)',
              borderRadius: 15,
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 800 }}>ساهم بتأكيد دعم العربية</span>
              <span style={{ fontSize: '0.66rem', color: '#647b9e' }}>
                {game.arabicSource} • {game.arabicVotes + (userVote ? 1 : 0)} صوت
              </span>
            </div>
            <div className="vote-grid">
              {VOTE_OPTIONS.map((opt) => {
                const info = ARABIC_STATUS[opt];
                const selected = userVote === opt;
                return (
                  <button
                    key={opt}
                    className={`vote-btn ${selected ? 'selected' : ''}`}
                    onClick={() => onVoteArabic(game.id, opt)}
                  >
                    {selected && <Check size={12} style={{ verticalAlign: '-2px', marginLeft: 4 }} />}
                    {info.label}
                  </button>
                );
              })}
            </div>
          </div>

          {game.storeUrl ? (
            <a
              className="secondary-btn"
              style={{ width: '100%', textDecoration: 'none' }}
              href={game.storeUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={15} />
              فتح صفحة اللعبة في {game.storeLabel}
            </a>
          ) : (
            <button
              className="secondary-btn"
              style={{ width: '100%' }}
              onClick={() => onShare(game, 'store')}
            >
              <ExternalLink size={15} />
              فتح صفحة اللعبة في المتجر الرسمي (تجريبي)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
