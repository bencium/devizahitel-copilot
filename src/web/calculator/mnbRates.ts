import type { Currency } from '../types';

/**
 * Official statutory conversion rates under Act LXXVII of 2014 (Forintosítási törvény — NOT Act XL of 2014).
 */
export const STATUTORY_2015_CONVERSION_RATES = {
  CHF: 256.47,
  EUR: 308.97,
  JPY: 2.163,
  effectiveDate: '2015-02-01',
  statuteHu: '2014. évi LXXVII. törvény (Forintosítási törvény)',
  statuteEn: 'Act LXXVII of 2014 (Forint Conversion Act)',
} as const;

/**
 * Historical monthly/key MNB exchange rates CHF/HUF (2004–2026).
 * Ported from src/wasm/exchange_rates.rs and extended through December 2026.
 */
export const CHF_HUF_RATES: Record<string, number> = {
  '2004-01': 164.5, '2004-06': 166.2, '2004-12': 163.8,
  '2005-01': 163.1, '2005-06': 161.4, '2005-12': 162.5,
  '2006-01': 161.8, '2006-03': 164.2, '2006-06': 165.3, '2006-09': 168.4, '2006-12': 166.7,
  '2007-01': 165.9, '2007-02': 166.2, '2007-03': 166.8, '2007-04': 167.1, '2007-05': 167.5,
  '2007-06': 168.2, '2007-07': 167.9, '2007-08': 167.4, '2007-09': 167.8, '2007-10': 168.5,
  '2007-11': 169.1, '2007-12': 169.8,
  '2008-01': 170.2, '2008-03': 165.1, '2008-06': 158.4, '2008-09': 154.9, '2008-10': 180.5, '2008-12': 188.2,
  '2009-01': 195.3, '2009-03': 215.8, '2009-06': 185.6, '2009-09': 179.4, '2009-12': 183.4,
  '2010-01': 185.2, '2010-06': 220.5, '2010-09': 211.6, '2010-12': 212.8,
  '2011-01': 215.6, '2011-06': 225.4, '2011-08': 248.3, '2011-09': 238.5, '2011-12': 250.1,
  '2012-01': 245.8, '2012-06': 232.6, '2012-12': 238.4,
  '2013-01': 235.2, '2013-06': 228.9, '2013-12': 243.6,
  '2014-01': 245.3, '2014-06': 248.7, '2014-12': 285.6,
  '2015-01': 315.2, '2015-02': 295.4, '2015-06': 288.3, '2015-12': 285.9,
  '2016-06': 282.4, '2016-12': 289.1,
  '2017-06': 275.8, '2017-12': 265.2,
  '2018-06': 285.3, '2018-12': 285.1,
  '2019-06': 295.2, '2019-12': 303.8,
  '2020-06': 345.8, '2020-12': 336.2,
  '2021-06': 325.6, '2021-12': 355.4,
  '2022-06': 385.4, '2022-12': 405.8,
  '2023-06': 378.2, '2023-12': 408.4,
  '2024-06': 395.8, '2024-12': 438.9,
  '2025-01': 435.6, '2025-04': 434.2, '2025-07': 427.5, '2025-12': 422.4,
  '2026-03': 426.1, '2026-06': 429.8, '2026-09': 431.2, '2026-12': 434.5,
};

/**
 * Historical monthly/key MNB exchange rates EUR/HUF (2004–2026).
 */
export const EUR_HUF_RATES: Record<string, number> = {
  '2004-01': 262.5, '2004-06': 252.8, '2004-12': 245.6,
  '2005-01': 245.2, '2005-06': 248.6, '2005-12': 252.8,
  '2006-01': 252.4, '2006-03': 260.8, '2006-06': 265.8, '2006-09': 274.2, '2006-12': 256.3,
  '2007-01': 253.8, '2007-02': 254.2, '2007-03': 248.5, '2007-04': 247.8, '2007-05': 246.3,
  '2007-06': 245.9, '2007-07': 245.2, '2007-08': 250.6, '2007-09': 252.4, '2007-10': 251.8,
  '2007-11': 253.6, '2007-12': 253.2,
  '2008-01': 254.6, '2008-03': 259.9, '2008-06': 236.5, '2008-09': 241.0, '2008-10': 268.4, '2008-12': 266.8,
  '2009-01': 272.5, '2009-03': 308.6, '2009-06': 282.4, '2009-09': 271.5, '2009-12': 270.8,
  '2010-01': 269.4, '2010-06': 285.6, '2010-12': 278.8,
  '2011-01': 274.9, '2011-06': 265.4, '2011-09': 292.1, '2011-12': 311.1,
  '2012-01': 306.8, '2012-06': 290.8, '2012-12': 291.3,
  '2013-01': 293.9, '2013-06': 295.2, '2013-12': 296.9,
  '2014-01': 302.5, '2014-06': 308.5, '2014-12': 314.9,
  '2015-01': 316.5, '2015-02': 306.9, '2015-06': 312.8, '2015-12': 313.1,
  '2016-06': 315.2, '2016-12': 311.0,
  '2017-06': 308.6, '2017-12': 310.1,
  '2018-06': 325.4, '2018-12': 321.5,
  '2019-06': 322.8, '2019-12': 330.5,
  '2020-06': 352.6, '2020-12': 365.1,
  '2021-06': 352.4, '2021-12': 369.0,
  '2022-06': 395.8, '2022-12': 400.3,
  '2023-06': 378.5, '2023-12': 382.8,
  '2024-06': 395.2, '2024-12': 410.1,
  '2025-01': 411.5, '2025-04': 404.8, '2025-07': 400.2, '2025-12': 396.8,
  '2026-03': 399.5, '2026-06': 402.1, '2026-09': 404.0, '2026-12': 406.4,
};

