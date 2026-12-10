import { ItemRow } from '../database.ts';
import { computeImageSimilarity } from './imageService.ts';

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

export function sequenceRatio(a: string, b: string): number {
  if (!a && !b) return 100;
  if (!a || !b) return 0;
  const maxLen = Math.max(a.length, b.length);
  const dist = levenshtein(a, b);
  return ((maxLen - dist) / maxLen) * 100;
}

/**
 * Mirrors rapidfuzz.fuzz.token_set_ratio for fuzzy text & location matching.
 */
export function tokenSetRatio(strA: string, strB: string): number {
  const tokensA = new Set(normalizeTokens(strA));
  const tokensB = new Set(normalizeTokens(strB));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  const intersection: string[] = [];
  const diffA: string[] = [];
  const diffB: string[] = [];

  for (const t of tokensA) {
    if (tokensB.has(t)) intersection.push(t);
    else diffA.push(t);
  }
  for (const t of tokensB) {
    if (!tokensA.has(t)) diffB.push(t);
  }

  intersection.sort();
  diffA.sort();
  diffB.sort();

  const sortedInter = intersection.join(' ');
  const combinedA = [...intersection, ...diffA].join(' ').trim();
  const combinedB = [...intersection, ...diffB].join(' ').trim();

  if (sortedInter.length === 0) {
    return Math.round(sequenceRatio(combinedA, combinedB) * 10) / 10;
  }

  const r1 = sequenceRatio(sortedInter, combinedA);
  const r2 = sequenceRatio(sortedInter, combinedB);
  const r3 = sequenceRatio(combinedA, combinedB);

  return Math.round(Math.max(r1, r2, r3) * 10) / 10;
}

export function computeLocationSimilarity(locA: string, locB: string): number {
  const a = locA.trim().toLowerCase();
  const b = locB.trim().toLowerCase();
  if (!a || !b) return 0;
  if (a === b) return 100;
  const score = tokenSetRatio(a, b);
  // Bonus if one location contains the core campus landmark name of the other
  const landmarks = ['library', 'cse block', 'cafeteria', 'hostel block a', 'sports ground', 'auditorium', 'admin block'];
  for (const lm of landmarks) {
    if (a.includes(lm) && b.includes(lm)) {
      return Math.max(score, 90);
    }
  }
  return score;
}

export function computeTimeProximity(timeA: string, timeB: string): number {
  const d1 = new Date(timeA).getTime();
  const d2 = new Date(timeB).getTime();
  if (Number.isNaN(d1) || Number.isNaN(d2)) return 50;

  const diffHours = Math.abs(d1 - d2) / (1000 * 60 * 60);
  if (diffHours <= 2) return 100;
  if (diffHours <= 6) return 95;
  if (diffHours <= 24) return 88;
  if (diffHours <= 48) return 72;
  if (diffHours <= 72) return 55;
  if (diffHours <= 168) return 35;
  return Math.max(10, Math.round(35 * Math.exp(-(diffHours - 168) / 240)));
}

export interface ScoreBreakdown {
  image_score: number | null;
  text_score: number;
  category_score: number;
  location_score: number;
  time_score: number;
  weights: {
    image: number;
    text: number;
    category: number;
    location: number;
    time: number;
  };
  image_available: boolean;
}

export function computeMatchConfidence(
  lostItem: ItemRow,
  foundItem: ItemRow
): { confidence: number; breakdown: ScoreBreakdown } {
  const imageScore = computeImageSimilarity(lostItem.image_hash, foundItem.image_hash);
  const textScore = tokenSetRatio(
    `${lostItem.title} ${lostItem.description}`,
    `${foundItem.title} ${foundItem.description}`
  );
  const categoryScore =
    lostItem.category.trim().toLowerCase() === foundItem.category.trim().toLowerCase() ? 100 : 0;
  const locationScore = computeLocationSimilarity(lostItem.location, foundItem.location);
  const timeScore = computeTimeProximity(lostItem.occurred_at, foundItem.occurred_at);

  let weights = {
    image: 0.35,
    text: 0.30,
    category: 0.15,
    location: 0.10,
    time: 0.10,
  };

  let weighted = 0;
  if (imageScore !== null) {
    weighted =
      imageScore * weights.image +
      textScore * weights.text +
      categoryScore * weights.category +
      locationScore * weights.location +
      timeScore * weights.time;
  } else {
    // Redistribute 35% image weight proportionally across remaining 65%
    const base = 0.65;
    weights = {
      image: 0,
      text: Math.round((0.30 / base) * 1000) / 1000,
      category: Math.round((0.15 / base) * 1000) / 1000,
      location: Math.round((0.10 / base) * 1000) / 1000,
      time: Math.round((0.10 / base) * 1000) / 1000,
    };
    weighted =
      textScore * (0.30 / base) +
      categoryScore * (0.15 / base) +
      locationScore * (0.10 / base) +
      timeScore * (0.10 / base);
  }

  const confidence = Math.min(100, Math.max(0, Math.round(weighted * 10) / 10));

  return {
    confidence,
    breakdown: {
      image_score: imageScore,
      text_score: textScore,
      category_score: categoryScore,
      location_score: locationScore,
      time_score: timeScore,
      weights,
      image_available: imageScore !== null,
    },
  };
}
