"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DialogForm, type FormFieldDef } from "@/components/app/dialog-form";
import { setMilestoneStatusAction, deleteMilestoneAction, updateMilestoneAction } from "@/server/actions/milestones";
import { MILESTONE_STATUS_META } from "@/lib/labels";

export function MilestoneActions({
  milestone,
  projectId,
  owners,
  canEdit,
}: {
  milestone: {
    id: string;
    name: string;
    description: string | null;
    status: keyof typeof MILESTONE_STATUS_META;
    dueDate: Date | null;
    ownerId: string | null;
  };
  projectId: string;
  owners: { id: string; name: string }[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  const changeStatus = (status: keyof typeof MILESTONE_STATUS_META) => {
    startTransition(async () => {
      const result = await setMilestoneStatusAction(milestone.id, status);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  const remove = () => {
    startTransition(async () => {
      const result = await deleteMilestoneAction(milestone.id, projectId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  if (!canEdit) return null;

  const fields: FormFieldDef[] = [
    { name: "name", label: "نام مرحله", type: "text", required: true, full: true },
    { name: "description", label: "توضیحات", type: "textarea", full: true },
    {
      name: "status",
      label: "وضعیت",
      type: "select",
      options: Object.entries(MILESTONE_STATUS_META).map(([value, meta]) => ({ value, label: meta.label })),
      defaultValue: milestone.status,
    },
    { name: "dueDate", label: "مهلت", type: "date", defaultValue: milestone.dueDate ? milestone.dueDate.toISOString().slice(0, 10) : "" },
    {
      name: "ownerId",
      label: "مالک",
      type: "select",
      options: owners.map((owner) => ({ value: owner.id, label: owner.name })),
      defaultValue: milestone.ownerId ?? "",
    },
  ];

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1">
        <DialogForm
          triggerLabel="ویرایش"
          triggerVariant="ghost"
          triggerSize="icon-sm"
          triggerIcon={<Pencil className="size-4" />}
          title="ویرایش مرحله"
          submitLabel="ذخیره"
          fields={fields}
          hidden={{ projectId, id: milestone.id }}
          action={updateMilestoneAction}
        />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="تغییر وضعیت مرحله" loading={pending}>
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel>وضعیت مرحله</DropdownMenuLabel>
            {Object.entries(MILESTONE_STATUS_META).map(([value, meta]) => (
              <DropdownMenuItem
                key={value}
                disabled={value === milestone.status}
                onSelect={() => changeStatus(value as keyof typeof MILESTONE_STATUS_META)}
              >
                {meta.label}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onSelect={remove}>
              <Trash2 className="size-4" />
              حذف مرحله
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {error ? <span role="alert" className="text-[10px] text-danger">{error}</span> : null}
    </div>
  );
}
