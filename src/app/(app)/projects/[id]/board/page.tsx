import type { Metadata } from "next";
import Link from "next/link";
import { requireOrgContext } from "@/server/auth/context";
import { getProjectBoard } from "@/server/services/tasks";
import { KanbanBoard } from "@/components/app/kanban-board";
import { Badge } from "@/components/ui/badge";
import { faNum } from "@/lib/jalali";
import { isAuthorizationError } from "@/lib/errors";

export const instant = false;

export const metadata: Metadata = { title: "برد کانبان" };

export default async function ProjectBoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ new?: string }>;
}) {
  const { id } = await params;
  const { new: isNew } = await searchParams;
  const ctx = await requireOrgContext();
  let board;
  try {
    board = await getProjectBoard(ctx, id);
  } catch (error) {
    if (isAuthorizationError(error)) return null;
    throw error;
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11.5px] text-muted">
          <Badge tone="neutral">{faNum(board.counts.total)} تسک</Badge>
          <Badge tone={board.counts.overdue ? "danger" : "success"}>{faNum(board.counts.overdue)} معوق</Badge>
          <Badge tone="info">{faNum(board.counts.done)} انجام‌شده</Badge>
        </div>
        <Link href={`/projects/${id}/list`} className="text-[11.5px] text-primary hover:underline">
          نمای فهرست
        </Link>
      </div>
      <KanbanBoard
        projectId={board.project.id}
        columns={board.columns}
        members={board.members}
        milestones={board.milestones.map((m) => ({ id: m.id, name: m.name }))}
        labels={board.labels.map((l) => ({ id: l.id, name: l.name, color: l.color }))}
        canEdit={board.canEdit}
        canDrag={board.canDrag}
        autoOpenNew={isNew === "1"}
        autoOpenCloseHref={`/projects/${id}/board`}
      />
      <p className="mt-3 text-[10.5px] text-muted">
        برای جابه‌جایی، کارت را بکشید و در ستون مقصد رها کنید. با منوی کارت نیز می‌توانید به‌صورت دسترس‌پذیر وضعیت را تغییر دهید.
      </p>
    </div>
  );
}
