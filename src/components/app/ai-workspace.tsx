"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bot, CheckCircle2, Loader2, Send, Sparkles, Trash2, TriangleAlert, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { formatRelative } from "@/lib/jalali";
import {
  applyPlanAction,
  askAssistantAction,
  deleteConversationAction,
  draftPlanAction,
  generateInsightsAction,
} from "@/server/actions/ai";
import { cn } from "@/lib/utils";

type ProjectOption = { id: string; name: string; color: string };
type ConversationRow = {
  id: string;
  title: string;
  updatedAt: Date | string;
  project: { id: string; name: string; color: string } | null;
  messages: { content: string; createdAt: Date | string }[];
};
type Message = { id: string; role: string; content: string; createdAt: Date | string; mode?: string | null };

type Insight = {
  id: string;
  severity: "critical" | "warning" | "info" | "positive";
  title: string;
  detail: string;
  action: string;
};

type Plan = {
  summary: string;
  milestones: {
    name: string;
    description?: string;
    tasks: { title: string; description?: string | null; estimateHours: number; priority: string }[];
  }[];
};

const SEVERITY: Record<Insight["severity"], { tone: "danger" | "warning" | "info" | "success"; label: string }> = {
  critical: { tone: "danger", label: "بحرانی" },
  warning: { tone: "warning", label: "هشدار" },
  info: { tone: "info", label: "اطلاع" },
  positive: { tone: "success", label: "مثبت" },
};

const PRIORITY_LABEL: Record<string, string> = { LOW: "کم", MEDIUM: "متوسط", HIGH: "زیاد", URGENT: "فوری" };

