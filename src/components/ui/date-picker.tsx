"use client";

import * as React from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  formatJalali,
  getDatePartsInTz,
  jalaliMonthGrid,
  parseJalaliInput,
  toPersianDigits,
  todayJalali,
  toJalali,
  toZonedIsoDate,
  zonedDateTimeToUtc,
} from "@/lib/jalali";
import { Popover, PopoverContent, PopoverTrigger } from "./tabs";
import { Button } from "./button";
import { Input } from "./input";

function shiftMonth(jy: number, jm: number, delta: number) {
  const index = jy * 12 + (jm - 1) + delta;
  return { jy: Math.floor(index / 12), jm: (index % 12) + 1 };
}

export function JalaliDatePicker({
  value,
  onChange,
  placeholder = "انتخاب تاریخ",
  clearable = true,
  className,
  align = "start",
  disabled,
  id,
}: {
  value?: string | null;
  onChange: (iso: string | null) => void;
  placeholder?: string;
  clearable?: boolean;
  className?: string;
  align?: "start" | "center" | "end";
  disabled?: boolean;
  id?: string;
}) {
  const selected = value ? new Date(`${value.slice(0, 10)}T00:00:00.000Z`) : null;
  const today = todayJalali("UTC");
  const initial = selected ? toJalali(selected.getUTCFullYear(), selected.getUTCMonth() + 1, selected.getUTCDate()) : today;
  const [view, setView] = React.useState({ jy: initial.jy, jm: initial.jm });
  const [open, setOpen] = React.useState(false);
  const [text, setText] = React.useState("");

  const handleOpenChange = (next: boolean) => {
    if (next) {
      const base = selected
        ? toJalali(selected.getUTCFullYear(), selected.getUTCMonth() + 1, selected.getUTCDate())
        : today;
      setView({ jy: base.jy, jm: base.jm });
      setText(selected ? formatJalali(selected, "numeric", "UTC") : "");
    }
    setOpen(next);
  };

  const grid = React.useMemo(() => jalaliMonthGrid(view.jy, view.jm), [view]);
  const selectedIso = selected ? selected.toISOString().slice(0, 10) : null;

  function commitText() {
    const parsed = parseJalaliInput(text);
    if (parsed) {
      onChange(parsed.toISOString().slice(0, 10));
      setOpen(false);
    }
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          disabled={disabled}
          className={cn(
            "flex h-9.5 w-full items-center justify-between gap-2 rounded-md border border-border-strong bg-surface px-3 text-start text-sm shadow-xs transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 disabled:opacity-60",
            !selected && "text-muted",
            className,
          )}
          aria-label={placeholder}
        >
          <span className="truncate tnum">
            {selected ? formatJalali(selected, "medium", "UTC") : placeholder}
          </span>
          <span className="flex items-center gap-1">
            {clearable && selected ? (
              <span
                role="button"
                tabIndex={0}
                aria-label="پاک کردن تاریخ"
                className="rounded p-0.5 text-muted hover:bg-surface-3 hover:text-foreground"
                onClick={(event) => {
                  event.stopPropagation();
                  onChange(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.stopPropagation();
                    onChange(null);
                  }
                }}
              >
                <X className="size-3.5" />
              </span>
            ) : null}
            <CalendarDays className="size-4 text-muted" aria-hidden />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align={align} className="w-[300px] p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setView((v) => shiftMonth(v.jy, v.jm, 1))}
            aria-label="ماه بعد"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <div className="text-[13px] font-semibold">
            {JALALI_MONTHS[view.jm - 1]} {toPersianDigits(view.jy)}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setView((v) => shiftMonth(v.jy, v.jm, -1))}
            aria-label="ماه قبل"
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <div className="mb-1 grid grid-cols-7 gap-0.5 text-center">
          {JALALI_WEEKDAYS_SHORT.map((day) => (
            <div key={day} className="py-1 text-[10px] font-medium text-muted">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {grid.cells.map((cell) => {
            const iso = cell.date.toISOString().slice(0, 10);
            const isSelected = iso === selectedIso;
            const isToday = cell.jy === today.jy && cell.jm === today.jm && cell.jd === today.jd;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => {
                  onChange(iso);
                  setOpen(false);
                }}
                className={cn(
                  "grid h-8 place-items-center rounded-md text-[12px] transition-colors",
                  cell.inMonth ? "text-foreground hover:bg-surface-3" : "text-muted/40",
                  isToday && !isSelected && "border border-primary/50",
                  isSelected && "bg-primary text-primary-foreground hover:bg-primary-strong",
                )}
                aria-label={formatJalali(cell.date, "long", "UTC")}
                aria-pressed={isSelected}
              >
                {toPersianDigits(cell.jd)}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-border pt-2">
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitText();
              }
            }}
            onBlur={commitText}
            placeholder="۱۴۰۴/۰۹/۱۲"
            aria-label="ورود تاریخ شمسی"
            className="h-8 w-28 rounded-md border border-border bg-surface-2 px-2 text-center text-[12px] tnum focus:border-primary focus:outline-none"
          />
          <div className="flex gap-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                const now = new Date();
                const t = todayJalali("UTC", now);
                setView({ jy: t.jy, jm: t.jm });
              }}
            >
              ماه جاری
            </Button>
            <Button
              type="button"
              size="sm"
              variant="subtle"
              onClick={() => {
                const iso = new Date().toISOString().slice(0, 10);
                onChange(iso);
                setOpen(false);
              }}
            >
              امروز
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Jalali calendar day plus wall-clock time; value is an ISO timestamp or null. */
export function JalaliDateTimePicker({
  value,
  onChange,
  id,
  disabled,
  className,
}: {
  value?: string | null;
  onChange: (iso: string | null) => void;
  id?: string;
  disabled?: boolean;
  className?: string;
}) {
  const date = value ? new Date(value) : null;
  const valid = date !== null && !Number.isNaN(date.getTime());
  const isoDate = valid ? toZonedIsoDate(date) : null;
  const parts = valid ? getDatePartsInTz(date) : null;
  const time = parts ? `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}` : "09:00";

  return (
    <div className={cn("flex items-stretch gap-2", className)}>
      <JalaliDatePicker
        id={id}
        value={isoDate}
        onChange={(next) => onChange(next ? zonedDateTimeToUtc(next, time).toISOString() : null)}
        disabled={disabled}
        clearable={false}
        className="flex-1"
      />
      <Input
        type="time"
        value={time}
        dir="ltr"
        aria-label="ساعت"
        disabled={disabled}
        className="w-28 tnum text-center"
        onChange={(event) => {
          if (!event.target.value) return;
          const baseDate = isoDate ?? toZonedIsoDate(new Date());
          onChange(zonedDateTimeToUtc(baseDate, event.target.value).toISOString());
        }}
      />
    </div>
  );
}
