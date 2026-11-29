"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import type { ActionResult } from "@/lib/errors";

export function ActionButton({
  action,
  id,
  children,
  icon,
  variant = "secondary",
  size = "sm",
  confirm,
  className,
  onSuccess,
  title,
  iconOnly,
}: {
  action: (id: string) => Promise<ActionResult<unknown>>;
  id: string;
  children?: React.ReactNode;
  icon?: React.ReactNode;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  confirm?: {
    title: string;
    description?: string;
    confirmLabel?: string;
    tone?: "danger" | "primary";
  };
  className?: string;
  onSuccess?: () => void;
  title?: string;
  iconOnly?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  const run = () => {
    startTransition(async () => {
      setError(null);
      const result = await action(id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setConfirmOpen(false);
      onSuccess?.();
      router.refresh();
    });
  };

  return (
    <span className={className}>
      <Button
        type="button"
        variant={variant}
        size={size}
        loading={pending}
        title={title}
        aria-label={iconOnly ? title : undefined}
        onClick={() => (confirm ? setConfirmOpen(true) : run())}
      >
        {icon}
        {iconOnly ? null : children}
      </Button>
      {error ? (
        <span role="alert" className="mt-1 block text-[11px] text-danger">
          {error}
        </span>
      ) : null}
      {confirm ? (
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title={confirm.title}
          description={confirm.description}
          confirmLabel={confirm.confirmLabel}
          tone={confirm.tone ?? "danger"}
          loading={pending}
          onConfirm={run}
        />
      ) : null}
    </span>
  );
}

export function ClipboardButton({ value, label = "کپی" }: { value: string; label?: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? "کپی شد" : label}
    </Button>
  );
}
