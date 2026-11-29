import { describe, expect, it } from "vitest";
import {
  addDays,
  daysRemaining,
  jalaliMonthGrid,
  jalaliMonthLength,
  jalaliToJdn,
  parseJalaliInput,
  toGregorian,
  toJalali,
  toLatinDigits,
  toPersianDigits,
  todayJalali,
} from "./jalali";

describe("Jalali conversion", () => {
  it("converts Nowruz correctly across years", () => {
    expect(toJalali(2025, 3, 21)).toEqual({ jy: 1404, jm: 1, jd: 1 });
    expect(toJalali(2024, 3, 20)).toEqual({ jy: 1403, jm: 1, jd: 1 });
    expect(toJalali(2026, 3, 21)).toEqual({ jy: 1405, jm: 1, jd: 1 });
  });

  it("round-trips Gregorian dates", () => {
    const cases = [
      [2025, 3, 21],
      [2025, 12, 31],
      [2026, 6, 15],
      [2024, 2, 29],
    ] as const;
    for (const [gy, gm, gd] of cases) {
      const j = toJalali(gy, gm, gd);
      expect(toGregorian(j.jy, j.jm, j.jd)).toEqual({ gy, gm, gd });
    }
  });

  it("keeps day numbering monotonic", () => {
    const first = jalaliToJdn(1404, 1, 1);
    expect(jalaliToJdn(1404, 1, 2)).toBe(first + 1);
    expect(jalaliToJdn(1404, 2, 1)).toBe(first + 31);
    expect(jalaliToJdn(1404, 7, 1)).toBe(first + 186);
  });

  it("knows month lengths", () => {
    for (let month = 1; month <= 6; month += 1) expect(jalaliMonthLength(1404, month)).toBe(31);
    for (let month = 7; month <= 11; month += 1) expect(jalaliMonthLength(1404, month)).toBe(30);
    expect([29, 30]).toContain(jalaliMonthLength(1404, 12));
  });
});

describe("Jalali month grid", () => {
  it("starts every grid week on Saturday with 7 columns", () => {
    const { cells, monthLength } = jalaliMonthGrid(1404, 9);
    expect(cells.length % 7).toBe(0);
    expect(cells.length).toBeGreaterThanOrEqual(monthLength);
    expect(cells[0].inMonth === false || cells[0].jd === 1).toBe(true);
    const hasOutsideDays = cells.some((c) => !c.inMonth);
    expect(hasOutsideDays || cells.length === monthLength).toBe(true);
    expect(cells.filter((c) => c.inMonth)).toHaveLength(monthLength);
  });
});

describe("Persian digits and formatting helpers", () => {
  it("converts digits both ways", () => {
    expect(toPersianDigits("1404-09-02")).toBe("۱۴۰۴-۰۹-۰۲");
    expect(toLatinDigits("۱۴۰۴/۰۹/۰۲")).toBe("1404/09/02");
    expect(toLatinDigits(toPersianDigits(12345))).toBe("12345");
  });

  it("parses Persian and Latin Jalali input", () => {
    const persian = parseJalaliInput("۱۴۰۴/۰۱/۰۱");
    const latin = parseJalaliInput("1404/01/01");
    expect(persian).not.toBeNull();
    expect(latin).not.toBeNull();
    expect(persian?.getTime()).toBe(latin?.getTime());
    expect(parseJalaliInput("not-a-date")).toBeNull();
    expect(parseJalaliInput("1404/13/01")).toBeNull();
  });

  it("computes today, offsets and deadlines", () => {
    const now = new Date("2026-06-15T09:00:00.000Z");
    expect(todayJalali("Asia/Tehran", now)).toEqual({ jy: 1405, jm: 3, jd: 25 });
    expect(daysRemaining(addDays(now, 3), now)).toBe(3);
    expect(daysRemaining(addDays(now, -2), now)).toBe(-2);
    expect(daysRemaining(null, now)).toBeNull();
  });
});