export const USD_HUF_RATES: Record<string, number> = {
  '2004-06': 208.1, '2005-06': 204.2, '2006-06': 210.4,
  '2007-06': 183.4, '2008-06': 152.1, '2008-12': 188.0,
  '2009-06': 201.5, '2010-06': 233.4, '2011-06': 184.5,
  '2012-06': 231.8, '2013-06': 223.9, '2014-06': 226.7,
  '2015-01': 272.1, '2015-06': 279.0, '2016-06': 280.4,
  '2017-06': 274.9, '2018-06': 278.7, '2019-06': 285.9,
  '2020-06': 313.5, '2021-06': 292.4, '2022-06': 374.1,
  '2023-06': 349.1, '2024-06': 367.2, '2025-06': 352.0,
  '2026-06': 362.5, '2026-12': 368.0,
};

export const JPY_HUF_RATES: Record<string, number> = {
  '2006-06': 1.84, '2007-06': 1.50, '2008-06': 1.43, '2008-12': 2.08,
  '2009-06': 2.09, '2010-06': 2.57, '2011-06': 2.29, '2011-12': 3.10,
  '2012-06': 2.92, '2013-06': 2.29, '2014-06': 2.22, '2015-01': 2.31,
  '2015-06': 2.26, '2016-06': 2.66, '2018-06': 2.53, '2020-06': 2.92,
  '2022-06': 2.79, '2024-06': 2.32, '2025-06': 2.42, '2026-12': 2.45,
};

/**
 * MNB base rate (jegybanki alapkamat, %) valid on the 1st day of each calendar half-year (Jan 1 / Jul 1),
 * used for statutory default interest under Ptk. 6:48 §.
 */
export const MNB_HALF_YEAR_BASE_RATES: Array<{ start: string; end: string; ratePercent: number }> = [
  { start: '2014-01-01', end: '2014-06-30', ratePercent: 3.0 },
  { start: '2014-07-01', end: '2014-12-31', ratePercent: 2.3 },
  { start: '2015-01-01', end: '2015-06-30', ratePercent: 2.1 },
  { start: '2015-07-01', end: '2015-12-31', ratePercent: 1.5 },
  { start: '2016-01-01', end: '2016-06-30', ratePercent: 1.35 },
  { start: '2016-07-01', end: '2016-12-31', ratePercent: 0.9 },
  { start: '2017-01-01', end: '2017-06-30', ratePercent: 0.9 },
  { start: '2017-07-01', end: '2017-12-31', ratePercent: 0.9 },
  { start: '2018-01-01', end: '2018-06-30', ratePercent: 0.9 },
  { start: '2018-07-01', end: '2018-12-31', ratePercent: 0.9 },
  { start: '2019-01-01', end: '2019-06-30', ratePercent: 0.9 },
  { start: '2019-07-01', end: '2019-12-31', ratePercent: 0.9 },
  { start: '2020-01-01', end: '2020-06-30', ratePercent: 0.9 },
  { start: '2020-07-01', end: '2020-12-31', ratePercent: 0.75 },
  { start: '2021-01-01', end: '2021-06-30', ratePercent: 0.6 },
  { start: '2021-07-01', end: '2021-12-31', ratePercent: 0.9 },
  { start: '2022-01-01', end: '2022-06-30', ratePercent: 2.4 },
  { start: '2022-07-01', end: '2022-12-31', ratePercent: 7.75 },
  { start: '2023-01-01', end: '2023-06-30', ratePercent: 13.0 },
  { start: '2023-07-01', end: '2023-12-31', ratePercent: 13.0 },
  { start: '2024-01-01', end: '2024-06-30', ratePercent: 10.75 },
  { start: '2024-07-01', end: '2024-12-31', ratePercent: 7.0 },
  { start: '2025-01-01', end: '2025-06-30', ratePercent: 6.5 },
  { start: '2025-07-01', end: '2025-12-31', ratePercent: 6.5 },
  { start: '2026-01-01', end: '2026-06-30', ratePercent: 6.5 },
  { start: '2026-07-01', end: '2026-12-31', ratePercent: 6.25 },
];

