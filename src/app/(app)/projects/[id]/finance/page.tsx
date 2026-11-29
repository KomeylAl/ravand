import type { Metadata } from "next";
import { Clock, Plus, Trash2, TrendingUp, Wallet } from "lucide-react";
import { can, requireOrgContext } from "@/server/auth/context";
import { getProjectFinance, listTimeEntries } from "@/server/services/finance";
import {
  createBudgetCategoryAction,
  createExpenseAction,
  deleteBudgetCategoryAction,
  deleteTimeEntryAction,
  logTimeAction,
} from "@/server/actions/finance";
import { StatCard } from "@/components/ui/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { DialogForm } from "@/components/app/dialog-form";
import { ActionButton } from "@/components/app/action-button";
import { ExpenseDecision } from "@/components/app/expense-decision";
import { formatJalali, formatRelative, faNum } from "@/lib/jalali";
import { formatMoney, formatMinutes } from "@/lib/format";
import { EXPENSE_STATUS_META } from "@/lib/labels";

export const instant = false;

export const metadata: Metadata = { title: "مالی پروژه" };

export default async function ProjectFinancePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireOrgContext();
  if (!can(ctx, "finance.view")) {
    return <PermissionDenied message="دسترسی به مالی پروژه برای نقش شما فعال نیست." />;
  }
  const finance = await getProjectFinance(ctx, id);
  const timeEntries = await listTimeEntries(ctx, { projectId: id });
  const currency = finance.project.currency;
  const manage = can(ctx, "finance.manage");
  const canLog = can(ctx, "time.log");
  const pendingCount = finance.expenses.filter((expense) => expense.status === "PENDING").length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="ارزش قرارداد" value={formatMoney(finance.profitability.revenue, currency, true)} icon={<Wallet />} tone="primary" />
        <StatCard label="هزینه واقعی" value={formatMoney(finance.profitability.actualCost, currency, true)} hint={`دستمزد ${formatMoney(finance.profitability.laborCost, currency, true)} + هزینه خارجی`} icon={<Wallet />} tone="danger" />
        <StatCard label="سود محقق‌شده" value={formatMoney(finance.profitability.profit, currency, true)} hint={finance.profitability.marginPercent !== null ? `حاشیه ${faNum(finance.profitability.marginPercent)}٪` : "قرارداد بدون ارزش"} icon={<TrendingUp />} tone={finance.profitability.profit >= 0 ? "success" : "danger"} />
        <StatCard label="هزینه برآوردی تا اتمام" value={formatMoney(finance.projectedCost, currency, true)} hint={finance.projectedMargin !== null ? `حاشیه پیش‌بینی‌شده ${faNum(finance.projectedMargin)}٪` : "نامشخص"} icon={<Clock />} tone="info" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>بودجه دسته‌ها</CardTitle>
            {manage ? (
              <DialogForm
                triggerLabel="دسته بودجه"
                triggerVariant="secondary"
                triggerIcon={<Plus className="size-4" />}
                title="تعریف دسته بودجه"
                fields={[
                  { name: "name", label: "نام دسته", type: "text", required: true },
                  { name: "plannedAmount", label: "مبلغ برنامه‌ریزی‌شده", type: "number", min: 0, required: true },
                ]}
                hidden={{ projectId: id }}
                action={createBudgetCategoryAction}
              />
            ) : null}
          </CardHeader>
          <CardContent>
            {finance.categories.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-muted">دسته بودجه‌ای تعریف نشده است.</p>
            ) : (
              <ul className="space-y-3">
                {finance.categories.map((category) => {
                  const pct = category.planned > 0 ? Math.min(100, Math.round((category.spent / category.planned) * 100)) : 0;
                  return (
                    <li key={category.id}>
                      <div className="mb-1 flex items-center justify-between gap-2 text-[12px]">
                        <span className="font-medium">{category.name}</span>
                        <span className="flex items-center gap-2 text-muted">
                          <span className="tnum">{formatMoney(category.spent, currency, true)} / {formatMoney(category.planned, currency, true)}</span>
                          {manage ? (
                            <ActionButton
                              action={deleteBudgetCategoryAction.bind(null, id)}
                              id={category.id}
                              iconOnly
                              variant="ghost"
                              size="icon-sm"
                              title="حذف دسته"
                              icon={<Trash2 className="size-3.5 text-danger" />}
                              confirm={{ title: "حذف دسته بودجه", description: "هزینه‌های مرتبط بدون دسته می‌شوند.", confirmLabel: "حذف" }}
                            />
                          ) : null}
                        </span>
                      </div>
                      <Progress value={pct} tone={pct > 100 ? "danger" : pct > 85 ? "warning" : "success"} showValue />
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>هزینه‌ها</CardTitle>
            <div className="flex items-center gap-1.5">
              {pendingCount > 0 ? <Badge tone="warning">{faNum(pendingCount)} در انتظار</Badge> : null}
              {manage ? (
                <DialogForm
                  triggerLabel="ثبت هزینه"
                  triggerIcon={<Plus className="size-4" />}
                  title="ثبت هزینه"
                  fields={[
                    { name: "title", label: "عنوان", type: "text", required: true, full: true },
                    { name: "amount", label: "مبلغ", type: "number", min: 0, required: true },
                    { name: "date", label: "تاریخ", type: "date", required: true },
                    {
                      name: "categoryId",
                      label: "دسته بودجه",
                      type: "select",
                      options: finance.categories.map((category) => ({ value: category.id, label: category.name })),
                    },
                    { name: "description", label: "توضیحات", type: "textarea", full: true },
                  ]}
                  hidden={{ projectId: id, currency }}
                  action={createExpenseAction}
                />
              ) : null}
            </div>
          </CardHeader>
          <CardContent>
            {finance.expenses.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-muted">هزینه‌ای ثبت نشده است.</p>
            ) : (
              <ul className="divide-y divide-border">
                {finance.expenses.slice(0, 8).map((expense) => {
                  const meta = EXPENSE_STATUS_META[expense.status];
                  return (
                    <li key={expense.id} className="flex items-start justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-medium">{expense.title}</p>
                        <p className="mt-0.5 text-[10.5px] text-muted">
                          {formatJalali(expense.date, "medium")} · {expense.category?.name ?? "بدون دسته"} · {expense.createdBy.name}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="tnum text-[11.5px] font-medium">{formatMoney(expense.amount, expense.currency, true)}</span>
                        {expense.status === "PENDING" && manage ? (
                          <ExpenseDecision expenseId={expense.id} status={expense.status} />
                        ) : (
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>تایم‌شیٹ پروژه</CardTitle>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-muted">{formatMinutes(finance.laborMinutes)} ثبت‌شده</span>
            {canLog ? (
              <DialogForm
                triggerLabel="ثبت زمان"
                triggerIcon={<Plus className="size-4" />}
                title="ثبت زمان کار"
                fields={[
                  { name: "minutes", label: "دقیقه", type: "number", min: 1, required: true, defaultValue: "60" },
                  { name: "date", label: "تاریخ", type: "date", required: true },
                  { name: "description", label: "توضیح کار", type: "text", full: true },
                  { name: "billable", label: "قابل صورت‌حساب", type: "checkbox", defaultValue: true, full: true },
                ]}
                hidden={{ projectId: id }}
                action={logTimeAction}
              />
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          {timeEntries.length === 0 ? (
            <p className="py-6 text-center text-[12.5px] text-muted">زمانی ثبت نشده است.</p>
          ) : (
            <ul className="divide-y divide-border">
              {timeEntries.slice(0, 10).map((entry) => (
                <li key={entry.id} className="flex items-center gap-2 py-2">
                  <Avatar name={entry.user.name} color={entry.user.avatarColor} size="xs" />
                  <span className="min-w-0 flex-1 truncate text-[12px]">
                    {entry.user.name}
                    {entry.description ? <span className="text-muted"> — {entry.description}</span> : null}
                    {entry.task ? <span className="text-muted"> · {entry.task.title}</span> : null}
                  </span>
                  {entry.billable ? <Badge tone="info">قابل صورت‌حساب</Badge> : null}
                  <span className="tnum text-[11px]">{formatMinutes(entry.minutes)}</span>
                  <span className="tnum text-[10.5px] text-muted">{formatJalali(entry.date, "medium")}</span>
                  {entry.userId === ctx.user.id ? (
                    <ActionButton
                      action={deleteTimeEntryAction.bind(null, id)}
                      id={entry.id}
                      variant="ghost"
                      size="icon-sm"
                      iconOnly
                      title="حذف رکورد زمان"
                      icon={<Trash2 className="size-3.5" />}
                    />
                  ) : null}
                  <span className="text-[9.5px] text-muted">{formatRelative(entry.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      {finance.expenses.length === 0 && finance.categories.length === 0 ? (
        <EmptyState compact title="داده مالی ثبت نشده" description="با تعریف دسته بودجه و ثبت هزینه، گزارش سود پروژه دقیق‌تر می‌شود." />
      ) : null}
    </div>
  );
}
