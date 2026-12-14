/**
 * Years-of-experience helpers for the rules half of gap analysis.
 * Deliberately conservative: when in doubt, return null and let the
 * caller treat the years requirement as "couldn't confirm".
 */

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20,
};

/**
 * Minimum years a requirement asks for, e.g. "5+ years", "3-5 years",
 * "at least five years", "7 yrs". Returns null when none is stated.
 */
export function parseRequiredYears(text: string): number | null {
  const numeric = text.match(/(\d{1,2})\s*\+?\s*(?:(?:-|–|to)\s*\d{1,2}\s*)?\+?\s*(?:years?|yrs?)\b/i);
  if (numeric) return Number(numeric[1]);
  const words = text.match(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\s*\+?\s*(?:or more\s+)?(?:years?|yrs?)\b/i
  );
  if (words) return NUMBER_WORDS[(words[1] ?? "").toLowerCase()] ?? null;
  return null;
}

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11,
};

const DATE = String.raw`(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?,?\s+\d{4}|\d{1,2}\/\d{4}|\d{4})`;
const END = String.raw`(?:${DATE}|present|current|now|today|ongoing|date)`;
const RANGE = new RegExp(String.raw`(${DATE})\s*(?:-|–|—|to|until|till)\s*(${END})`, "gi");

/** Lines that are almost certainly education, not work history. */
const EDUCATION = /\b(university|college|school|institute|academy|bachelor|master|b\.?\s?tech|m\.?\s?tech|b\.?\s?sc|m\.?\s?sc|b\.?\s?e\.?|mba|ph\.?d|degree|diploma|gpa|cgpa|coursework|graduat)/i;

/** Month index since year 0, or null. `isEnd` picks mid-year for bare years either way. */
function toMonthIndex(raw: string, now: Date): number | null {
  const s = raw.trim().toLowerCase();
  if (/^(present|current|now|today|ongoing|date)$/.test(s)) {
    return now.getFullYear() * 12 + now.getMonth();
  }
  const named = s.match(/^([a-z]+)\.?,?\s+(\d{4})$/);
  if (named) {
    const word = named[1] ?? "";
    const month = MONTHS[word.slice(0, 4)] ?? MONTHS[word.slice(0, 3)];
    if (month === undefined) return null;
    return Number(named[2]) * 12 + month;
  }
  const slash = s.match(/^(\d{1,2})\/(\d{4})$/);
  if (slash) {
    const month = Number(slash[1]) - 1;
    if (month < 0 || month > 11) return null;
    return Number(slash[2]) * 12 + month;
  }
  const year = s.match(/^(\d{4})$/);
  if (year) return Number(year[1]) * 12 + 6; // bare year → assume mid-year
  return null;
}

/**
 * Estimates total professional experience from date ranges in a resume
 * ("Jan 2019 – Present", "03/2020 - 06/2022", "2018 – 2021"). Ranges on
 * education lines are ignored, overlapping roles are merged, and the
 * result is rounded to the nearest half year. Null when no ranges found.
 */
export function estimateExperienceYears(resumeText: string, now: Date = new Date()): number | null {
  const nowIndex = now.getFullYear() * 12 + now.getMonth();
  const intervals: [number, number][] = [];

  for (const line of resumeText.split(/\r?\n/)) {
    if (EDUCATION.test(line)) continue;
    RANGE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = RANGE.exec(line)) !== null) {
      const start = toMonthIndex(m[1] ?? "", now);
      const end = toMonthIndex(m[2] ?? "", now);
      if (start === null || end === null) continue;
      if (start < 1970 * 12 || end > nowIndex + 1 || end < start) continue;
      if (end - start > 50 * 12) continue;
      intervals.push([start, end]);
    }
  }

  if (intervals.length === 0) return null;

  intervals.sort((a, b) => a[0] - b[0]);
  let total = 0;
  let [curStart, curEnd] = intervals[0]!;
  for (const [s, e] of intervals.slice(1)) {
    if (s <= curEnd) {
      curEnd = Math.max(curEnd, e);
    } else {
      total += curEnd - curStart;
      [curStart, curEnd] = [s, e];
    }
  }
  total += curEnd - curStart;

  return Math.round((total / 12) * 2) / 2;
}
