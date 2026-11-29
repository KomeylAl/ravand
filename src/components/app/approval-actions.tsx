"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogForm } from "@/components/app/dialog-form";
import { respondApprovalAction, cancelApprovalAction } from "@/server/actions/approvals";

export function ApprovalActions({
  approvalId,
  status,
  canRespond,
  canCancel,
}: {
  approvalId: string;
  status: string;
  canRespond: boolean;
  canCancel: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  const approve = () => {
    startTransition(async () => {
      const result = await respondApprovalAction({ approvalId, decision: "APPROVED", note: null });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  const cancel = () => {
    startTransition(async () => {
      const result = await cancelApprovalAction(approvalId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  if (status !== "PENDING") return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {canRespond ? (
        <>
          <Button type="button" size="sm" loading={pending} onClick={approve}>
            <Check className="size-4" />
            تأیید
          </Button>
          <DialogForm
            triggerLabel="درخواست تغییر"
            triggerVariant="secondary"
            title="درخواست تغییرات"
            description="توضیح دهید چه تغییری لازم است تا تیم بتواند اقدام کند."
            submitLabel="ارسال درخواست تغییر"
            fields={[
              {
                name: "note",
                label: "توضیح تغییرات",
                type: "textarea",
                full: true,
                required: true,
                placeholder: "مثلاً عنوان بخش دوم باید بازنگری شود…",
              },
            ]}
            hidden={{ approvalId, decision: "CHANGES_REQUESTED" }}
            action={respondApprovalAction}
          />
        </>
      ) : null}
      {canCancel ? (
        <Button type="button" variant="ghost" size="sm" loading={pending} onClick={cancel}>
          <X className="size-4" />
          لغو
        </Button>
      ) : null}
      {error ? <span role="alert" className="text-[10.5px] text-danger">{error}</span> : null}
    </div>
  );
}
