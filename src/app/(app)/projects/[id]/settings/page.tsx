import type { Metadata } from "next";
import { Archive, Pencil, Trash2 } from "lucide-react";
import { can, requireOrgContext } from "@/server/auth/context";
import { getProjectFormOptions, getProjectOverview } from "@/server/services/projects";
import { archiveProjectAction, deleteProjectAction, updateProjectAction } from "@/server/actions/projects";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DialogForm } from "@/components/app/dialog-form";
import { ActionButton } from "@/components/app/action-button";
import { PRIORITY_META, PROJECT_STATUS_META } from "@/lib/labels";
import type { HealthSignal } from "@/modules/projects/health";
import { isAuthorizationError } from "@/lib/errors";

export const instant = false;

export const metadata: Metadata = { title: "تنظیمات پروژه" };

export default async function ProjectSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireOrgContext();
  let result;
  try {
    result = await Promise.all([getProjectOverview(ctx, id), getProjectFormOptions(ctx)]);
  } catch (error) {
    if (isAuthorizationError(error)) return null;
    throw error;
  }
  const [overview, options] = result;
  const { project } = overview;
  const canDelete = can(ctx, "project.delete");
  const canArchive = can(ctx, "project.archive");
  const canFinance = can(ctx, "finance.view");
  const signals = (Array.isArray(project.healthSignals) ? project.healthSignals : []) as unknown as HealthSignal[];

  return (
    <div className="max-w-3xl space-y-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>مشخصات پروژه</CardTitle>
          <DialogForm
            triggerLabel="ویرایش پروژه"
            triggerVariant="secondary"
            triggerIcon={<Pencil className="size-4" />}
            title="ویرایش پروژه"
            submitLabel="ذخیره تغییرات"
            action={updateProjectAction}
            wide
            hidden={{ id: project.id, knownMemberIds: project.members.map((member) => member.userId) }}
            fields={[
              { name: "name", label: "نام پروژه", type: "text", required: true, defaultValue: project.name },
              { name: "key", label: "کلید", type: "text", defaultValue: project.key, disabled: true, hint: "کلید پس از ساخت قابل تغییر نیست." },
              { name: "description", label: "توضیحات", type: "textarea", full: true, defaultValue: project.description ?? "" },
              {
                name: "status",
                label: "وضعیت",
                type: "select",
                defaultValue: project.status,
                options: Object.entries(PROJECT_STATUS_META).map(([value, meta]) => ({ value, label: meta.label })),
              },
              {
                name: "priority",
                label: "اولویت",
                type: "select",
                defaultValue: project.priority,
                options: Object.entries(PRIORITY_META).map(([value, meta]) => ({ value, label: meta.label })),
              },
              { name: "color", label: "رنگ", type: "color", defaultValue: project.color },
              {
                name: "visibility",
                label: "سطح دسترسی",
                type: "select",
                defaultValue: project.visibility,
                options: [
                  { value: "ORGANIZATION", label: "همه اعضای سازمان" },
                  { value: "RESTRICTED", label: "فقط اعضای پروژه" },
                ],
              },
              {
                name: "clientId",
                label: "مشتری",
                type: "select",
                defaultValue: project.clientId ?? "",
                options: options.clients.map((client) => ({ value: client.id, label: client.name })),
              },
              {
                name: "teamId",
                label: "تیم",
                type: "select",
                defaultValue: project.teamId ?? "",
                options: options.teams.map((team) => ({ value: team.id, label: team.name })),
              },
              {
                name: "managerId",
                label: "مدیر پروژه",
                type: "select",
                defaultValue: project.managerId ?? "",
                options: options.members.map((member) => ({ value: member.id, label: member.name })),
              },
              { name: "startDate", label: "تاریخ شروع", type: "date", defaultValue: project.startDate ? project.startDate.toISOString().slice(0, 10) : "" },
              { name: "dueDate", label: "مهلت پایان", type: "date", defaultValue: project.dueDate ? project.dueDate.toISOString().slice(0, 10) : "" },
              ...(canFinance
                ? ([
                    { name: "contractValue", label: "ارزش قرارداد", type: "number", min: 0, defaultValue: project.contractValue ? String(project.contractValue) : "" },
                    { name: "plannedCost", label: "هزینه برنامه‌ریزی‌شده", type: "number", min: 0, defaultValue: project.plannedCost ? String(project.plannedCost) : "" },
                  ] satisfies Parameters<typeof DialogForm>[0]["fields"])
                : []),
              {
                name: "memberIds",
                label: "اعضای پروژه",
                type: "checkboxes",
                full: true,
                defaultValue: project.members.map((member) => member.userId),
                options: options.members.map((member) => ({ value: member.id, label: member.name })),
              },
            ]}
          />
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-[12px] sm:grid-cols-2">
            <div className="rounded-md bg-surface-2 p-2.5">
              <dt className="text-muted">مدیر پروژه</dt>
              <dd className="mt-0.5 font-medium">{project.manager?.name ?? "تعیین نشده"}</dd>
            </div>
            <div className="rounded-md bg-surface-2 p-2.5">
              <dt className="text-muted">مالک</dt>
              <dd className="mt-0.5 font-medium">{project.owner.name}</dd>
            </div>
            <div className="rounded-md bg-surface-2 p-2.5">
              <dt className="text-muted">مشتری</dt>
              <dd className="mt-0.5 font-medium">{project.client?.name ?? "—"}</dd>
            </div>
            <div className="rounded-md bg-surface-2 p-2.5">
              <dt className="text-muted">تیم</dt>
              <dd className="mt-0.5 font-medium">{project.team?.name ?? "—"}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {signals.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>سیگنال‌های سلامت</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-[12px]">
              {signals.map((signal, index) => (
                <li key={`${signal.id}-${index}`} className="flex items-start justify-between gap-2 rounded-md bg-surface-2 px-2.5 py-2">
                  <span>{signal.title}</span>
                  <span className="shrink-0 text-[10px] text-muted">{severityLabel(signal.severity)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <Card className="border-danger/25">
        <CardHeader>
          <CardTitle className="text-danger">منطقه حساس</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          {canArchive ? (
            <ActionButton
              action={archiveProjectAction.bind(null, project.id, project.status !== "ARCHIVED")}
              id={project.id}
              variant="secondary"
              icon={<Archive className="size-4" />}
              confirm={{
                title: project.status === "ARCHIVED" ? "خروج از بایگانی" : "بایگانی پروژه",
                description:
                  project.status === "ARCHIVED"
                    ? "پروژه دوباره در فهرست پروژه‌های فعال نمایش داده می‌شود."
                    : "پروژه از فهرست فعال حذف می‌شود اما داده‌ها حفظ می‌شوند.",
                confirmLabel: project.status === "ARCHIVED" ? "خروج از بایگانی" : "بایگانی",
                tone: "primary",
              }}
            >
              {project.status === "ARCHIVED" ? "خروج از بایگانی" : "بایگانی پروژه"}
            </ActionButton>
          ) : null}
          {canDelete ? (
            <ActionButton
              action={deleteProjectAction}
              id={project.id}
              variant="danger"
              icon={<Trash2 className="size-4" />}
              confirm={{
                title: "حذف کامل پروژه",
                description: "تمام تسک‌ها، فایل‌ها، مراحل و داده‌های مالی این پروژه حذف می‌شوند. این عملیات بازگشت‌پذیر نیست.",
                confirmLabel: "حذف نهایی",
              }}
            >
              حذف پروژه
            </ActionButton>
          ) : null}
          <p className="text-[11px] text-muted">برای حفظ سوابق، بایگانی را به حذف ترجیح دهید.</p>
        </CardContent>
      </Card>
    </div>
  );
}

function severityLabel(severity: string) {
  const map: Record<string, string> = { HIGH: "شدت بالا", MEDIUM: "شدت متوسط", LOW: "شدت کم", CRITICAL: "بحرانی" };
  return map[severity] ?? severity;
}
