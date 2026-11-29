import type { Metadata } from "next";
import { BadgeCheck, Plus } from "lucide-react";
import { requireOrgContext } from "@/server/auth/context";
import { getProjectApprovals } from "@/server/services/approvals";
import { getProjectOverview } from "@/server/services/projects";
import { requestApprovalAction } from "@/server/actions/approvals";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/states";
import { DialogForm } from "@/components/app/dialog-form";
import { ApprovalActions } from "@/components/app/approval-actions";
import { formatJalali, formatRelative, faNum } from "@/lib/jalali";
import { APPROVAL_STATUS_META } from "@/lib/labels";
import { isAuthorizationError } from "@/lib/errors";

export const instant = false;

export const metadata: Metadata = { title: "تأییدهای پروژه" };

export default async function ProjectApprovalsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireOrgContext();
  let result;
  try {
    result = await Promise.all([getProjectApprovals(ctx, id), getProjectOverview(ctx, id)]);
  } catch (error) {
    if (isAuthorizationError(error)) return null;
    throw error;
  }
  const [approvals, overview] = result;
  const canRequest = ctx.isClient ? false : true;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[13px] font-semibold">{faNum(approvals.length)} درخواست</h2>
          <p className="mt-0.5 text-[11px] text-muted">
            {overview.project.client ? `مشتری: ${overview.project.client.name}` : "برای ارسال درخواست تأیید، مشتری پروژه را در تنظیمات مشخص کنید."}
          </p>
        </div>
        {canRequest ? (
          <DialogForm
            triggerLabel="درخواست تأیید"
            triggerIcon={<Plus className="size-4" />}
            title="درخواست تأیید از مشتری"
            description="درخواست برای مشتری پروژه ارسال می‌شود و در پورتال او نمایش داده خواهد شد."
            submitLabel="ارسال درخواست"
            fields={[
              { name: "title", label: "عنوان", type: "text", required: true, full: true, placeholder: "تأیید طرح صفحه اصلی" },
              { name: "description", label: "توضیحات", type: "textarea", full: true },
              {
                name: "targetType",
                label: "نوع مورد",
                type: "select",
                defaultValue: "DELIVERABLE",
                options: [
                  { value: "DELIVERABLE", label: "خروجی / تحویل‌دادنی" },
                  { value: "MILESTONE", label: "مرحله" },
                  { value: "TASK", label: "تسک" },
                  { value: "FILE", label: "فایل" },
                  { value: "EXPENSE", label: "هزینه" },
                  { value: "PROJECT", label: "کل پروژه" },
                ],
              },
            ]}
            hidden={{ projectId: id }}
            action={requestApprovalAction}
          />
        ) : null}
      </div>

      {approvals.length === 0 ? (
        <EmptyState
          icon={<BadgeCheck />}
          title="درخواست تأییدی ثبت نشده"
          description="تحویل‌دادنی‌ها را برای تأیید رسمی به مشتری ارسال کنید تا سابقه تصمیم‌ها ثبت شود."
        />
      ) : (
        <ul className="space-y-2.5">
          {approvals.map((approval) => {
            const meta = APPROVAL_STATUS_META[approval.status];
            return (
              <li key={approval.id} className="rounded-lg border border-border bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[13px] font-semibold">{approval.title}</h3>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>
                    {approval.description ? (
                      <p className="mt-1 text-[12px] leading-6 text-muted">{approval.description}</p>
                    ) : null}
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10.5px] text-muted">
                      <span>درخواست‌دهنده: {approval.requestedBy.name}</span>
                      <span>· {formatRelative(approval.createdAt)}</span>
                      {approval.client ? <span>· {approval.client.name}</span> : null}
                    </div>
                    {approval.responseNote ? (
                      <p className="mt-2 rounded-md bg-surface-2 px-2.5 py-1.5 text-[11.5px] text-foreground-soft">
                        پاسخ مشتری: {approval.responseNote}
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
                      canRespond={ctx.isClient}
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
