import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LayoutGrid } from "lucide-react";
import { can, requireOrgContext } from "@/server/auth/context";
import { getProjectOverview } from "@/server/services/projects";
import { PageHeader } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProjectTabs } from "@/components/app/project-tabs";
import { HEALTH_META, PROJECT_STATUS_META } from "@/lib/labels";
import { AppError } from "@/lib/errors";
import { PermissionDenied } from "@/components/ui/states";

export const metadata: Metadata = { title: "پروژه" };

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireOrgContext();
  let overview;
  try {
    overview = await getProjectOverview(ctx, id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    if (error instanceof AppError && error.code === "AUTHORIZATION_ERROR") {
      return <PermissionDenied message="شما به این پروژه دسترسی ندارید. در صورت نیاز از مدیر پروژه بخواهید شما را به آن اضافه کند." />;
    }
    throw error;
  }
  const { project } = overview;
  const status = PROJECT_STATUS_META[project.status];
  const health = HEALTH_META[project.health];

  const tabs = [
    { href: "", label: "نمای کلی" },
    { href: "/board", label: "برد کانبان" },
    { href: "/list", label: "فهرست تسک‌ها" },
    { href: "/milestones", label: "مراحل" },
    { href: "/timeline", label: "زمان‌بندی" },
    ...(can(ctx, "file.view") ? [{ href: "/files", label: "فایل‌ها" }] : []),
    ...(can(ctx, "approval.view") ? [{ href: "/approvals", label: "تأییدها" }] : []),
    ...(can(ctx, "finance.view") ? [{ href: "/finance", label: "مالی" }] : []),
    ...(can(ctx, "project.update") ? [{ href: "/settings", label: "تنظیمات" }] : []),
  ];

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        breadcrumbs={[{ label: "پروژه‌ها", href: "/projects" }, { label: project.name }]}
        title={project.name}
        meta={
          <>
            <Badge tone={status.tone}>{status.label}</Badge>
            <Badge tone={health.tone}>{health.label}</Badge>
            <span className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[10.5px] text-muted">{project.key}</span>
          </>
        }
        description={project.description ?? "بدون توضیحات"}
        actions={
          <Button asChild size="sm">
            <Link href={`/projects/${project.id}/board`}>
              <LayoutGrid className="size-4" />
              برد پروژه
            </Link>
          </Button>
        }
      />
      <ProjectTabs projectId={project.id} tabs={tabs} />
      <div className="pt-5">{children}</div>
    </div>
  );
}
