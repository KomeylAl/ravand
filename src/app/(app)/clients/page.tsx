import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Building2, Mail, Plus, Search, Users } from "lucide-react";
import { requireOrgContext, can } from "@/server/auth/context";
import { listClients } from "@/server/services/clients";
import { PageHeader } from "@/components/ui/page";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AvatarGroup } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { DialogForm } from "@/components/app/dialog-form";
import { createClientAction } from "@/server/actions/clients";
import { formatMoney } from "@/lib/format";
import { faNum } from "@/lib/jalali";

export const instant = false;

export const metadata: Metadata = { title: "مشتریان" };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const ctx = await requireOrgContext();
  const { q } = await searchParams;
  const clients = await listClients(ctx, q?.trim() || undefined);
  const totalValue = clients.reduce((sum, client) => sum + client.contractValue, 0);

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="مشتریان"
        description="مشتریان، پورتال، مخاطبان و ارزش قراردادها."
        actions={
          can(ctx, "client.create") ? (
            <DialogForm
              triggerLabel="مشتری جدید"
              triggerIcon={<Plus className="size-3.5" />}
              title="ثبت مشتری"
              submitLabel="ثبت مشتری"
              fields={[
                { name: "name", label: "نام مشتری", type: "text", required: true },
                { name: "company", label: "شرکت", type: "text" },
                { name: "email", label: "ایمیل", type: "email" },
                { name: "phone", label: "تلفن", type: "text" },
                { name: "notes", label: "یادداشت داخلی", type: "textarea", full: true },
                { name: "tags", label: "برچسب‌ها", type: "tags", full: true, hint: "با Enter جدا کنید." },
                { name: "isCompany", label: "مشتری حقوقی است", type: "checkbox", defaultValue: false },
                { name: "portalEnabled", label: "پورتال مشتری فعال باشد", type: "checkbox", defaultValue: true },
              ]}
              action={createClientAction}
              wide
            />
          ) : null
        }
      />

      <form action="/clients" className="mb-5 flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
          <Input name="q" defaultValue={q ?? ""} placeholder="جستجوی نام، شرکت یا ایمیل…" className="ps-8" />
        </div>
        <Button type="submit" variant="secondary">جستجو</Button>
        {q ? (
          <Button asChild variant="ghost">
            <Link href="/clients">پاک کردن</Link>
          </Button>
        ) : null}
      </form>

      {clients.length === 0 ? (
        <EmptyState
          title={q ? "مشتری‌ای یافت نشد" : "هنوز مشتری ثبت نشده است"}
          description={q ? "عبارت جستجو را تغییر دهید." : "برای شروع، اولین مشتری سازمان را ثبت کنید."}
        />
      ) : (
        <>
          <p className="mb-3 flex flex-wrap items-center gap-2 text-[12px] text-muted">
            <span>{faNum(clients.length)} مشتری</span>
            <span>·</span>
            <span>ارزش قرارداد فعال: {formatMoney(totalValue, "IRT", true)}</span>
          </p>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {clients.map((client) => (
              <Link key={client.id} href={`/clients/${client.id}`} className="group block">
                <Card className="h-full transition-colors hover:border-border-strong">
                  <CardContent className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate text-[14px] font-semibold text-foreground">{client.name}</h2>
                        <p className="flex items-center gap-1 text-[11.5px] text-muted">
                          {client.company ? (
                            <>
                              <Building2 className="size-3" />
                              {client.company}
                            </>
                          ) : (
                            "شخص حقیقی"
                          )}
                        </p>
                      </div>
                      <ArrowUpRight className="size-4 text-muted opacity-0 transition-opacity group-hover:opacity-100" />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {client.portalEnabled ? <Badge tone="success">پورتال فعال</Badge> : <Badge tone="neutral">پورتال غیرفعال</Badge>}
                      {client.tags.slice(0, 3).map((tag) => (
                        <Badge key={tag} tone="outline">{tag}</Badge>
                      ))}
                    </div>

                    {client.email ? (
                      <p className="flex items-center gap-1.5 truncate text-[11.5px] text-muted">
                        <Mail className="size-3" />
                        {client.email}
                      </p>
                    ) : null}

                    <div className="flex items-center justify-between border-t border-border pt-3 text-[11.5px]">
                      <span className="flex items-center gap-1 text-muted">
                        <Users className="size-3" />
                        {faNum(client._count.projects)} پروژه · {faNum(client.projects.length)} فعال
                      </span>
                      <span className="tnum font-medium text-foreground-soft">
                        {formatMoney(client.contractValue, "IRT", true)}
                      </span>
                    </div>

                    {client.portalUsers.length > 0 ? (
                      <AvatarGroup
                        people={client.portalUsers.map((m) => ({ name: m.user.name, color: m.user.avatarColor }))}
                        max={4}
                      />
                    ) : (
                      <p className="text-[10.5px] text-muted">کاربر پورتال ندارد.</p>
                    )}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
