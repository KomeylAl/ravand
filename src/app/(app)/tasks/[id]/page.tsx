import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, CheckCircle2, Flag, Layers, Link2, Paperclip, Target, Users } from "lucide-react";
import { requireOrgContext } from "@/server/auth/context";
import { getTaskDetail } from "@/server/services/tasks";
import { listProjectTasks } from "@/server/services/tasks";
import { AppError } from "@/lib/errors";
import { PermissionDenied } from "@/components/ui/states";
import { PageHeader } from "@/components/ui/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { DialogForm } from "@/components/app/dialog-form";
import { ActionButton } from "@/components/app/action-button";
import { CommentThread } from "@/components/app/comment-thread";
import { addDependencyAction, deleteTaskAction, toggleTaskAction, updateTaskAction, createTaskAction } from "@/server/actions/tasks";
import { formatJalali, formatRelative, faNum, deadlineLabel } from "@/lib/jalali";
import { formatMinutes } from "@/lib/format";
import { PRIORITY_META, TASK_STATUS_META } from "@/lib/labels";
import { removeDependencyAction } from "@/server/actions/tasks";

export const instant = false;

export const metadata: Metadata = { title: "جزئیات تسک" };

export default async function TaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireOrgContext();

  let data;
  try {
    data = await getTaskDetail(ctx, id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    if (error instanceof AppError && error.code === "AUTHORIZATION_ERROR") {
      return <PermissionDenied message="شما به این تسک دسترسی ندارید." />;
    }
    throw error;
  }

  const { task, project, statuses, members, milestones, labels, comments } = data;
  const siblingTasks = (await listProjectTasks(ctx, project.id, {})).tasks;
  const statusMeta = TASK_STATUS_META[task.status.category];
  const priorityMeta = PRIORITY_META[task.priority];
  const deadline = deadlineLabel(task.dueDate);

  const editFields = [
    { name: "title", label: "عنوان", type: "text" as const, required: true, defaultValue: task.title, full: true },
    { name: "description", label: "توضیحات", type: "textarea" as const, defaultValue: task.description ?? "", full: true },
    {
      name: "statusId",
      label: "وضعیت",
      type: "select" as const,
      options: statuses.map((s) => ({ value: s.id, label: s.name })),
      defaultValue: task.statusId,
    },
    {
      name: "priority",
      label: "اولویت",
      type: "select" as const,
      options: Object.entries(PRIORITY_META).map(([value, meta]) => ({ value, label: meta.label })),
      defaultValue: task.priority,
    },
    {
      name: "assigneeId",
      label: "مسئول",
      type: "select" as const,
      options: [{ value: "", label: "بدون مسئول" }, ...members.map((m) => ({ value: m.id, label: m.name }))],
      defaultValue: task.assigneeId ?? "",
    },
    {
      name: "milestoneId",
      label: "مرحله",
      type: "select" as const,
      options: [{ value: "", label: "بدون مرحله" }, ...milestones.map((m) => ({ value: m.id, label: m.name }))],
      defaultValue: task.milestoneId ?? "",
    },
    { name: "startDate", label: "تاریخ شروع", type: "date" as const, defaultValue: task.startDate ? task.startDate.toISOString().slice(0, 10) : "" },
    { name: "dueDate", label: "مهلت", type: "date" as const, defaultValue: task.dueDate ? task.dueDate.toISOString().slice(0, 10) : "" },
    { name: "estimateMinutes", label: "برآورد (دقیقه)", type: "number" as const, defaultValue: String(task.estimateMinutes), min: 0 },
    { name: "progress", label: "پیشرفت (٪)", type: "number" as const, defaultValue: String(task.progress), min: 0, max: 100 },
    { name: "clientVisible", label: "نمایش برای مشتری در پورتال", type: "checkbox" as const, defaultValue: task.clientVisible, full: true },
    {
      name: "labelIds",
      label: "برچسب‌ها",
      type: "checkboxes" as const,
      options: labels.map((l) => ({ value: l.id, label: l.name })),
      defaultValue: task.labels.map((l) => l.labelId),
      full: true,
    },
  ];

  const dependencyOptions = siblingTasks
    .filter((t) => t.id !== task.id)
    .slice(0, 200)
    .map((t) => ({ value: t.id, label: t.title }));

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title={task.title}
        breadcrumbs={[
          { label: "پروژه‌ها", href: "/projects" },
          { label: project.name, href: `/projects/${project.id}` },
          { label: "تخته", href: `/projects/${project.id}/board` },
          { label: "تسک" },
        ]}
        meta={
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            <Badge tone={priorityMeta.tone}>اولویت {priorityMeta.label}</Badge>
            {task.clientVisible ? <Badge tone="info">قابل مشاهده مشتری</Badge> : null}
          </div>
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Link href={`/projects/${project.id}`} className="text-primary-strong hover:underline">
              {project.name}
            </Link>
            <span>·</span>
            <span>ساخته‌شده توسط {task.creator.name} {formatRelative(task.createdAt)}</span>
          </span>
        }
        actions={
          <>
            <Link
              href={`/projects/${project.id}/board`}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-[12px] text-foreground-soft transition-colors hover:border-border-strong"
            >
              <ArrowLeft className="size-3.5" />
              بازگشت به تخته
            </Link>
            {data.canEdit ? (
              <DialogForm
                triggerLabel="ویرایش تسک"
                title="ویرایش تسک"
                description="تغییرات پس از ذخیره برای همه اعضا اعمال می‌شود."
                submitLabel="ذخیره تغییرات"
                fields={editFields}
                action={updateTaskAction}
                hidden={{ id: task.id, projectId: project.id, teamId: task.teamId ?? "" }}
                wide
              />
            ) : null}
            {data.canEdit ? <ActionButton action={toggleTaskAction} id={task.id} variant="secondary" icon={<CheckCircle2 className="size-3.5" />}>{task.completedAt ? "بازگشایی" : "تکمیل"}</ActionButton> : null}
            {data.canDelete ? (
              <ActionButton
                action={deleteTaskAction}
                id={task.id}
                variant="ghost"
                confirm={{ title: "حذف تسک", description: "این عمل قابل بازگشت نیست.", confirmLabel: "حذف", tone: "danger" }}
              >
                حذف
              </ActionButton>
            ) : null}
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>توضیحات</CardTitle>
            </CardHeader>
            <CardContent>
              {task.description ? (
                <p className="whitespace-pre-line text-[13px] leading-7 text-foreground-soft">{task.description}</p>
              ) : (
                <p className="text-[12.5px] text-muted">توضیحی ثبت نشده است.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Layers className="size-4 text-muted" />
                زیرکارها ({faNum(task.subtasks.length)})
              </CardTitle>
              {data.canEdit ? (
                <DialogForm
                  triggerLabel="زیرکار جدید"
                  triggerVariant="secondary"
                  title="افزودن زیرکار"
                  submitLabel="ایجاد زیرکار"
                  fields={[
                    { name: "title", label: "عنوان", type: "text", required: true, full: true },
                    { name: "assigneeId", label: "مسئول", type: "select", options: [{ value: "", label: "بدون مسئول" }, ...members.map((m) => ({ value: m.id, label: m.name }))] },
                    { name: "dueDate", label: "مهلت", type: "date" },
                  ]}
                  action={createTaskAction}
                  hidden={{ projectId: project.id, parentTaskId: task.id, priority: "MEDIUM", estimateMinutes: 0, progress: 0, clientVisible: false }}
                />
              ) : null}
            </CardHeader>
            <CardContent>
              {task.subtasks.length === 0 ? (
                <p className="rounded-md border border-dashed border-border px-4 py-5 text-center text-[12.5px] text-muted">
                  زیرکاری ثبت نشده است.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {task.subtasks.map((subtask) => {
                    const subMeta = TASK_STATUS_META[subtask.status.category];
                    return (
                      <li key={subtask.id} className="flex items-center gap-3 py-2.5">
                        <ActionButton
                          action={toggleTaskAction}
                          id={subtask.id}
                          variant="ghost"
                          size="icon-sm"
                          iconOnly
                          icon={<CheckCircle2 className={subtask.status.category === "DONE" ? "size-4 text-success" : "size-4 text-muted"} />}
                          title={subtask.status.category === "DONE" ? "بازگشایی" : "تکمیل"}
                        />
                        <Link href={`/tasks/${subtask.id}`} className="min-w-0 flex-1 truncate text-[13px] text-foreground hover:text-primary-strong">
                          {subtask.title}
                        </Link>
                        <Badge tone={subMeta.tone}>{subMeta.label}</Badge>
                        {subtask.assignee ? <Avatar name={subtask.assignee.name} color={subtask.assignee.avatarColor} size="xs" /> : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Link2 className="size-4 text-muted" />
                وابستگی‌ها
              </CardTitle>
              {data.canEdit ? (
                <DialogForm
                  triggerLabel="افزودن وابستگی"
                  triggerVariant="secondary"
                  title="افزودن وابستگی"
                  description="این تسک پس از اتمام تسک انتخاب‌شده قابل انجام خواهد بود."
                  submitLabel="افزودن"
                  fields={[
                    {
                      name: "toTaskId",
                      label: "تسک وابسته",
                      type: "select",
                      options: dependencyOptions,
                      required: true,
                      full: true,
                    },
                  ]}
                  action={addDependencyAction}
                  hidden={{ fromTaskId: task.id, type: "FINISH_TO_START" }}
                />
              ) : null}
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-muted">پیش‌نیاز این تسک</p>
                {task.dependenciesTo.length === 0 ? (
                  <p className="text-[12.5px] text-muted">وابستگی‌ای تعریف نشده است.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {task.dependenciesTo.map((dep) => (
                      <li key={dep.id} className="flex items-center gap-2 rounded-md border border-border bg-surface-2 px-2.5 py-1.5">
                        <Link href={`/tasks/${dep.fromTask.id}`} className="min-w-0 flex-1 truncate text-[12.5px] hover:text-primary-strong">
                          {dep.fromTask.title}
                        </Link>
                        <Badge tone={TASK_STATUS_META[dep.fromTask.status.category].tone}>
                          {TASK_STATUS_META[dep.fromTask.status.category].label}
                        </Badge>
                        {data.canEdit ? (
                          <ActionButton action={removeDependencyAction} id={dep.id} variant="ghost" size="icon-sm" iconOnly icon={<span className="text-xs">✕</span>} title="حذف وابستگی" />
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-muted">تسک‌هایی که به این تسک وابسته‌اند</p>
                {task.dependenciesFrom.length === 0 ? (
                  <p className="text-[12.5px] text-muted">تسکی به این مورد وابسته نیست.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {task.dependenciesFrom.map((dep) => (
                      <li key={dep.id} className="flex items-center gap-2 rounded-md border border-border bg-surface-2 px-2.5 py-1.5">
                        <Link href={`/tasks/${dep.toTask.id}`} className="min-w-0 flex-1 truncate text-[12.5px] hover:text-primary-strong">
                          {dep.toTask.title}
                        </Link>
                        <Badge tone={TASK_STATUS_META[dep.toTask.status.category].tone}>
                          {TASK_STATUS_META[dep.toTask.status.category].label}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>دیدگاه‌ها ({faNum(comments.length)})</CardTitle>
            </CardHeader>
            <CardContent>
              <CommentThread
                entity="task"
                entityId={task.id}
                comments={comments}
                currentUserId={ctx.user.id}
                canComment={!data.isClient || true}
              />
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>جزئیات</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-[12.5px]">
              <DetailRow icon={<Users className="size-3.5" />} label="مسئول">
                {task.assignee ? (
                  <span className="flex items-center gap-2">
                    <Avatar name={task.assignee.name} color={task.assignee.avatarColor} size="xs" />
                    <span>{task.assignee.name}</span>
                  </span>
                ) : (
                  <span className="text-muted">بدون مسئول</span>
                )}
              </DetailRow>
              <DetailRow icon={<Target className="size-3.5" />} label="مرحله">
                {task.milestone ? <span>{task.milestone.name}</span> : <span className="text-muted">—</span>}
              </DetailRow>
              <DetailRow icon={<CalendarClock className="size-3.5" />} label="مهلت">
                {task.dueDate ? (
                  <span className={deadline?.tone === "danger" ? "text-danger" : deadline?.tone === "warning" ? "text-warning" : ""}>
                    {formatJalali(task.dueDate, "medium")}
                    {deadline ? <span className="ms-1 text-[11px] text-muted">({deadline.text})</span> : null}
                  </span>
                ) : (
                  <span className="text-muted">تعیین نشده</span>
                )}
              </DetailRow>
              <DetailRow icon={<Flag className="size-3.5" />} label="برآورد">
                {formatMinutes(task.estimateMinutes)}
              </DetailRow>
              <DetailRow icon={<Paperclip className="size-3.5" />} label="فایل‌ها و دیدگاه‌ها">
                {faNum(task._count.files)} فایل · {faNum(task._count.comments)} دیدگاه
              </DetailRow>
              {task.parentTask ? (
                <DetailRow icon={<Layers className="size-3.5" />} label="کار مادر">
                  <Link href={`/tasks/${task.parentTask.id}`} className="text-primary-strong hover:underline">
                    {task.parentTask.title}
                  </Link>
                </DetailRow>
              ) : null}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[11px] text-muted">پیشرفت</span>
                  <span className="tnum text-[11px] font-medium">{faNum(task.progress)}٪</span>
                </div>
                <Progress value={task.progress} />
              </div>
            </CardContent>
          </Card>

          {task.labels.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>برچسب‌ها</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {task.labels.map(({ label }) => (
                  <span
                    key={label.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-[11.5px]"
                    style={{ backgroundColor: `${label.color}18` }}
                  >
                    <span className="size-2 rounded-full" style={{ backgroundColor: label.color }} />
                    {label.name}
                  </span>
                ))}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>ناظران</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {task.watchers.length === 0 ? (
                <p className="text-[12px] text-muted">ناظری ثبت نشده است.</p>
              ) : (
                task.watchers.map((watcher) => (
                  <span key={watcher.user.id} className="flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-[11.5px]">
                    <Avatar name={watcher.user.name} color={watcher.user.avatarColor} size="xs" />
                    {watcher.user.name}
                  </span>
                ))
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function DetailRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 text-muted">{icon}</span>
      <span className="w-24 shrink-0 text-muted">{label}</span>
      <span className="min-w-0 flex-1 text-foreground-soft">{children}</span>
    </div>
  );
}
