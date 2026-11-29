/**
 * Jalali (Solar Hijri) calendar conversion and formatting.
 * Algorithm: Khayyam/Birashk calendar arithmetic (jalaali algorithm).
 * Canonical storage is always UTC Gregorian — this module is display/input only.
 */

const BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
  2192, 2262, 2324, 2394, 2456, 3178,
];

const div = (a: number, b: number) => Math.trunc(a / b);
const mod = (a: number, b: number) => a - Math.trunc(a / b) * b;

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
] as const;

export const JALALI_WEEKDAYS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
] as const;

export const JALALI_WEEKDAYS_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"] as const;

export const GREGORIAN_MONTHS = [
  "ژانویه",
  "فوریه",
  "مارس",
  "آوریل",
  "مه",
  "ژوئن",
  "ژوئیه",
  "اوت",
  "سپتامبر",
  "اکتبر",
  "نوامبر",
  "دسامبر",
] as const;

type JalCal = { leap: number; gy: number; march: number };

function jalCal(jy: number, withoutLeap: boolean): JalCal {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jump = 0;
  let leap = 0;

  if (jy < jp || jy >= BREAKS[bl - 1]) {
    throw new RangeError(`Invalid Jalali year ${jy}`);
  }

  for (let i = 1; i < bl; i += 1) {
    const jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (!withoutLeap) {
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
    leap = mod(mod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
  }
  return { leap, gy, march };
}

export function gregorianToJdn(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

export function jdnToGregorian(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

export function jalaliToJdn(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy, true);
  return (
    gregorianToJdn(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1
  );
}

export function jdnToJalali(jdn: number): { jy: number; jm: number; jd: number } {
  const { gy } = jdnToGregorian(jdn);
  let jy = gy - 621;
  const r = jalCal(jy, false);
  const jdn1f = gregorianToJdn(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) {
      return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}

export function isJalaliLeapYear(jy: number): boolean {
  return jalCal(jy, false).leap === 0;
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

/** Gregorian {y,m,d} → Jalali parts. */
export function toJalali(gy: number, gm: number, gd: number) {
  return jdnToJalali(gregorianToJdn(gy, gm, gd));
}

/** Jalali parts → Gregorian {y,m,d}. */
export function toGregorian(jy: number, jm: number, jd: number) {
  return jdnToGregorian(jalaliToJdn(jy, jm, jd));
}

/** Build a UTC Date at 00:00 for a Jalali calendar day. */
export function jalaliToUtcDate(jy: number, jm: number, jd: number): Date {
  const g = toGregorian(jy, jm, jd);
  return new Date(Date.UTC(g.gy, g.gm - 1, g.gd, 0, 0, 0, 0));
}

/** 0 = شنبه ... 6 = جمعه */
export function jalaliWeekdayIndex(date: Date, timeZone = "Asia/Tehran"): number {
  const wd = getWeekday(date, timeZone);
  return (wd + 1) % 7;
}

const WEEKDAY_NAMES_EN = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export function getWeekday(date: Date, timeZone = "Asia/Tehran"): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(date);
  const idx = WEEKDAY_NAMES_EN.findIndex((d) => d.startsWith(name.slice(0, 2)));
  return idx === -1 ? date.getUTCDay() : idx;
}

/** Wall-clock date parts in the given IANA timezone. */
export function getDatePartsInTz(date: Date, timeZone = "Asia/Tehran") {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") % 24,
    minute: get("minute"),
    second: get("second"),
  };
}

/** Gregorian `YYYY-MM-DD` for the calendar day in the given timezone. */
export function toZonedIsoDate(date: Date | string, timeZone = "Asia/Tehran"): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  const p = getDatePartsInTz(d, timeZone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

function tzOffsetMinutes(date: Date, timeZone: string): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(date)
    .find((part) => part.type === "timeZoneName")?.value;
  const match = name?.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!match) return 0;
  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3] ?? 0));
}

/** Combines a wall-clock date (`YYYY-MM-DD`) and time (`HH:mm`) in a timezone into a UTC Date. */
export function zonedDateTimeToUtc(isoDate: string, time: string, timeZone = "Asia/Tehran"): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const offset = tzOffsetMinutes(new Date(guess), timeZone);
  return new Date(guess - offset * 60_000);
}

const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

export function toLatinDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

export function faNum(value: number, options?: Intl.NumberFormatOptions): string {
  const formatted = new Intl.NumberFormat("fa-IR", {
    maximumFractionDigits: 1,
    ...options,
  }).format(value);
  return formatted;
}

export type JalaliFormat =
  | "numeric"
  | "short"
  | "medium"
  | "long"
  | "full"
  | "monthYear"
  | "dayMonth";

export function formatJalali(
  date: Date | string | null | undefined,
  format: JalaliFormat = "medium",
  timeZone = "Asia/Tehran",
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  const p = getDatePartsInTz(d, timeZone);
  const { jy, jm, jd } = toJalali(p.year, p.month, p.day);
  const weekday = jalaliWeekdayIndex(d, timeZone);
  switch (format) {
    case "numeric":
      return toPersianDigits(`${jy}/${String(jm).padStart(2, "0")}/${String(jd).padStart(2, "0")}`);
    case "short":
      return `${toPersianDigits(jd)} ${JALALI_MONTHS[jm - 1]}`;
    case "medium":
      return `${toPersianDigits(jd)} ${JALALI_MONTHS[jm - 1]} ${toPersianDigits(jy)}`;
    case "long":
      return `${JALALI_WEEKDAYS[weekday]} ${toPersianDigits(jd)} ${JALALI_MONTHS[jm - 1]} ${toPersianDigits(jy)}`;
    case "full":
      return `${JALALI_WEEKDAYS[weekday]}، ${toPersianDigits(jd)} ${JALALI_MONTHS[jm - 1]} ${toPersianDigits(jy)}`;
    case "monthYear":
      return `${JALALI_MONTHS[jm - 1]} ${toPersianDigits(jy)}`;
    case "dayMonth":
      return `${toPersianDigits(jd)} ${JALALI_MONTHS[jm - 1]}`;
  }
}