export interface LegalMilestone {
  date: string; // YYYY-MM
  labelHu: string;
  labelEn: string;
  color: string;
}

export const LEGAL_MILESTONES: LegalMilestone[] = [
  { date: '2008-10', labelHu: '2008-as válság', labelEn: '2008 crisis', color: '#d94326' },
  { date: '2011-08', labelHu: '2011 CHF csúcs / SNB küszöb', labelEn: '2011 CHF surge / SNB peg', color: '#e4a11b' },
  { date: '2015-01', labelHu: '2015 SNB sokk & forintosítás', labelEn: '2015 SNB shock & HUF conversion', color: '#d94326' },
  { date: '2025-04', labelHu: 'EUB C-630/23', labelEn: 'CJEU C-630/23', color: '#1a47c4' },
  { date: '2025-07', labelHu: 'Kúria 10/2025 JEH', labelEn: 'Kúria 10/2025 JEH', color: '#1a47c4' },
  { date: '2026-03', labelHu: 'EUB C-679/24 (elévülés)', labelEn: 'CJEU C-679/24 (limitation)', color: '#0f8a5f' },
  { date: '2026-12', labelHu: 'EB INFR(2026)4022', labelEn: 'EC INFR(2026)4022', color: '#0f8a5f' },
];

function yearMonthToMonths(ym: string): number {
  const [y, m] = ym.split('-').map(Number);
  return y * 12 + (m - 1);
}

function lookupInterpolatedRate(table: Record<string, number>, isoDate: string): number | null {
  const match = isoDate.match(/^(\d{4})-(\d{2})/);
  if (!match) return null;
  const ym = `${match[1]}-${match[2]}`;
  if (table[ym] !== undefined) return table[ym];

  const target = yearMonthToMonths(ym);
  const entries = Object.entries(table)
    .map(([k, v]) => ({ m: yearMonthToMonths(k), v }))
    .sort((a, b) => a.m - b.m);

  if (entries.length === 0) return null;
  if (target <= entries[0].m) return entries[0].v;
  if (target >= entries[entries.length - 1].m) return entries[entries.length - 1].v;

  // Linear interpolation between surrounding known months
  for (let i = 0; i < entries.length - 1; i++) {
    const a = entries[i];
    const b = entries[i + 1];
    if (target >= a.m && target <= b.m) {
      const ratio = (target - a.m) / Math.max(1, b.m - a.m);
      return Number((a.v + (b.v - a.v) * ratio).toFixed(2));
    }
  }
  return entries[entries.length - 1].v;
}

export function getHistoricalMnbRate(currency: Currency, isoDate: string): number | null {
  switch (currency) {
    case 'CHF':
      return lookupInterpolatedRate(CHF_HUF_RATES, isoDate);
    case 'EUR':
      return lookupInterpolatedRate(EUR_HUF_RATES, isoDate);
    case 'USD':
      return lookupInterpolatedRate(USD_HUF_RATES, isoDate);
    case 'JPY':
      return lookupInterpolatedRate(JPY_HUF_RATES, isoDate);
    case 'HUF':
      return 1;
    default:
      return null;
  }
}

export function getLatestMnbRate(currency: Currency): number {
  return getHistoricalMnbRate(currency, '2026-12-01') ?? 1;
}

/**
 * Return sorted monthly timeline points (2004–2026) for Chart.js visualization.
 */
export function getChartTimelineSeries(): {
  labels: string[];
  chf: number[];
  eur: number[];
} {
  const allKeys = Array.from(
    new Set([...Object.keys(CHF_HUF_RATES), ...Object.keys(EUR_HUF_RATES)])
  ).sort();

  const chf: number[] = [];
  const eur: number[] = [];
  for (const ym of allKeys) {
    chf.push(getHistoricalMnbRate('CHF', `${ym}-15`) ?? 0);
    eur.push(getHistoricalMnbRate('EUR', `${ym}-15`) ?? 0);
  }
  return { labels: allKeys, chf, eur };
}
