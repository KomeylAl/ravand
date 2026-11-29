"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { decideExpenseAction } from "@/server/actions/finance";

export function ExpenseDecision({ expenseId, status }: { expenseId: string; status: string }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  if (status !== "PENDING") return null;

  const decide = (decision: "APPROVED" | "REJECTED") => {
    startTransition(async () => {
      const result = await decideExpenseAction({ expenseId, decision });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  return (
    <span className="flex flex-col items-end gap-1">
      <span className="flex items-center gap-1">
        <Button type="button" size="sm" loading={pending} onClick={() => decide("APPROVED")}>
          <Check className="size-3.5" />
          تأیید
        </Button>
        <Button type="button" variant="ghost" size="sm" loading={pending} onClick={() => decide("REJECTED")}>
          <X className="size-3.5" />
          رد
        </Button>
      </span>
      {error ? <span className="text-[10px] text-danger">{error}</span> : null}
    </span>
  );
}
