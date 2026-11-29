import type { Metadata } from "next";
import { Flag, Plus } from "lucide-react";
import { can, requireOrgContext } from "@/server/auth/context";
import { listProjectMilestones } from "@/server/services/milestones";
import { getProjectOverview } from "@/server/services/projects";
import { createMilestoneAction } from "@/server/actions/milestones";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/states";
import { DialogForm } from "@/components/app/dialog-form";
import { MilestoneActions } from "@/components/app/milestone-actions";
import { formatJalali, faNum, deadlineLabel } from "@/lib/jalali";
import { MILESTONE_STATUS_META } from "@/lib/labels";
import { isAuthorizationError } from "@/lib/errors";

export const instant = false;

export const metadata: Metadata = { title: "مراحل پروژه" };

export default async function ProjectMilestonesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireOrgContext();
  let result;
  try {
    result = await Promise.all([listProjectMilestones(ctx, id), getProjectOverview(ctx, id)]);
  } catch (error) {
    if (isAuthorizationError(error)) return null;
    throw error;
  }
  const [milestones, overview] = result;
  const canEdit = can(ctx, "project.update");
  const owners = overview.project.members.map((member) => ({ id: member.userId, name: member.user.name }));
  const now = new Date();

  const statusOptions = Object.entries(MILESTONE_STATUS_META).map(([value, meta]) => ({ value, label: meta.label }));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[13px] font-semibold">{faNum(milestones.length)} مرحله</h2>
        {canEdit ? (
          <DialogForm
            triggerLabel="مرحله جدید"
            triggerIcon={<Plus className="size-4" />}
            title="ساخت مرحله"
            submitLabel="ساخت مرحله"
            fields={[
              { name: "name", label: "نام مرحله", type: "text", required: true, full: true, placeholder: "تحویل فاز اول" },
              { name: "description", label: "توضیحات", type: "textarea", full: true },
              { name: "dueDate", label: "مهلت", type: "date" },
              { name: "status", label: "وضعیت", type: "select", defaultValue: "PLANNED", options: statusOptions },
              { name: "ownerId", label: "مالک", type: "select", options: owners.map((owner) => ({ value: owner.id, label: owner.name })) },
            ]}
            hidden={{ projectId: id }}
            action={createMilestoneAction}
          />
        ) : null}
      </div>

      {milestones.length === 0 ? (
        <EmptyState
          icon={<Flag />}
          title="مرحله‌ای ثبت نشده"
          description="مراحل، نقاط تحویل اصلی پروژه را مشخص می‌کنند و مبنای زمان‌بندی هستند."
        />
      ) : (
        <div className="space-y-3">
          {milestones.map((milestone) => {
            const meta = MILESTONE_STATUS_META[milestone.status];
            const due = deadlineLabel(milestone.dueDate, now);
            return (
              <div key={milestone.id} className="rounded-lg border border-border bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[13.5px] font-semibold">{milestone.name}</h3>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      {milestone.isOverdue ? <Badge tone="danger">تأخیر</Badge> : null}
                    </div>
                    {milestone.description ? (
                      <p className="mt-1 max-w-2xl text-[12px] leading-6 text-muted">{milestone.description}</p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted">
                      <span className={`tnum ${due.tone === "danger" ? "text-danger" : due.tone === "warning" ? "text-warning" : ""}`}>
                        {milestone.dueDate ? formatJalali(milestone.dueDate, "long") : "بدون مهلت"}
                      </span>
                      <span>· {faNum(milestone.doneCount)} از {faNum(milestone.taskCount)} تسک</span>
                      {milestone.owner ? (
                        <span className="inline-flex items-center gap-1">
                          <Avatar name={milestone.owner.name} color={milestone.owner.avatarColor} size="xs" />
                          {milestone.owner.name}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <MilestoneActions
                    milestone={{
                      id: milestone.id,
                      name: milestone.name,
                      description: milestone.description,
                      status: milestone.status,
                      dueDate: milestone.dueDate,
                      ownerId: milestone.ownerId,
                    }}
                    projectId={id}
                    owners={owners}
                    canEdit={canEdit}
                  />
                </div>
                <div className="mt-3">
                  <Progress value={milestone.progress} tone={milestone.status === "COMPLETED" ? "success" : milestone.isOverdue ? "danger" : "primary"} showValue />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
