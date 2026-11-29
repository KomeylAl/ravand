import { faNum, toPersianDigits } from "./jalali";

export const CURRENCY_LABELS: Record<string, { label: string; symbol: string; step: number }> = {
  IRT: { label: "تومان", symbol: "تومان", step: 1 },
  IRR: { label: "ریال", symbol: "ریال", step: 1 },
  USD: { label: "دلار", symbol: "$", step: 1 },
  EUR: { label: "یورو", symbol: "€", step: 1 },
};

export function toNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const cleaned = value.replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[^\d.-]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  if (typeof value === "object" && "toNumber" in (value as object)) {
    return Number((value as { toNumber: () => number }).toNumber()) || 0;
  }
  return 0;
}

export function formatMoney(amount: unknown, currency = "IRT", compact = false): string {
  const n = toNumber(amount);
  const meta = CURRENCY_LABELS[currency] ?? { label: currency, symbol: currency, step: 1 };
  if (compact) {
    if (Math.abs(n) >= 1_000_000_000) return `${faNum(n / 1_000_000_000, { maximumFractionDigits: 1 })} میلیارد ${meta.label}`;
    if (Math.abs(n) >= 1_000_000) return `${faNum(n / 1_000_000, { maximumFractionDigits: 1 })} میلیون ${meta.label}`;
    if (Math.abs(n) >= 1_000) return `${faNum(n / 1_000, { maximumFractionDigits: 1 })} هزار ${meta.label}`;
  }
  const formatted = faNum(n, { maximumFractionDigits: 0 });
  return currency === "USD" || currency === "EUR" ? `${meta.symbol}${toPersianDigits(formatted)}` : `${formatted} ${meta.label}`;
}

export function formatNumber(value: unknown, maximumFractionDigits = 0): string {
  return faNum(toNumber(value), { maximumFractionDigits });
}

export function formatPercent(value: number, maximumFractionDigits = 0): string {
  return `${faNum(Number.isFinite(value) ? value : 0, { maximumFractionDigits })}٪`;
}

export function formatMinutes(minutes: unknown, compact = false): string {
  const total = Math.max(0, Math.round(toNumber(minutes)));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (compact) return h > 0 ? `${faNum(h)} ساعت` : `${faNum(m)} دقیقه`;
  if (h === 0) return `${faNum(m)} دقیقه`;
  if (m === 0) return `${faNum(h)} ساعت`;
  return `${faNum(h)} ساعت و ${faNum(m)} دقیقه`;
}

export function formatHours(minutes: unknown): string {
  return `${faNum(toNumber(minutes) / 60, { maximumFractionDigits: 1 })} ساعت`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${faNum(bytes)} بایت`;
  if (bytes < 1024 * 1024) return `${faNum(bytes / 1024, { maximumFractionDigits: 1 })} کیلوبایت`;
  return `${faNum(bytes / (1024 * 1024), { maximumFractionDigits: 1 })} مگابایت`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "؟";
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}${parts[1][0]}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function progressTone(progress: number): "success" | "warning" | "danger" | "neutral" {
  if (progress >= 80) return "success";
  if (progress >= 40) return "warning";
  if (progress > 0) return "danger";
  return "neutral";
}
