import type { Metadata } from "next";
import Link from "next/link";
import { FileText, FolderKanban, ListChecks, Search, Users } from "lucide-react";
import { requireOrgContext } from "@/server/auth/context";
import { globalSearch } from "@/server/services/search";
import { PageHeader } from "@/components/ui/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { formatFileSize } from "@/lib/format";
import { HEALTH_META, TASK_STATUS_META } from "@/lib/labels";

export const instant = false;

export const metadata: Metadata = { title: "جستجو" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const ctx = await requireOrgContext();
  const { q } = await searchParams;
  const query = q?.trim() ?? "";
  const results = await globalSearch(ctx, query);
  const total = results.projects.length + results.tasks.length + results.clients.length + results.people.length + results.files.length;

  return (
    <div className="mx-auto w-full max-w-[1000px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader title="جستجو" description="در پروژه‌ها، تسک‌ها، مشتریان، افراد و فایل‌های سازمان." />

      <form action="/search" className="mb-5 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input
            name="q"
            defaultValue={query}
            autoFocus
            placeholder="حداقل ۲ حرف بنویسید…"
            className="h-10 ps-9"
            aria-label="عبارت جستجو"
          />
        </div>
        <Button type="submit" className="h-10">جستجو</Button>
      </form>

      {query.length < 2 ? (
        <EmptyState compact title="عبارت جستجو را وارد کنید" description="نتایج فقط از داده‌های مجاز همین سازمان نمایش داده می‌شوند." />
      ) : total === 0 ? (
        <EmptyState title={`نتیجه‌ای برای «${query}» یافت نشد`} description="عبارت دیگری را امتحان کنید یا دامنه جستجو را بررسی کنید." />
      ) : (
        <div className="space-y-4">
          <p className="text-[12px] text-muted">{total} نتیجه برای «{query}»</p>

          {results.projects.length > 0 ? (
            <Group title="پروژه‌ها" icon={<FolderKanban className="size-3.5" />}>
              {results.projects.map((project) => (
                <Row key={project.id} href={`/projects/${project.id}`} title={project.name}>
                  <span className="size-2 rounded-full" style={{ backgroundColor: project.color }} />
                  <Badge tone="neutral">{project.key}</Badge>
                  <Badge tone={HEALTH_META[project.health].tone}>{HEALTH_META[project.health].label}</Badge>
                </Row>
              ))}
            </Group>
          ) : null}

          {results.tasks.length > 0 ? (
            <Group title="تسک‌ها" icon={<ListChecks className="size-3.5" />}>
              {results.tasks.map((task) => (
                <Row key={task.id} href={`/tasks/${task.id}`} title={task.title} subtitle={task.project.name}>
                  <Badge tone={TASK_STATUS_META[task.status.category].tone}>{task.status.name}</Badge>
                </Row>
              ))}
            </Group>
          ) : null}

          {results.clients.length > 0 ? (
            <Group title="مشتریان" icon={<Users className="size-3.5" />}>
              {results.clients.map((client) => (
                <Row key={client.id} href={`/clients/${client.id}`} title={client.name} subtitle={client.company ?? undefined} />
              ))}
            </Group>
          ) : null}

          {results.people.length > 0 ? (
            <Group title="افراد" icon={<Users className="size-3.5" />}>
              {results.people.map((person) => (
                <Row key={person.id} href={`/settings/members`} title={person.name} subtitle={person.jobTitle ?? person.email}>
                  <Avatar name={person.name} color={person.avatarColor} size="xs" />
                </Row>
              ))}
            </Group>
          ) : null}

          {results.files.length > 0 ? (
            <Group title="فایل‌ها" icon={<FileText className="size-3.5" />}>
              {results.files.map((file) => (
                <Row key={file.id} href={`/api/files/${file.id}`} title={file.name} subtitle={file.project?.name ?? "بدون پروژه"}>
                  <span className="text-[10.5px] text-muted">{formatFileSize(file.size)}</span>
                </Row>
              ))}
            </Group>
          ) : null}
        </div>
      )}
    </div>
  );
}

function Group({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="text-muted">{icon}</span>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="divide-y divide-border p-0">
        {children}
      </CardContent>
    </Card>
  );
}

function Row({ href, title, subtitle, children }: { href: string; title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 px-5 py-2.5 transition-colors hover:bg-surface-2">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12.5px] font-medium text-foreground">{title}</span>
        {subtitle ? <span className="block truncate text-[10.5px] text-muted">{subtitle}</span> : null}
      </span>
      <span className="flex shrink-0 items-center gap-1.5">{children}</span>
    </Link>
  );
}