export function formatTime(
  date: Date | string | null | undefined,
  timeZone = "Asia/Tehran",
  withSeconds = false,
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  const p = getDatePartsInTz(d, timeZone);
  const base = `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
  const t = withSeconds ? `${base}:${String(p.second).padStart(2, "0")}` : base;
  return toPersianDigits(t);
}

export function formatDateTime(date: Date | string | null | undefined, timeZone = "Asia/Tehran") {
  if (!date) return "—";
  return `${formatJalali(date, "medium", timeZone)}، ${formatTime(date, timeZone)}`;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function formatRelative(date: Date | string | null | undefined, now = new Date()): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = now.getTime() - d.getTime();
  if (diff < 0) {
    const ahead = -diff;
    if (ahead < HOUR) return "به‌زودی";
    if (ahead < DAY) return `${faNum(Math.round(ahead / HOUR))} ساعت آینده`;
    if (ahead < 7 * DAY) return `${faNum(Math.round(ahead / DAY))} روز آینده`;
    return formatJalali(d, "medium");
  }
  if (diff < MINUTE) return "همین حالا";
  if (diff < HOUR) return `${faNum(Math.floor(diff / MINUTE))} دقیقه پیش`;
  if (diff < DAY) return `${faNum(Math.floor(diff / HOUR))} ساعت پیش`;
  if (diff < 2 * DAY) return "دیروز";
  if (diff < 7 * DAY) return `${faNum(Math.floor(diff / DAY))} روز پیش`;
  if (diff < 30 * DAY) return `${faNum(Math.floor(diff / (7 * DAY)))} هفته پیش`;
  return formatJalali(d, "medium");
}

/** Human remaining-days label used on deadlines. */
export function daysRemaining(due: Date | string | null | undefined, now = new Date()): number | null {
  if (!due) return null;
  const d = typeof due === "string" ? new Date(due) : due;
  return Math.ceil((d.getTime() - now.getTime()) / DAY);
}

export function deadlineLabel(
  due: Date | string | null | undefined,
  now = new Date(),
): { text: string; tone: "neutral" | "warning" | "danger" | "muted" } {
  const days = daysRemaining(due, now);
  if (days === null) return { text: "بدون مهلت", tone: "muted" };
  if (days < 0) return { text: `${faNum(Math.abs(days))} روز تأخیر`, tone: "danger" };
  if (days === 0) return { text: "امروز", tone: "danger" };
  if (days === 1) return { text: "فردا", tone: "warning" };
  if (days <= 7) return { text: `${faNum(days)} روز مانده`, tone: "warning" };
  return { text: `${faNum(days)} روز مانده`, tone: "neutral" };
}

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Parse a `YYYY-MM-DD` Jalali date input (Persian or Latin digits). */
export function parseJalaliInput(value: string): Date | null {
  const normalized = toLatinDigits(value.trim());
  const m = normalized.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (!m) return null;
  const jy = Number(m[1]);
  const jm = Number(m[2]);
  const jd = Number(m[3]);
  if (jm < 1 || jm > 12 || jd < 1 || jd > jalaliMonthLength(jy, jm)) return null;
  return jalaliToUtcDate(jy, jm, jd);
}

/** ISO date string `YYYY-MM-DD` for a Date (used for HTML inputs / URLs). */
export function toIsoDateInput(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

/** Jalali date string `YYYY/MM/DD` for display in form inputs. */
export function toJalaliInputValue(date: Date | string | null | undefined, timeZone = "Asia/Tehran"): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  const p = getDatePartsInTz(d, timeZone);
  const { jy, jm, jd } = toJalali(p.year, p.month, p.day);
  return `${jy}/${String(jm).padStart(2, "0")}/${String(jd).padStart(2, "0")}`;
}

/** Today's Jalali Y/M/D in the given timezone. */
export function todayJalali(timeZone = "Asia/Tehran", now = new Date()) {
  const p = getDatePartsInTz(now, timeZone);
  return toJalali(p.year, p.month, p.day);
}

/** Build the Jalali month grid (weeks of Sat→Fri) with Gregorian UTC dates. */
export function jalaliMonthGrid(jy: number, jm: number) {
  const firstGregorian = toGregorian(jy, jm, 1);
  const firstDate = new Date(Date.UTC(firstGregorian.gy, firstGregorian.gm - 1, firstGregorian.gd));
  const startWeekday = jalaliWeekdayIndex(firstDate, "UTC");
  const monthLength = jalaliMonthLength(jy, jm);
  const cells: { date: Date; jy: number; jm: number; jd: number; inMonth: boolean }[] = [];
  const gridStart = addDays(firstDate, -startWeekday);
  for (let i = 0; i < 42; i += 1) {
    const d = addDays(gridStart, i);
    const g = getDatePartsInTz(d, "UTC");
    const j = toJalali(g.year, g.month, g.day);
    cells.push({ date: d, ...j, inMonth: j.jm === jm && j.jy === jy });
    if (i >= 34 && j.jm !== jm) break;
  }
  return { cells, monthLength, startWeekday };
}
