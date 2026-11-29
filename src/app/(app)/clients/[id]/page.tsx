import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, Mail, Phone, Plus, Trash2, UserRound } from "lucide-react";
import { requireOrgContext, can } from "@/server/auth/context";
import { getClient } from "@/server/services/clients";
import { AppError } from "@/lib/errors";
import { PermissionDenied } from "@/components/ui/states";
import { PageHeader } from "@/components/ui/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DialogForm } from "@/components/app/dialog-form";
import { ActionButton } from "@/components/app/action-button";
import { addClientContactAction, deleteClientAction, deleteClientContactAction, updateClientAction } from "@/server/actions/clients";
import { formatJalali, formatRelative, faNum, toPersianDigits } from "@/lib/jalali";
import { formatMoney } from "@/lib/format";
import { HEALTH_META, PROJECT_STATUS_META } from "@/lib/labels";

export const instant = false;

export const metadata: Metadata = { title: "جزئیات مشتری" };

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireOrgContext();

  let client;
  try {
    client = await getClient(ctx, id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    if (error instanceof AppError && error.code === "AUTHORIZATION_ERROR") {
      return <PermissionDenied message="دسترسی به این مشتری برای شما مجاز نیست." />;
    }
    throw error;
  }

  const contractTotal = client.projects.reduce((sum, p) => sum + Number(p.contractValue ?? 0), 0);

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title={client.name}
        breadcrumbs={[{ label: "مشتریان", href: "/clients" }, { label: client.name }]}
        meta={
          <>
            {client.portalEnabled ? <Badge tone="success">پورتال فعال</Badge> : <Badge tone="neutral">پورتال غیرفعال</Badge>}
            {client.isCompany ? <Badge tone="info">حقوقی</Badge> : <Badge tone="neutral">حقیقی</Badge>}
          </>
        }
        description={
          <span className="flex flex-wrap items-center gap-3">
            {client.company ? (
              <span className="flex items-center gap-1"><Building2 className="size-3.5" />{client.company}</span>
            ) : null}
            {client.email ? (
              <span className="flex items-center gap-1"><Mail className="size-3.5" />{client.email}</span>
            ) : null}
            {client.phone ? (
              <span className="flex items-center gap-1"><Phone className="size-3.5" /><span dir="ltr">{toPersianDigits(client.phone)}</span></span>
            ) : null}
          </span>
        }
        actions={
          <>
            <Link
              href="/clients"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-[12px] text-foreground-soft transition-colors hover:border-border-strong"
            >
              <ArrowLeft className="size-3.5" />
              همه مشتریان
            </Link>
            {can(ctx, "client.update") ? (
              <DialogForm
                triggerLabel="ویرایش"
                title="ویرایش مشتری"
                submitLabel="ذخیره تغییرات"
                fields={[
                  { name: "name", label: "نام مشتری", type: "text", required: true, defaultValue: client.name },
                  { name: "company", label: "شرکت", type: "text", defaultValue: client.company ?? "" },
                  { name: "email", label: "ایمیل", type: "email", defaultValue: client.email ?? "" },
                  { name: "phone", label: "تلفن", type: "text", defaultValue: client.phone ?? "" },
                  { name: "notes", label: "یادداشت داخلی", type: "textarea", defaultValue: client.notes ?? "", full: true },
                  { name: "tags", label: "برچسب‌ها", type: "tags", defaultValue: client.tags, full: true },
                  { name: "isCompany", label: "مشتری حقوقی است", type: "checkbox", defaultValue: client.isCompany },
                  { name: "portalEnabled", label: "پورتال مشتری فعال باشد", type: "checkbox", defaultValue: client.portalEnabled },
                ]}
                action={updateClientAction}
                hidden={{ id: client.id }}
                wide
              />
            ) : null}
            {can(ctx, "client.delete") ? (
              <ActionButton
                action={deleteClientAction}
                id={client.id}
                variant="ghost"
                confirm={{ title: "حذف مشتری", description: "مشتری بدون پروژه فعال حذف می‌شود.", confirmLabel: "حذف", tone: "danger" }}
              >
                حذف
              </ActionButton>
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>مخاطبان ({faNum(client.contacts.length)})</CardTitle>
              {can(ctx, "client.update") ? (
                <DialogForm
                  triggerLabel="مخاطب جدید"
                  triggerVariant="secondary"
                  triggerIcon={<Plus className="size-3.5" />}
                  title="افزودن مخاطب"
                  submitLabel="افزودن"
                  fields={[
                    { name: "name", label: "نام", type: "text", required: true },
                    { name: "role", label: "سِمت", type: "text" },
                    { name: "email", label: "ایمیل", type: "email" },
                    { name: "phone", label: "تلفن", type: "text" },
                  ]}
                  action={addClientContactAction}
                  hidden={{ clientId: client.id }}
                />
              ) : null}
            </CardHeader>
            <CardContent>
              {client.contacts.length === 0 ? (
                <p className="rounded-md border border-dashed border-border px-4 py-6 text-center text-[12.5px] text-muted">
                  مخاطبی ثبت نشده است.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {client.contacts.map((contact) => (
                    <li key={contact.id} className="flex items-center gap-3 py-2.5">
                      <span className="grid size-8 place-items-center rounded-full bg-surface-3 text-muted">
                        <UserRound className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-medium text-foreground">{contact.name}</p>
                        <p className="text-[10.5px] text-muted">
                          {[contact.role, contact.email, contact.phone].filter(Boolean).join(" · ") || "بدون جزئیات"}
                        </p>
                      </div>
                      {can(ctx, "client.update") ? (
                        <ActionButton
                          action={deleteClientContactAction.bind(null, client.id)}
                          id={contact.id}
                          variant="ghost"
                          size="icon-sm"
                          iconOnly
                          icon={<Trash2 className="size-3.5" />}
                          title="حذف مخاطب"
                          confirm={{ title: "حذف مخاطب", confirmLabel: "حذف", tone: "danger" }}
                        />
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>پروژه‌های مشتری</CardTitle>
            </CardHeader>
            <CardContent>
              {client.projects.length === 0 ? (
                <p className="text-[12.5px] text-muted">پروژه فعالی برای این مشتری وجود ندارد.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {client.projects.map((project) => (
                    <li key={project.id} className="flex flex-wrap items-center gap-2.5 py-2.5">
                      <span className="size-2 rounded-full" style={{ backgroundColor: project.color }} />
                      <Link href={`/projects/${project.id}`} className="min-w-0 flex-1 truncate text-[13px] font-medium hover:text-primary-strong">
                        {project.name}
                      </Link>
                      <Badge tone={PROJECT_STATUS_META[project.status].tone}>{PROJECT_STATUS_META[project.status].label}</Badge>
                      <Badge tone={HEALTH_META[project.health].tone}>{HEALTH_META[project.health].label}</Badge>
                      <span className="text-[11px] text-muted">{formatMoney(project.contractValue, project.currency, true)}</span>
                      <span className="text-[11px] text-muted">{project.dueDate ? formatJalali(project.dueDate, "medium") : "—"}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {client.approvals.length > 0 ? (
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>تأییدهای در انتظار</CardTitle>
                <Link href="/approvals" className="text-[11.5px] text-primary-strong hover:underline">مشاهده همه</Link>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-border">
                  {client.approvals.map((approval) => (
                    <li key={approval.id} className="flex items-center justify-between gap-2 py-2">
                      <span className="min-w-0 truncate text-[12.5px]">{approval.title}</span>
                      <span className="text-[10.5px] text-muted">{formatRelative(approval.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>کاربران پورتال</CardTitle>
            </CardHeader>
            <CardContent>
              {client.memberships.length === 0 ? (
                <div className="space-y-2">
                  <p className="text-[12px] text-muted">کاربری برای پورتال این مشتری تعریف نشده است.</p>
                  {can(ctx, "member.invite") ? (
                    <Button asChild size="sm" variant="secondary">
                      <Link href="/settings/members?invite=1">دعوت کاربر پورتال</Link>
                    </Button>
                  ) : null}
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {client.memberships.map((membership) => (
                    <li key={membership.id} className="flex items-center gap-2.5">
                      <Avatar name={membership.user.name} color={membership.user.avatarColor} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-medium">{membership.user.name}</p>
                        <p className="truncate text-[10.5px] text-muted">{membership.user.email}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>خلاصه</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[12px]">
              <Row label="ارزش قرارداد فعال" value={formatMoney(contractTotal, "IRT", true)} />
              <Row label="تعداد پروژه" value={faNum(client.projects.length)} />
              <Row label="تأییدها" value={`${faNum(client.approvals.length)} (در انتظار)`} />
              <Row label="مخاطبان" value={faNum(client.contacts.length)} />
              {client.notes ? (
                <p className="whitespace-pre-line border-t border-border pt-2 text-[11.5px] leading-6 text-muted">{client.notes}</p>
              ) : null}
              {client.tags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 border-t border-border pt-2">
                  {client.tags.map((tag) => (
                    <Badge key={tag} tone="outline">{tag}</Badge>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted">{label}</span>
      <span className="tnum font-medium text-foreground-soft">{value}</span>
    </div>
  );
}
