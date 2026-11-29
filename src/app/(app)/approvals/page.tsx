import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Plus } from "lucide-react";
import { requireOrgContext, can } from "@/server/auth/context";
import { listApprovals } from "@/server/services/approvals";
import { listProjects } from "@/server/services/projects";
import { PageHeader } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { DialogForm } from "@/components/app/dialog-form";
import { ApprovalActions } from "@/components/app/approval-actions";
import { requestApprovalAction } from "@/server/actions/approvals";
import { formatJalali, formatRelative, faNum } from "@/lib/jalali";
import { APPROVAL_STATUS_META } from "@/lib/labels";
import { cn } from "@/lib/utils";

export const instant = false;

export const metadata: Metadata = { title: "تأییدها" };

const FILTERS = [
  { key: "all", label: "همه" },
  { key: "PENDING", label: "در انتظار" },
  { key: "APPROVED", label: "تأییدشده" },
  { key: "CHANGES_REQUESTED", label: "نیازمند اصلاح" },
  { key: "CANCELLED", label: "لغوشده" },
];

export default async function ApprovalsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; view?: string }>;
}) {
  const ctx = await requireOrgContext();
  if (!can(ctx, "approval.view")) {
    return <PermissionDenied message="مشاهده تأییدها برای نقش شما فعال نیست." />;
  }
  const params = await searchParams;
  const filter = params.filter ?? "all";
  const view = params.view === "sent" ? "sent" : "inbox";

  const [data, projectsData] = await Promise.all([
    listApprovals(ctx, {
      status: filter === "all" ? undefined : filter,
      view: ctx.isClient ? undefined : view,
    }),
    listProjects(ctx, { pageSize: 60, view: "active" }),
  ]);

  const counts = data.counts;
  const pending = counts.PENDING ?? 0;

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="تأییدها"
        description="درخواست‌های تأیید تحویل‌دادنی‌ها، تغییرات و هزینه‌ها با سابقه کامل."
        meta={pending > 0 ? <Badge tone="warning">{faNum(pending)} در انتظار</Badge> : undefined}
        actions={
          data.canRequest ? (
            <DialogForm
              triggerLabel="درخواست تأیید"
              triggerIcon={<Plus className="size-3.5" />}
              title="ارسال درخواست تأیید"
              description="درخواست برای مشتری پروژه ارسال می‌شود و در پورتال او نمایش داده می‌شود."
              submitLabel="ارسال درخواست"
              fields={[
                {
                  name: "projectId",
                  label: "پروژه",
                  type: "select",
                  required: true,
                  options: projectsData.items.map((p) => ({ value: p.id, label: p.name })),
                },
                {
                  name: "targetType",
                  label: "نوع مورد",
                  type: "select",
                  options: [
                    { value: "MILESTONE", label: "مرحله" },
                    { value: "TASK", label: "تسک" },
                    { value: "FILE", label: "فایل" },
                    { value: "DELIVERABLE", label: "تحویل‌دادنی" },
                    { value: "EXPENSE", label: "هزینه" },
                    { value: "PROJECT", label: "پروژه" },
                  ],
                  defaultValue: "DELIVERABLE",
                },
                { name: "title", label: "عنوان", type: "text", required: true, full: true },
                { name: "description", label: "توضیحات", type: "textarea", full: true },
              ]}
              action={requestApprovalAction}
              wide
            />
          ) : null
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {!ctx.isClient ? (
            <div className="me-2 flex rounded-md border border-border bg-surface p-0.5">
              <Link
                href={`/approvals?view=inbox&filter=${filter}`}
                className={cn(
                  "rounded px-2.5 py-1 text-[11.5px] transition-colors",
                  view === "inbox" ? "bg-primary-soft text-primary-strong" : "text-muted hover:text-foreground",
                )}
              >
                دریافت‌شده
              </Link>
              <Link
                href={`/approvals?view=sent&filter=${filter}`}
                className={cn(
                  "rounded px-2.5 py-1 text-[11.5px] transition-colors",
                  view === "sent" ? "bg-primary-soft text-primary-strong" : "text-muted hover:text-foreground",
                )}
              >
                ارسال‌شده
              </Link>
            </div>
          ) : null}
          {FILTERS.map((item) => (
            <Link
              key={item.key}
              href={`/approvals?view=${view}&filter=${item.key}`}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[11.5px] transition-colors",
                filter === item.key
                  ? "border-primary/30 bg-primary-soft text-primary-strong"
                  : "border-border bg-surface text-muted hover:border-border-strong hover:text-foreground",
              )}
            >
              {item.label}
              {item.key !== "all" && counts[item.key] ? ` (${faNum(counts[item.key])})` : ""}
            </Link>
          ))}
        </div>
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          icon={<BadgeCheck />}
          title="درخواست تأییدی یافت نشد"
          description="با ارسال درخواست تأیید، سابقه تصمیم مشتری در پورتال ثبت می‌شود."
        />
      ) : (
        <ul className="space-y-2.5">
          {data.items.map((approval) => {
            const meta = APPROVAL_STATUS_META[approval.status];
            return (
              <li key={approval.id} className="rounded-lg border border-border bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[13px] font-semibold">{approval.title}</h3>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <Link
                        href={`/projects/${approval.project.id}`}
                        className="text-[11px] text-muted hover:text-primary-strong"
                      >
                        {approval.project.name}
                      </Link>
                    </div>
                    {approval.description ? (
                      <p className="mt-1 text-[12px] leading-6 text-muted">{approval.description}</p>
                    ) : null}
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10.5px] text-muted">
                      <span>درخواست‌دهنده: {approval.requestedBy.name}</span>
                      <span>· {formatRelative(approval.createdAt)}</span>
                      {approval.client ? <span>· مشتری: {approval.client.name}</span> : null}
                    </div>
                    {approval.responseNote ? (
                      <p className="mt-2 rounded-md bg-surface-2 px-2.5 py-1.5 text-[11.5px] text-foreground-soft">
                        پاسخ: {approval.responseNote}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    {approval.respondedBy ? (
                      <span className="flex items-center gap-1.5 text-[10.5px] text-muted">
                        <Avatar name={approval.respondedBy.name} color={approval.respondedBy.avatarColor} size="xs" />
                        {formatJalali(approval.respondedAt, "medium")}
                      </span>
                    ) : null}
                    <ApprovalActions
                      approvalId={approval.id}
                      status={approval.status}
                      canRespond={data.canRespond}
                      canCancel={!ctx.isClient && approval.status === "PENDING" && approval.requestedById === ctx.user.id}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
