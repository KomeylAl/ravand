"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, GripVertical, MessageSquare, Paperclip, Plus } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DialogForm, type FormFieldDef } from "@/components/app/dialog-form";
import { createTaskAction, moveTaskAction } from "@/server/actions/tasks";
import { cn } from "@/lib/utils";
import { formatJalali, faNum } from "@/lib/jalali";
import { PRIORITY_META, type TASK_STATUS_META } from "@/lib/labels";

type BoardTask = {
  id: string;
  title: string;
  statusId: string;
  priority: keyof typeof PRIORITY_META;
  dueDate: Date | null;
  isOverdue: boolean;
  assignee: { id: string; name: string; avatarColor: string } | null;
  labels: { label: { id: string; name: string; color: string } }[];
  _count: { comments: number; subtasks: number; files: number };
};

type BoardColumn = {
  status: { id: string; name: string; color: string; category: keyof typeof TASK_STATUS_META };
  tasks: BoardTask[];
};

export function KanbanBoard({
  projectId,
  columns,
  members,
  milestones,
  labels,
  canEdit,
  canDrag,
  autoOpenNew,
  autoOpenCloseHref,
}: {
  projectId: string;
  columns: BoardColumn[];
  members: { id: string; name: string; avatarColor: string }[];
  milestones: { id: string; name: string }[];
  labels: { id: string; name: string; color: string }[];
  canEdit: boolean;
  canDrag: boolean;
  autoOpenNew?: boolean;
  autoOpenCloseHref?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [dragging, setDragging] = React.useState<string | null>(null);
  const [overColumn, setOverColumn] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const move = (taskId: string, statusId: string) => {
    if (!canDrag) return;
    startTransition(async () => {
      setError(null);
      const result = await moveTaskAction({ taskId, statusId, beforeTaskId: null });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  const createFields: FormFieldDef[] = [
    { name: "title", label: "عنوان تسک", type: "text", required: true, full: true, placeholder: "مثلاً طراحی صفحه اصلی" },
    { name: "description", label: "توضیحات", type: "textarea", full: true },
    {
      name: "statusId",
      label: "وضعیت",
      type: "select",
      options: columns.map((column) => ({ value: column.status.id, label: column.status.name })),
      defaultValue: columns[0]?.status.id,
    },
    {
      name: "priority",
      label: "اولویت",
      type: "select",
      defaultValue: "MEDIUM",
      options: Object.entries(PRIORITY_META).map(([value, meta]) => ({ value, label: meta.label })),
    },
    {
      name: "assigneeId",
      label: "مسئول",
      type: "select",
      options: members.map((member) => ({ value: member.id, label: member.name })),
    },
    {
      name: "milestoneId",
      label: "مرحله",
      type: "select",
      options: milestones.map((milestone) => ({ value: milestone.id, label: milestone.name })),
    },
    { name: "dueDate", label: "مهلت", type: "date" },
    { name: "estimateMinutes", label: "برآورد (دقیقه)", type: "number", min: 0, defaultValue: "60" },
    {
      name: "labelIds",
      label: "برچسب‌ها",
      type: "checkboxes",
      full: true,
      options: labels.map((label) => ({ value: label.id, label: label.name })),
    },
    { name: "clientVisible", label: "قابل مشاهده برای مشتری", type: "checkbox", full: true, placeholder: "این تسک در پورتال مشتری نمایش داده شود" },
  ];

  return (
    <div>
      {error ? (
        <div role="alert" className="mb-3 rounded-md border border-danger/25 bg-danger-soft px-3 py-2 text-[12.5px] text-danger">
          {error}
        </div>
      ) : null}
      <div className="scrollbar-thin flex items-start gap-3 overflow-x-auto pb-3">
        {columns.map((column) => {
          return (
            <section
              key={column.status.id}
              className={cn(
                "flex w-[280px] shrink-0 flex-col rounded-lg border border-border bg-surface-2/60 sm:w-[300px]",
                overColumn === column.status.id && "border-primary/60 bg-primary-soft/30",
              )}
              onDragOver={(event) => {
                if (!canDrag) return;
                event.preventDefault();
                setOverColumn(column.status.id);
              }}
              onDragLeave={() => setOverColumn((current) => (current === column.status.id ? null : current))}
              onDrop={(event) => {
                event.preventDefault();
                setOverColumn(null);
                const taskId = event.dataTransfer.getData("text/plain") || dragging;
                if (taskId) move(taskId, column.status.id);
                setDragging(null);
              }}
              aria-label={`ستون ${column.status.name}`}
            >
              <header className="flex items-center justify-between gap-2 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full" style={{ backgroundColor: column.status.color }} aria-hidden />
                  <h2 className="text-[12.5px] font-semibold text-foreground">{column.status.name}</h2>
                  <span className="tnum rounded-full bg-surface-3 px-1.5 text-[10px] text-muted">
                    {faNum(column.tasks.length)}
                  </span>
                </div>
                {canEdit ? (
                  <DialogForm
                    key={autoOpenNew ? "auto-open" : "idle"}
                    triggerLabel={<Plus className="size-4" />}
                    triggerVariant="ghost"
                    triggerSize="icon-sm"
                    title={`تسک جدید در «${column.status.name}»`}
                    submitLabel="افزودن تسک"
                    fields={createFields}
                    hidden={{ projectId, statusId: column.status.id }}
                    action={createTaskAction}
                    autoOpen={autoOpenNew && column === columns[0]}
                    autoOpenCloseHref={autoOpenCloseHref}
                  />
                ) : null}
              </header>
              <div className="scrollbar-thin flex max-h-[calc(100dvh-320px)] min-h-24 flex-col gap-2 overflow-y-auto p-2 pt-0">
                {column.tasks.length === 0 ? (
                  <div className="grid min-h-20 place-items-center rounded-md border border-dashed border-border-strong/60 text-[11px] text-muted">
                    {canDrag ? "تسک را اینجا رها کنید" : "خالی"}
                  </div>
                ) : (
                  column.tasks.map((task) => (
                    <article
                      key={task.id}
                      draggable={canDrag && !pending}
                      onDragStart={(event) => {
                        setDragging(task.id);
                        event.dataTransfer.setData("text/plain", task.id);
                        event.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => setDragging(null)}
                      className={cn(
                        "group rounded-md border border-border bg-surface p-2.5 shadow-xs transition-all",
                        canDrag && "cursor-grab active:cursor-grabbing",
                        dragging === task.id && "opacity-50",
                      )}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <Link href={`/tasks/${task.id}`} className="line-clamp-3 flex-1 text-[12.5px] font-medium leading-5 text-foreground hover:text-primary">
                          {task.title}
                        </Link>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              className="rounded p-0.5 text-muted opacity-0 transition-opacity hover:bg-surface-3 group-hover:opacity-100"
                              aria-label="عملیات تسک"
                            >
                              <GripVertical className="size-3.5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuLabel>انتقال به ستون</DropdownMenuLabel>
                            {columns.map((target) => (
                              <DropdownMenuItem
                                key={target.status.id}
                                disabled={target.status.id === column.status.id || !canDrag}
                                onSelect={() => move(task.id, target.status.id)}
                              >
                                <span className="size-2 rounded-full" style={{ backgroundColor: target.status.color }} />
                                {target.status.name}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>

                      {task.labels.length > 0 ? (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {task.labels.slice(0, 3).map(({ label }) => (
                            <span key={label.id} className="inline-flex items-center gap-1 rounded-full bg-surface-3 px-1.5 py-0.5 text-[9.5px] text-foreground-soft">
                              <span className="size-1.5 rounded-full" style={{ backgroundColor: label.color }} />
                              {label.name}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[10px] text-muted">
                          <Badge tone={PRIORITY_META[task.priority].tone}>{PRIORITY_META[task.priority].label}</Badge>
                          {task.dueDate ? (
                            <span className={cn("inline-flex items-center gap-0.5", task.isOverdue && "text-danger")}>
                              <CalendarDays className="size-3" />
                              {formatJalali(task.dueDate, "short")}
                            </span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-muted">
                          {task._count.comments > 0 ? (
                            <span className="inline-flex items-center gap-0.5">
                              <MessageSquare className="size-3" />
                              {faNum(task._count.comments)}
                            </span>
                          ) : null}
                          {task._count.files > 0 ? (
                            <span className="inline-flex items-center gap-0.5">
                              <Paperclip className="size-3" />
                              {faNum(task._count.files)}
                            </span>
                          ) : null}
                          {task.assignee ? <Avatar name={task.assignee.name} color={task.assignee.avatarColor} size="xs" /> : null}
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </div>
              <footer className="border-t border-border/70 px-3 py-1.5 text-[10px] text-muted">
                {faNum(column.tasks.length)} تسک در این ستون
              </footer>
            </section>
          );
        })}
      </div>
    </div>
  );
}
