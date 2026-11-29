"use client";

import * as React from "react";
import { Moon, Sun, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";

type Theme = "light" | "dark" | "system";

const STORAGE_KEY = "atrina-theme";
const listeners = new Set<() => void>();

function emitThemeChange() {
  for (const listener of listeners) listener();
}

function subscribeTheme(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function getStoredTheme(): Theme {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
}

function applyTheme(theme: Theme) {
  const dark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

function setStoredTheme(theme: Theme) {
  localStorage.setItem(STORAGE_KEY, theme);
  applyTheme(theme);
  emitThemeChange();
}

export function useTheme() {
  const theme = React.useSyncExternalStore(subscribeTheme, getStoredTheme, () => "system" as Theme);

  React.useEffect(() => {
    applyTheme(theme);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (getStoredTheme() === "system") applyTheme("system");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  return { theme, setTheme: setStoredTheme };
}

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const options: { value: Theme; label: string; icon: React.ReactNode }[] = [
    { value: "light", label: "روشن", icon: <Sun className="size-4" /> },
    { value: "dark", label: "تیره", icon: <Moon className="size-4" /> },
    { value: "system", label: "سیستم", icon: <Monitor className="size-4" /> },
  ];

  return (
    <div
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full border border-border bg-surface-2 p-0.5",
        className,
      )}
      role="group"
      aria-label="انتخاب پوسته"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => setTheme(option.value)}
          aria-label={option.label}
          aria-pressed={theme === option.value}
          title={option.label}
          className={cn(
            "grid size-7 place-items-center rounded-full transition-colors",
            theme === option.value
              ? "bg-surface text-foreground shadow-xs"
              : "text-muted hover:text-foreground",
          )}
        >
          {option.icon}
        </button>
      ))}
    </div>
  );
}

export function ThemeChoice({
  value,
  onChange,
}: {
  value: Theme;
  onChange: (theme: Theme) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {(
        [
          { value: "light", label: "روشن", icon: <Sun className="size-5" /> },
          { value: "dark", label: "تیره", icon: <Moon className="size-5" /> },
          { value: "system", label: "مطابق سیستم", icon: <Monitor className="size-5" /> },
        ] as const
      ).map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            "flex flex-col items-center gap-2 rounded-lg border p-3 text-xs transition-colors",
            value === option.value
              ? "border-primary bg-primary-soft text-primary-strong"
              : "border-border bg-surface-2 text-muted hover:border-border-strong",
          )}
          aria-pressed={value === option.value}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}
