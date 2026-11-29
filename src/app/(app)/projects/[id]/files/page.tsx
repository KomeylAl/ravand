import type { Metadata } from "next";
import { Download, FileText, Trash2 } from "lucide-react";
import { can, requireOrgContext } from "@/server/auth/context";
import { listProjectFiles } from "@/server/services/files";
import { deleteFileAction } from "@/server/actions/collaboration";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/states";
import { FileUpload } from "@/components/app/file-upload";
import { ActionButton } from "@/components/app/action-button";
import { formatJalali, formatRelative, faNum } from "@/lib/jalali";
import { formatFileSize } from "@/lib/format";
import { isAuthorizationError } from "@/lib/errors";

export const instant = false;

export const metadata: Metadata = { title: "فایل‌های پروژه" };

export default async function ProjectFilesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireOrgContext();
  let files;
  try {
    files = await listProjectFiles(ctx, id);
  } catch (error) {
    if (isAuthorizationError(error)) return null;
    throw error;
  }
  const canDelete = can(ctx, "file.delete");

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[13px] font-semibold">{faNum(files.length)} فایل</h2>
        {can(ctx, "file.upload") ? <FileUpload projectId={id} /> : null}
      </div>

      {files.length === 0 ? (
        <EmptyState
          icon={<FileText />}
          title="فایلی بارگذاری نشده"
          description="قراردادها، طرح‌ها و خروجی‌های پروژه را اینجا با تیم و مشتری به اشتراک بگذارید."
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {files.map((file) => (
            <li key={file.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-surface-3 text-muted">
                <FileText className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <a href={`/api/files/${file.id}`} className="truncate text-[12.5px] font-medium text-foreground hover:text-primary" target="_blank" rel="noreferrer">
                    {file.name}
                  </a>
                  {file.clientVisible ? <Badge tone="info">مشتری</Badge> : null}
                  {file.version > 1 ? <Badge tone="neutral">نسخه {faNum(file.version)}</Badge> : null}
                  {file.task ? <span className="text-[10.5px] text-muted">↳ {file.task.title}</span> : null}
                </div>
                <p className="mt-0.5 text-[10.5px] text-muted">
                  {formatFileSize(file.size)} · {formatJalali(file.createdAt, "medium")} · {formatRelative(file.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Avatar name={file.uploadedBy.name} color={file.uploadedBy.avatarColor} size="xs" />
                <a
                  href={`/api/files/${file.id}`}
                  download
                  className="grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-surface-3 hover:text-foreground"
                  aria-label={`دانلود ${file.name}`}
                >
                  <Download className="size-4" />
                </a>
                {canDelete ? (
                  <ActionButton
                    action={deleteFileAction}
                    id={file.id}
                    variant="ghost"
                    size="icon-sm"
                    iconOnly
                    title="حذف فایل"
                    icon={<Trash2 className="size-4 text-danger" />}
                    confirm={{ title: "حذف فایل", description: "فایل از فهرست حذف می‌شود. این عملیات قابل بازگشت نیست.", confirmLabel: "حذف" }}
                  />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
