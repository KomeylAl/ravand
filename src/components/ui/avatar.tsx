import * as React from "react";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";

export function Avatar({
  name,
  color,
  size = "md",
  className,
}: {
  name: string;
  color?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = {
    xs: "size-6 text-[10px]",
    sm: "size-7 text-[11px]",
    md: "size-8 text-xs",
    lg: "size-10 text-sm",
  };
  return (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full font-semibold text-white ring-2 ring-surface",
        sizes[size],
        className,
      )}
      style={{ backgroundColor: color || "#0f766e" }}
      title={name}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function AvatarGroup({
  people,
  max = 4,
  size = "sm",
}: {
  people: { name: string; color?: string | null }[];
  max?: number;
  size?: "xs" | "sm" | "md";
}) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <div className="flex items-center -space-x-2 space-x-reverse">
      {shown.map((person, index) => (
        <Avatar key={`${person.name}-${index}`} name={person.name} color={person.color} size={size} />
      ))}
      {rest > 0 ? (
        <span className="inline-grid size-7 place-items-center rounded-full border border-border bg-surface-3 text-[10px] font-medium text-muted ring-2 ring-surface">
          +{rest}
        </span>
      ) : null}
    </div>
  );
}
