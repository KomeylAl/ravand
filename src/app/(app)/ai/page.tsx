import type { Metadata } from "next";
import { Brain, Coins, MessageSquare, Sparkles } from "lucide-react";
import { can, requireOrgContext } from "@/server/auth/context";
import { getAiOverview, getConversation } from "@/server/services/ai";
import { listProjects } from "@/server/services/projects";
import { PageHeader, StatCard } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { AiWorkspace } from "@/components/app/ai-workspace";
import { formatNumber } from "@/lib/format";
import { formatRelative } from "@/lib/jalali";
import { faNum } from "@/lib/jalali";

export const instant = false;

export const metadata: Metadata = { title: "دستیار هوشمند" };

export default async function AiPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const ctx = await requireOrgContext();
  if (!can(ctx, "ai.use")) {
    return <PermissionDenied message="دستیار هوشمند برای نقش شما فعال نیست. در صورت نیاز از مدیر سازمان بخواهید دسترسی شما را تغییر دهد." />;
  }
  const { c } = await searchParams;

  const [overview, projectsData] = await Promise.all([
    getAiOverview(ctx),
    listProjects(ctx, { pageSize: 60, view: "active" }),
  ]);

  let initialConversation = null;
  if (c) {
    try {
      const conversation = await getConversation(ctx, c);
      initialConversation = {
        id: conversation.id,
        title: conversation.title,
        messages: conversation.messages.map((message) => ({
          id: message.id,
          role: message.role,
          content: message.content,
          createdAt: message.createdAt,
          mode:
            message.metadata && typeof message.metadata === "object" && "mode" in message.metadata
              ? String((message.metadata as { mode?: unknown }).mode ?? "") || null
              : null,
        })),
      };
    } catch {
      initialConversation = null;
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1250px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="دستیار هوشمند"
        description="پاسخ مبتنی بر داده‌های مجاز سازمان، تحلیل قطعی ریسک‌ها و پیش‌نویس برنامه پروژه با تأیید صریح."
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="وضعیت سرویس"
          value={overview.status.configured ? "متصل" : "قواعد داخلی"}
          hint={overview.status.configured ? `${overview.status.provider ?? "AI"} · ${overview.status.model ?? "—"}` : "بدون کلید AI؛ پاسخ‌های قطعی داخلی"}
          icon={<Brain />}
          tone={overview.status.configured ? "success" : "warning"}
        />
        <StatCard label="فراخوانی‌های ۳۰ روز" value={faNum(overview.usage.calls)} hint={`${faNum(overview.usage.failed)} خطا`} icon={<MessageSquare />} tone="info" />
        <StatCard
          label="توکن مصرفی"
          value={formatNumber(overview.usage.promptTokens + overview.usage.completionTokens, 0)}
          hint={`${formatNumber(overview.usage.promptTokens, 0)} ورودی · ${formatNumber(overview.usage.completionTokens, 0)} خروجی`}
          icon={<Coins />}
          tone="neutral"
        />
        <StatCard label="تحلیل‌های اخیر" value={faNum(overview.recentInsights.length)} hint="آخرین تحلیل‌های ثبت‌شده" icon={<Sparkles />} tone="primary" />
      </div>

      <AiWorkspace
        conversations={overview.conversations.map((conversation) => ({
          id: conversation.id,
          title: conversation.title,
          updatedAt: conversation.updatedAt,
          project: conversation.project,
          messages: conversation.messages.map((m) => ({ content: m.content, createdAt: m.createdAt })),
        }))}
        projects={projectsData.items.map((project) => ({ id: project.id, name: project.name, color: project.color }))}
        initialConversation={initialConversation}
        initialProjectId={null}
        aiConfigured={overview.status.configured}
        aiProvider={overview.status.provider}
        userName={ctx.user.name}
        avatarColor={ctx.user.avatarColor}
      />

      {overview.recentInsights.length > 0 ? (
        <div className="mt-5">
          <h2 className="mb-2 text-[12px] font-semibold text-muted">آخرین تحلیل‌های پروژه</h2>
          <ul className="flex flex-wrap gap-2">
            {overview.recentInsights.map((insight) => (
              <li key={insight.id} className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-[11px] text-muted">
                <span className="text-foreground-soft">{insight.project?.name ?? "بدون پروژه"}</span>
                <span> · {insight.actor?.name ?? "سیستم"} · {formatRelative(insight.createdAt)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