export function AiWorkspace({
  conversations,
  projects,
  initialConversation,
  initialProjectId,
  aiConfigured,
  aiProvider,
  userName,
  avatarColor,
}: {
  conversations: ConversationRow[];
  projects: ProjectOption[];
  initialConversation: { id: string; title: string; messages: Message[] } | null;
  initialProjectId: string | null;
  aiConfigured: boolean;
  aiProvider: string | null;
  userName: string;
  avatarColor: string | null;
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"chat" | "insights" | "plan">("chat");
  const [conversationId, setConversationId] = React.useState<string | null>(initialConversation?.id ?? null);
  const [messages, setMessages] = React.useState<Message[]>(initialConversation?.messages ?? []);
  const [projectId, setProjectId] = React.useState(initialProjectId ?? "");
  const [input, setInput] = React.useState("");
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [insightProject, setInsightProject] = React.useState(initialProjectId ?? projects[0]?.id ?? "");
  const [insights, setInsights] = React.useState<Insight[] | null>(null);
  const [insightMode, setInsightMode] = React.useState<string | null>(null);
  const [insightPending, startInsight] = React.useTransition();

  const [planProject, setPlanProject] = React.useState(initialProjectId ?? projects[0]?.id ?? "");
  const [requirements, setRequirements] = React.useState("");
  const [plan, setPlan] = React.useState<Plan | null>(null);
  const [planMode, setPlanMode] = React.useState<string | null>(null);
  const [createMilestones, setCreateMilestones] = React.useState(true);
  const [planPending, startPlan] = React.useTransition();
  const [applied, setApplied] = React.useState<{ createdTasks: number; createdMilestones: number } | null>(null);

  const send = () => {
    if (!input.trim()) return;
    const text = input;
    setInput("");
    setError(null);
    setNotice(null);
    const optimistic: Message = { id: `local-${Date.now()}`, role: "USER", content: text, createdAt: new Date() };
    setMessages((current) => [...current, optimistic]);
    startTransition(async () => {
      const result = await askAssistantAction({
        conversationId,
        projectId: projectId || null,
        message: text,
      });
      if (!result.ok) {
        setError(result.error);
        setMessages((current) => current.filter((m) => m.id !== optimistic.id));
        return;
      }
      const data = result.data as { conversationId: string; answer: string; mode: string; notice: string | null };
      setConversationId(data.conversationId);
      setNotice(data.notice);
      setMessages((current) => [
        ...current,
        { id: `assistant-${Date.now()}`, role: "ASSISTANT", content: data.answer, createdAt: new Date(), mode: data.mode },
      ]);
      router.refresh();
    });
  };

  const runInsights = () => {
    if (!insightProject) return;
    startInsight(async () => {
      setError(null);
      const result = await generateInsightsAction(insightProject);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const data = result.data as { insights: Insight[]; mode: string; notice: string | null };
      setInsights(data.insights);
      setInsightMode(data.mode);
      setNotice(data.notice);
    });
  };

  const runPlan = () => {
    if (!planProject || requirements.trim().length < 20) return;
    startPlan(async () => {
      setError(null);
      setApplied(null);
      const result = await draftPlanAction({ projectId: planProject, requirements });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const data = result.data as { plan: Plan; mode: string; notice: string | null };
      setPlan(data.plan);
      setPlanMode(data.mode);
      setNotice(data.notice);
    });
  };

  const applyPlan = () => {
    if (!plan || !planProject) return;
    startPlan(async () => {
      setError(null);
      const result = await applyPlanAction({ projectId: planProject, plan, createMilestones });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setApplied(result.data as { createdTasks: number; createdMilestones: number });
      setPlan(null);
      router.refresh();
    });
  };

  const removeConversation = (id: string) => {
    startTransition(async () => {
      const result = await deleteConversationAction(id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (id === conversationId) {
        setConversationId(null);
        setMessages([]);
      }
      router.refresh();
    });
  };

  const startNew = () => {
    setConversationId(null);
    setMessages([]);
    setNotice(null);
    setError(null);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-md border border-border bg-surface p-0.5">
          {[
            { key: "chat" as const, label: "گفتگو", icon: <Bot className="size-3.5" /> },
            { key: "insights" as const, label: "تحلیل پروژه", icon: <Sparkles className="size-3.5" /> },
            { key: "plan" as const, label: "برنامه‌ریزی", icon: <Wand2 className="size-3.5" /> },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                "flex items-center gap-1.5 rounded px-3 py-1.5 text-[12px] transition-colors",
                tab === item.key ? "bg-primary-soft text-primary-strong" : "text-muted hover:text-foreground",
              )}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
        <Badge tone={aiConfigured ? "success" : "warning"} dot={aiConfigured ? "#10b981" : "#f59e0b"}>
          {aiConfigured ? `متصل به ${aiProvider ?? "سرویس هوش مصنوعی"}` : "حالت قواعد داخلی (بدون اتصال AI)"}
        </Badge>
      </div>

      {notice ? (
        <p className="mb-3 rounded-md border border-info/30 bg-info-soft px-3 py-2 text-[11.5px] leading-6 text-info" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="mb-3 rounded-md border border-danger/25 bg-danger-soft px-3 py-2 text-[12px] text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {tab === "chat" ? (
        <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
          <Card className="h-fit">
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>گفتگوها</CardTitle>
              <Button type="button" variant="secondary" size="sm" onClick={startNew}>جدید</Button>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {conversations.length === 0 ? (
                <p className="text-[11.5px] text-muted">هنوز گفتگویی ندارید.</p>
              ) : (
                conversations.map((conversation) => (
                  <div
                    key={conversation.id}
                    className={cn(
                      "group flex items-center gap-1 rounded-md border px-2 py-1.5",
                      conversation.id === conversationId ? "border-primary/30 bg-primary-soft/50" : "border-transparent hover:bg-surface-2",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setConversationId(conversation.id);
                        setMessages([]);
                        router.push(`/ai?c=${conversation.id}`);
                      }}
                      className="min-w-0 flex-1 text-start"
                    >
                      <span className="block truncate text-[11.5px] font-medium">{conversation.title}</span>
                      <span className="block truncate text-[9.5px] text-muted">
                        {conversation.project?.name ?? "کل سازمان"} · {formatRelative(conversation.updatedAt)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeConversation(conversation.id)}
                      className="rounded p-1 text-muted opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
                      aria-label="حذف گفتگو"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="flex min-h-[520px] flex-col">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
              <span className="text-[12px] font-medium text-muted">پاسخ‌ها فقط بر پایه داده‌های مجاز سازمان شما ساخته می‌شوند.</span>
              <select
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
                className="h-8 rounded-md border border-border-strong bg-surface px-2 text-[11.5px] focus:border-primary focus:outline-none"
                aria-label="پروژه زمینه گفتگو"
              >
                <option value="">کل سازمان</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>{project.name}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-4 scrollbar-thin">
              {messages.length === 0 ? (
                <div className="mx-auto max-w-md py-10 text-center">
                  <span className="mx-auto grid size-12 place-items-center rounded-full bg-primary-soft text-primary-strong">
                    <Bot className="size-6" />
                  </span>
                  <h3 className="mt-3 text-[14px] font-semibold">دستیار هوشمند روند</h3>
                  <p className="mt-1 text-[12px] leading-6 text-muted">
                    درباره سلامت پروژه، بار کاری تیم، ریسک‌ها یا اولویت‌های هفته بپرسید. پاسخ‌ها فقط از داده‌های همین سازمان و پروژه‌های مجاز ساخته می‌شوند.
                  </p>
                  <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                    {["وضعیت پروژه‌های در معرض خطر چیست؟", "چه کارهایی این هفته عقب افتاده‌اند؟", "بار کاری تیم چطور است؟"].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => setInput(prompt)}
                        className="rounded-full border border-border bg-surface px-2.5 py-1 text-[10.5px] text-muted transition-colors hover:border-border-strong hover:text-foreground"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((message) => (
                  <div key={message.id} className={cn("flex gap-2.5", message.role === "USER" && "flex-row-reverse")}>
                    {message.role === "USER" ? (
                      <Avatar name={userName} color={avatarColor} size="sm" />
                    ) : (
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-strong">
                        <Bot className="size-4" />
                      </span>
                    )}
                    <div className={cn("max-w-[80%] rounded-lg px-3 py-2", message.role === "USER" ? "bg-primary text-primary-foreground" : "bg-surface-2")}>
                      <p className="whitespace-pre-line text-[12.5px] leading-6">{message.content}</p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span className={cn("text-[9.5px]", message.role === "USER" ? "text-primary-foreground/70" : "text-muted")}>
                          {formatRelative(message.createdAt)}
                        </span>
                        {message.mode ? (
                          <span className="text-[9px] opacity-70">{message.mode === "ai" ? "· پاسخ AI" : "· قواعد داخلی"}</span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))
              )}
              {pending ? (
                <div className="flex items-center gap-2 text-[11.5px] text-muted">
                  <Loader2 className="size-3.5 animate-spin" />
                  در حال ساخت پاسخ…
                </div>
              ) : null}
            </div>
            <div className="border-t border-border p-3">
              <Textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    send();
                  }
                }}
                placeholder="سؤال خود را بنویسید… (Enter برای ارسال)"
                className="min-h-16 text-[12.5px]"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-[10px] text-muted">پاسخ‌ها ممکن است ناقص باشند؛ تصمیم نهایی با شماست.</span>
                <Button type="button" size="sm" onClick={send} disabled={pending || !input.trim()}>
                  <Send className="size-3.5" />
                  ارسال
                </Button>
              </div>
            </div>
          </Card>
        </div>
      ) : null}

      {tab === "insights" ? (
        <Card>
          <CardHeader className="flex-row flex-wrap items-end justify-between gap-2">
            <div>
              <CardTitle>تحلیل قواعد‌محور پروژه</CardTitle>
              <p className="mt-1 text-[11.5px] text-muted">این تحلیل به‌صورت قطعی از داده‌های واقعی پروژه محاسبه می‌شود و عملیات تغییردهنده انجام نمی‌دهد.</p>
            </div>
            <div className="flex items-center gap-1.5">
              <select
                value={insightProject}
                onChange={(event) => setInsightProject(event.target.value)}
                className="h-8 rounded-md border border-border-strong bg-surface px-2 text-[11.5px] focus:border-primary focus:outline-none"
                aria-label="پروژه تحلیل"
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>{project.name}</option>
                ))}
              </select>
              <Button type="button" size="sm" onClick={runInsights} loading={insightPending} disabled={!insightProject}>
                <Sparkles className="size-3.5" />
                تحلیل کن
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {!insights ? (
              <p className="rounded-md border border-dashed border-border px-4 py-10 text-center text-[12px] text-muted">
                پروژه را انتخاب و تحلیل را اجرا کنید.
              </p>
            ) : insights.length === 0 ? (
              <div className="flex items-center gap-2 rounded-md border border-success/25 bg-success-soft px-3 py-2 text-[12px] text-success">
                <CheckCircle2 className="size-4" />
                ریسک قابل توجهی شناسایی نشد.
              </div>
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {insights.map((insight) => (
                  <li key={insight.id} className="rounded-lg border border-border p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-[12.5px] font-semibold">
                        {insight.severity === "critical" ? <TriangleAlert className="size-3.5 text-danger" /> : null}
                        {insight.title}
                      </h3>
                      <Badge tone={SEVERITY[insight.severity].tone}>{SEVERITY[insight.severity].label}</Badge>
                    </div>
                    <p className="mt-1.5 text-[11.5px] leading-6 text-muted">{insight.detail}</p>
                    <p className="mt-2 rounded-md bg-surface-2 px-2.5 py-1.5 text-[11px] text-foreground-soft">
                      اقدام پیشنهادی: {insight.action}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 flex items-center gap-1.5 text-[10px] text-muted">
              حالت اجرا: {insightMode === "ai" ? "افزوده‌شده با مدل زبانی، مبتنی بر زمینه مجاز" : "قواعد داخلی قطعی"}
            </p>
          </CardContent>
        </Card>
      ) : null}

      {tab === "plan" ? (
        <Card>
          <CardHeader>
            <CardTitle>برنامه‌ریزی پروژه با دستیار</CardTitle>
            <p className="text-[11.5px] text-muted">
              نیازمندی‌ها را بنویسید تا پیش‌نویس مراحل و تسک‌ها ساخته شود. هیچ تغییری تا تأیید صریح شما در دیتابیس نوشته نمی‌شود.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={planProject}
                onChange={(event) => setPlanProject(event.target.value)}
                className="h-9 rounded-md border border-border-strong bg-surface px-2 text-[12px] focus:border-primary focus:outline-none"
                aria-label="پروژه برنامه‌ریزی"
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>{project.name}</option>
                ))}
              </select>
              <span className="text-[10.5px] text-muted">حداقل ۲۰ کاراکتر توضیح نیازمندی.</span>
            </div>
            <Textarea
              value={requirements}
              onChange={(event) => setRequirements(event.target.value)}
              placeholder="مثال: طراحی مجدد وب‌سایت شرکتی با صفحات خانه، محصولات، وبلاگ و فرم تماس؛ نیاز به طراحی واکنش‌گرا، سئوی فنی و آموزش تیم محتوا."
              className="min-h-28 text-[12.5px]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10.5px] text-muted">{requirements.trim().length} کاراکتر</span>
              <Button type="button" size="sm" onClick={runPlan} loading={planPending} disabled={requirements.trim().length < 20 || !planProject}>
                <Wand2 className="size-3.5" />
                تولید پیش‌نویس
              </Button>
            </div>

            {applied ? (
              <div className="rounded-md border border-success/25 bg-success-soft px-3 py-2 text-[12px] text-success">
                برنامه اعمال شد: {applied.createdTasks} تسک و {applied.createdMilestones} مرحله ساخته شد.{" "}
                <Link href={`/projects/${planProject}/board`} className="underline">مشاهده تخته پروژه</Link>
              </div>
            ) : null}

            {plan ? (
              <div className="space-y-3 rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[12px] text-muted">{plan.summary}</p>
                  <Badge tone="outline">{planMode === "ai" ? "پیش‌نویس مدل زبانی" : "پیش‌نویس قواعد داخلی"}</Badge>
                </div>
                <div className="space-y-2">
                  {plan.milestones.map((milestone, index) => (
                    <div key={`${milestone.name}-${index}`} className="rounded-md border border-border bg-surface-2 p-2.5">
                      <p className="text-[12px] font-semibold">{milestone.name}</p>
                      {milestone.description ? <p className="text-[10.5px] text-muted">{milestone.description}</p> : null}
                      <ul className="mt-1.5 space-y-1">
                        {milestone.tasks.map((task, taskIndex) => (
                          <li key={`${task.title}-${taskIndex}`} className="flex items-center justify-between gap-2 text-[11.5px]">
                            <span className="min-w-0 truncate">{task.title}</span>
                            <span className="flex shrink-0 items-center gap-2 text-[10px] text-muted">
                              <span>{task.estimateHours} ساعت</span>
                              <Badge tone="neutral">{PRIORITY_LABEL[task.priority] ?? task.priority}</Badge>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <label className="flex items-center gap-2 text-[11.5px] text-foreground-soft">
                    <Checkbox checked={createMilestones} onCheckedChange={(value) => setCreateMilestones(value === true)} />
                    مراحل نیز ایجاد شوند
                  </label>
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setPlan(null)}>رد پیش‌نویس</Button>
                    <Button type="button" size="sm" onClick={applyPlan} loading={planPending}>
                      <CheckCircle2 className="size-3.5" />
                      تأیید و اعمال در پروژه
                    </Button>
                  </div>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
