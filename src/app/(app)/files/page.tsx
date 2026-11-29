import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText, Search, Trash2 } from "lucide-react";
import { requireOrgContext } from "@/server/auth/context";
import { listAllFiles } from "@/server/services/files";
import { listProjects } from "@/server/services/projects";
import { PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { ActionButton } from "@/components/app/action-button";
import { deleteFileAction } from "@/server/actions/collaboration";
import { formatFileSize } from "@/lib/format";
import { formatRelative } from "@/lib/jalali";

export const instant = false;

export const metadata: Metadata = { title: "فایل‌ها" };

export default async function FilesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; project?: string }>;
}) {
  const ctx = await requireOrgContext();
  const params = await searchParams;
  const [files, projectsData] = await Promise.all([
    listAllFiles(ctx, { search: params.q?.trim() || undefined, projectId: params.project || undefined }),
    listProjects(ctx, { pageSize: 60, view: "all" }),
  ]);

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="فایل‌ها"
        description="فایل‌های پروژه‌ها، تسک‌ها و تحویل‌دادنی‌ها. برای بارگذاری فایل جدید به صفحه فایل‌های پروژه بروید."
      />

      <form action="/files" className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
          <Input name="q" defaultValue={params.q ?? ""} placeholder="جستجوی نام فایل…" className="ps-8" />
        </div>
        <select
          name="project"
          defaultValue={params.project ?? ""}
          className="h-9.5 rounded-md border border-border-strong bg-surface px-2 text-[12.5px] text-foreground shadow-xs focus:border-primary focus:outline-none"
        >
          <option value="">همه پروژه‌ها</option>
          {projectsData.items.map((project) => (
            <option key={project.id} value={project.id}>{project.name}</option>
          ))}
        </select>
        <Button type="submit" variant="secondary">اعمال</Button>
        {params.q || params.project ? (
          <Button asChild variant="ghost"><Link href="/files">پاک کردن</Link></Button>
        ) : null}
      </form>

      {files.length === 0 ? (
        <EmptyState
          icon={<FileText />}
          title="فایلی یافت نشد"
          description="از صفحه فایل‌های هر پروژه می‌توانید فایل بارگذاری کنید."
        />
      ) : (
        <Card className="divide-y divide-border">
          {files.map((file) => (
            <div key={file.id} className="flex flex-wrap items-center gap-3 p-3.5">
              <span className="grid size-9 place-items-center rounded-md bg-surface-3 text-muted">
                <FileText className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <a href={`/api/files/${file.id}`} className="truncate text-[12.5px] font-medium hover:text-primary-strong">
                    {file.name}
                  </a>
                  {file.clientVisible ? <Badge tone="info">پورتال</Badge> : null}
                  {file.version > 1 ? <Badge tone="neutral">نسخه {file.version}</Badge> : null}
                </div>
                <p className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-muted">
                  <span>{formatFileSize(file.size)}</span>
                  <span>·</span>
                  {file.project ? (
                    <Link href={`/projects/${file.project.id}/files`} className="hover:text-primary-strong">{file.project.name}</Link>
                  ) : (
                    "بدون پروژه"
                  )}
                  <span>·</span>
                  <span>{formatRelative(file.createdAt)}</span>
                </p>
              </div>
              <span className="flex items-center gap-1.5">
                <Avatar name={file.uploadedBy.name} color={file.uploadedBy.avatarColor} size="xs" />
                <Button asChild variant="ghost" size="sm">
                  <a href={`/api/files/${file.id}`} download>
                    <Download className="size-3.5" />
                    دانلود
                  </a>
                </Button>
                <ActionButton
                  action={deleteFileAction}
                  id={file.id}
                  variant="ghost"
                  size="icon-sm"
                  iconOnly
                  icon={<Trash2 className="size-3.5" />}
                  title="حذف فایل"
                  confirm={{ title: "حذف فایل", description: "فایل از فهرست حذف می‌شود.", confirmLabel: "حذف", tone: "danger" }}
                />
              </span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
