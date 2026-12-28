import { useEffect, useState } from 'react';

export const CURRENCIES = {
  SAR: { label: 'ر.س', name: 'ريال سعودي', rate: 3.75 },
  AED: { label: 'د.إ', name: 'درهم إماراتي', rate: 3.67 },
  KWD: { label: 'د.ك', name: 'دينار كويتي', rate: 0.31 },
  USD: { label: '$', name: 'دولار أمريكي', rate: 1 },
};

export function formatPrice(usdAmount, currencyCode = 'SAR', exactSar = null) {
  if ((usdAmount == null || Number.isNaN(usdAmount)) && (exactSar == null || Number.isNaN(exactSar))) {
    return 'غير معلن بعد';
  }
  if (usdAmount === 0 && (exactSar == null || exactSar === 0)) return 'مجانية';
  if (currencyCode === 'SAR' && exactSar != null) {
    const clean = Number.isInteger(exactSar) ? exactSar : Number(exactSar).toFixed(2).replace(/\.00$/, '');
    return `${clean} ر.س`;
  }
  if (usdAmount == null) return 'غير معلن بعد';
  const c = CURRENCIES[currencyCode] || CURRENCIES.SAR;
  const val = usdAmount * c.rate;
  const formatted = currencyCode === 'KWD' ? val.toFixed(2) : Math.round(val);
  return currencyCode === 'USD' ? `$${usdAmount.toFixed(2)}` : `${formatted} ${c.label}`;
}

export function formatArabicDate(isoDate) {
  if (!isoDate) return 'يُعلن لاحقاً';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'يُعلن لاحقاً';
  try {
    return new Intl.DateTimeFormat('ar-SA', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function getCountdownParts(targetIso, nowMs) {
  if (!targetIso) {
    return { tbd: true, passed: false, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const diff = new Date(targetIso).getTime() - nowMs;
  if (Number.isNaN(diff)) {
    return { tbd: true, passed: false, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  if (diff <= 0) {
    return { tbd: false, passed: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { tbd: false, passed: false, days, hours, minutes, seconds };
}

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function pluralDays(n, genitive = false) {
  if (n === 1) return 'يوم واحد';
  if (n === 2) return genitive ? 'يومين' : 'يومان';
  if (n >= 3 && n <= 10) return `${n} أيام`;
  return `${n} يوماً`;
}

export function pluralGames(n) {
  if (n === 0) return 'لا توجد ألعاب';
  if (n === 1) return 'لعبة واحدة';
  if (n === 2) return 'لعبتان';
  if (n >= 3 && n <= 10) return `${n} ألعاب`;
  return `${n} لعبة`;
}

export function pluralDeals(n) {
  if (n === 0) return 'لا توجد عروض';
  if (n === 1) return 'عرض واحد';
  if (n === 2) return 'عرضان';
  if (n >= 3 && n <= 10) return `${n} عروض`;
  return `${n} عرضاً`;
}

export function detectTextDir(str = '') {
  const s = String(str || '').trim();
  // If the sentence starts with an Arabic letter, keep base direction RTL even with English game names inside
  if (/^[\u0600-\u06FF]/.test(s)) return 'rtl';
  const arCount = (s.match(/[\u0600-\u06FF]/g) || []).length;
  const latCount = (s.match(/[A-Za-z]/g) || []).length;
  return latCount > arCount ? 'ltr' : 'rtl';
}
