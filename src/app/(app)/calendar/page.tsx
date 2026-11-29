import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Plus, Trash2 } from "lucide-react";
import { requireOrgContext } from "@/server/auth/context";
import { getCalendarItems } from "@/server/services/calendar";
import { listProjects } from "@/server/services/projects";
import { PageHeader } from "@/components/ui/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogForm } from "@/components/app/dialog-form";
import { ActionButton } from "@/components/app/action-button";
import { createCalendarEventAction, deleteCalendarEventAction } from "@/server/actions/calendar";
import {
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  addDays,
  formatJalali,
  formatTime,
  jalaliMonthGrid,
  toJalali,
  toPersianDigits,
  todayJalali,
} from "@/lib/jalali";
import { cn } from "@/lib/utils";

export const instant = false;

export const metadata: Metadata = { title: "تقویم" };

const KIND_META = {
  task: { label: "تسک", tone: "info" as const },
  milestone: { label: "مرحله", tone: "warning" as const },
  event: { label: "رویداد", tone: "primary" as const },
  approval: { label: "تأیید", tone: "danger" as const },
};

function shiftMonth(jy: number, jm: number, delta: number) {
  const index = jy * 12 + (jm - 1) + delta;
  return { jy: Math.floor(index / 12), jm: (index % 12) + 1 };
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ d?: string; jy?: string; jm?: string; new?: string }>;
}) {
  const ctx = await requireOrgContext();
  const params = await searchParams;
  const today = todayJalali("Asia/Tehran");
  const selectedIso = params.d && /^\d{4}-\d{2}-\d{2}$/.test(params.d) ? params.d : new Date().toISOString().slice(0, 10);
  const selectedDate = new Date(`${selectedIso}T00:00:00.000Z`);
  const selectedJalali = toJalali(selectedDate.getUTCFullYear(), selectedDate.getUTCMonth() + 1, selectedDate.getUTCDate());

  let jy = params.jy ? Number(params.jy) : selectedJalali.jy;
  let jm = params.jm ? Number(params.jm) : selectedJalali.jm;
  if (!Number.isFinite(jy) || jy < 1200 || jy > 1700) jy = selectedJalali.jy;
  if (!Number.isFinite(jm) || jm < 1 || jm > 12) jm = selectedJalali.jm;

  const grid = jalaliMonthGrid(jy, jm);
  const dayCount = grid.cells.filter((c) => c.inMonth).length;
  const from = addDays(grid.cells[0].date, -1);
  const to = addDays(grid.cells[dayCount - 1].date, 2);

  const [items, projectsData] = await Promise.all([
    getCalendarItems(ctx, from, to),
    listProjects(ctx, { pageSize: 60, view: "active" }),
  ]);

  const selectedNumeric = formatJalali(selectedDate, "numeric", "UTC");
  const dayItems = items.filter((item) => formatJalali(item.date, "numeric") === selectedNumeric);
  const monthItems = items.filter((item) => {
    const j = toJalali(
      new Date(item.date).getUTCFullYear(),
      new Date(item.date).getUTCMonth() + 1,
      new Date(item.date).getUTCDate(),
    );
    return j.jm === jm && j.jy === jy;
  });
  const countByIso = new Map<string, number>();
  for (const item of items) {
    const iso = new Date(item.date).toISOString().slice(0, 10);
    countByIso.set(iso, (countByIso.get(iso) ?? 0) + 1);
  }
  const overdue = monthItems.filter((item) => item.overdue).length;
  const done = monthItems.filter((item) => item.done).length;

  const eventFields = [
    { name: "title", label: "عنوان رویداد", type: "text" as const, required: true, full: true },
    {
      name: "type",
      label: "نوع",
      type: "select" as const,
      options: [
        { value: "MEETING", label: "جلسه" },
        { value: "DEADLINE", label: "مهلت" },
        { value: "APPROVAL", label: "تأیید" },
        { value: "MILESTONE", label: "مرحله" },
        { value: "PERSONAL", label: "شخصی" },
        { value: "OTHER", label: "سایر" },
      ],
      defaultValue: "MEETING",
    },
    {
      name: "projectId",
      label: "پروژه",
      type: "select" as const,
      options: [{ value: "", label: "بدون پروژه" }, ...projectsData.items.map((p) => ({ value: p.id, label: p.name }))],
      defaultValue: "",
    },
    { name: "startAt", label: "شروع", type: "datetime" as const, required: true },
    { name: "endAt", label: "پایان", type: "datetime" as const },
    { name: "allDay", label: "رویداد تمام‌روز", type: "checkbox" as const, full: true },
    { name: "description", label: "توضیحات", type: "textarea" as const, full: true },
  ];

  const autoOpenNew = params.new === "1";
  const closeHref = `/calendar?d=${selectedIso}&jy=${jy}&jm=${jm}`;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="تقویم"
        description="تسک‌ها، مراحل، رویدادها و تأییدهای سازمان در یک نگاه."
        actions={
          <DialogForm
            key={autoOpenNew ? "auto-open" : "idle"}
            triggerLabel="رویداد جدید"
            triggerIcon={<Plus className="size-3.5" />}
            title="ثبت رویداد تقویم"
            description="رویدادها در تقویم تیم و تقویم پروژه نمایش داده می‌شوند."
            submitLabel="ثبت رویداد"
            fields={eventFields}
            action={createCalendarEventAction}
            autoOpen={autoOpenNew}
            autoOpenCloseHref={closeHref}
          />
        }
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div className="flex items-center gap-1">
              <Button
                asChild
                variant="ghost"
                size="icon-sm"
                aria-label="ماه قبل"
              >
                <Link href={`/calendar?jy=${shiftMonth(jy, jm, -1).jy}&jm=${shiftMonth(jy, jm, -1).jm}&d=${selectedIso}`}>
                  <ChevronRight className="size-4" />
                </Link>
              </Button>
              <div className="min-w-36 text-center text-[14px] font-semibold">
                {JALALI_MONTHS[jm - 1]} {toPersianDigits(jy)}
              </div>
              <Button asChild variant="ghost" size="icon-sm" aria-label="ماه بعد">
                <Link href={`/calendar?jy=${shiftMonth(jy, jm, 1).jy}&jm=${shiftMonth(jy, jm, 1).jm}&d=${selectedIso}`}>
                  <ChevronLeft className="size-4" />
                </Link>
              </Button>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge tone="warning">{toPersianDigits(overdue)} معوق</Badge>
              <Badge tone="success">{toPersianDigits(done)} انجام‌شده</Badge>
              <Button asChild variant="secondary" size="sm">
                <Link href={`/calendar?d=${new Date().toISOString().slice(0, 10)}`}>امروز</Link>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-border bg-surface-2 text-center">
            {JALALI_WEEKDAYS_SHORT.map((day) => (
              <div key={day} className="py-2 text-[10.5px] font-medium text-muted">
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {grid.cells.map((cell) => {
              const iso = cell.date.toISOString().slice(0, 10);
              const isSelected = iso === selectedIso;
              const isToday = cell.jy === today.jy && cell.jm === today.jm && cell.jd === today.jd;
              const count = countByIso.get(iso) ?? 0;
              return (
                <Link
                  key={iso}
                  href={`/calendar?d=${iso}&jy=${cell.jy}&jm=${cell.jm}`}
                  className={cn(
                    "relative flex min-h-20 flex-col gap-1 border-b border-e border-border p-1.5 transition-colors [&:nth-child(7n)]:border-e-0",
                    cell.inMonth ? "bg-surface hover:bg-surface-2" : "bg-surface-2/50",
                    isSelected && "bg-primary-soft/60 hover:bg-primary-soft",
                  )}
                  aria-current={isSelected ? "date" : undefined}
                >
                  <span
                    className={cn(
                      "grid size-6 place-items-center rounded-full text-[11.5px] tnum",
                      cell.inMonth ? "text-foreground-soft" : "text-muted/50",
                      isToday && "bg-primary text-primary-foreground font-semibold",
                    )}
                  >
                    {toPersianDigits(cell.jd)}
                  </span>
                  {count > 0 ? (
                    <span className="mt-auto inline-flex w-fit items-center gap-1 rounded-full bg-surface-3 px-1.5 py-0.5 text-[10px] text-foreground-soft">
                      {toPersianDigits(count)} مورد
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="size-4 text-muted" />
                {formatJalali(selectedDate, "long", "UTC")}
              </CardTitle>
              <span className="text-[11px] text-muted">{toPersianDigits(dayItems.length)} مورد</span>
            </CardHeader>
            <CardContent>
              {dayItems.length === 0 ? (
                <p className="rounded-md border border-dashed border-border px-4 py-6 text-center text-[12.5px] text-muted">
                  در این روز موردی ثبت نشده است.
                </p>
              ) : (
                <ul className="space-y-2">
                  {dayItems.map((item) => (
                    <li key={item.id} className="rounded-md border border-border bg-surface p-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone={KIND_META[item.kind].tone}>{KIND_META[item.kind].label}</Badge>
                            {item.overdue ? <Badge tone="danger">معوق</Badge> : null}
                            {item.done ? <Badge tone="success">انجام‌شده</Badge> : null}
                          </div>
                          <Link href={item.href} className="mt-1 block truncate text-[12.5px] font-medium hover:text-primary-strong">
                            {item.title}
                          </Link>
                          <span className="mt-0.5 flex items-center gap-1 text-[10.5px] text-muted">
                            {item.projectName ? <span className="size-1.5 rounded-full" style={{ backgroundColor: item.projectColor }} /> : null}
                            {item.projectName ?? "عمومی"}
                            {!item.allDay ? (
                              <>
                                <Clock className="ms-1 size-3" />
                                {formatTime(item.date)}
                                {item.end ? ` تا ${formatTime(item.end)}` : ""}
                              </>
                            ) : null}
                          </span>
                        </div>
                        {item.kind === "event" ? (
                          <ActionButton
                            action={deleteCalendarEventAction}
                            id={item.id.replace(/^event-/, "")}
                            variant="ghost"
                            size="icon-sm"
                            iconOnly
                            icon={<Trash2 className="size-3.5" />}
                            title="حذف رویداد"
                            confirm={{ title: "حذف رویداد", confirmLabel: "حذف", tone: "danger" }}
                          />
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>رویدادهای ماه</CardTitle>
            </CardHeader>
            <CardContent>
              {monthItems.length === 0 ? (
                <p className="text-[12.5px] text-muted">در این ماه موردی وجود ندارد.</p>
              ) : (
                <ul className="max-h-72 space-y-1.5 overflow-y-auto pe-1 scrollbar-thin">
                  {monthItems.slice(0, 40).map((item) => (
                    <li key={item.id} className="flex items-center gap-2 text-[12px]">
                      <span className="w-10 shrink-0 text-[10.5px] text-muted tnum">{formatJalali(item.date, "dayMonth")}</span>
                      <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: item.projectColor }} />
                      <Link href={item.href} className="min-w-0 flex-1 truncate hover:text-primary-strong">
                        {item.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
