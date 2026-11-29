"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Copy, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FormError, Input, NativeSelect } from "@/components/ui/input";
import { inviteMemberAction } from "@/server/actions/organizations";
import { ROLE_META } from "@/lib/labels";

export function InviteMember({
  clients,
  autoOpen,
  autoOpenCloseHref,
}: {
  clients: { id: string; name: string }[];
  autoOpen?: boolean;
  autoOpenCloseHref?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(Boolean(autoOpen));
  const [role, setRole] = React.useState("MEMBER");
  const [error, setError] = React.useState<string | null>(null);
  const [acceptUrl, setAcceptUrl] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();
  const [copied, setCopied] = React.useState(false);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      setError(null);
      const result = await inviteMemberAction({
        email: form.get("email"),
        role,
        clientId: role === "CLIENT" ? form.get("clientId") : null,
        jobTitle: form.get("jobTitle"),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const data = result.data as { acceptUrl: string };
      setAcceptUrl(data.acceptUrl);
      router.refresh();
    });
  }

  function close(next: boolean) {
    if (!next) {
      setAcceptUrl(null);
      setError(null);
      setCopied(false);
      if (autoOpen && autoOpenCloseHref) {
        router.replace(autoOpenCloseHref, { scroll: false });
      }
    }
    setOpen(next);
  }

  return (
    <>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <UserPlus className="size-3.5" />
        دعوت عضو
      </Button>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent size="sm">
          {acceptUrl ? (
            <>
              <DialogHeader>
                <DialogTitle>دعوت ثبت شد</DialogTitle>
                <DialogDescription>
                  این لینک را برای فرد دعوت‌شده بفرستید. تا زمان پذیرش، در فهرست دعوت‌های در انتظار می‌ماند.
                </DialogDescription>
              </DialogHeader>
              <DialogBody className="space-y-2">
                <div className="flex items-center gap-1.5 rounded-md border border-border bg-surface-2 p-2">
                  <code dir="ltr" className="min-w-0 flex-1 truncate text-[10.5px]">{acceptUrl}</code>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      await navigator.clipboard.writeText(acceptUrl);
                      setCopied(true);
                    }}
                  >
                    <Copy className="size-3.5" />
                    {copied ? "کپی شد" : "کپی"}
                  </Button>
                </div>
                <p className="text-[10.5px] leading-5 text-muted">
                  اگر سرویس ایمیل تنظیم نشده باشد، ارسال دستی این لینک روش فعال‌سازی دعوت است.
                </p>
              </DialogBody>
              <DialogFooter>
                <Button type="button" onClick={() => close(false)}>بستن</Button>
              </DialogFooter>
            </>
          ) : (
            <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
              <DialogHeader>
                <DialogTitle>دعوت عضو جدید</DialogTitle>
                <DialogDescription>نقش و دسترسی‌ها از ابتدا مشخص می‌شود؛ هرگز به داده سازمان دیگری دسترسی نخواهد داشت.</DialogDescription>
              </DialogHeader>
              <DialogBody className="space-y-3">
                <FormError message={error} />
                <Field label="ایمیل" htmlFor="invite-email" required>
                  <Input id="invite-email" name="email" type="email" required dir="ltr" placeholder="name@company.com" />
                </Field>
                <Field label="نقش" htmlFor="invite-role">
                  <NativeSelect id="invite-role" value={role} onChange={(event) => setRole(event.target.value)}>
                    {(["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD", "MEMBER", "CLIENT", "GUEST"] as const).map((value) => (
                      <option key={value} value={value}>{ROLE_META[value].label}</option>
                    ))}
                  </NativeSelect>
                </Field>
                {role === "CLIENT" ? (
                  <Field label="مشتری مرتبط" htmlFor="invite-client" required>
                    <NativeSelect id="invite-client" name="clientId" required>
                      <option value="">انتخاب مشتری…</option>
                      {clients.map((client) => (
                        <option key={client.id} value={client.id}>{client.name}</option>
                      ))}
                    </NativeSelect>
                  </Field>
                ) : null}
                <Field label="سِمت (اختیاری)" htmlFor="invite-job">
                  <Input id="invite-job" name="jobTitle" placeholder="مثلاً طراح محصول" />
                </Field>
              </DialogBody>
              <DialogFooter>
                <Button type="submit" loading={pending}>ارسال دعوت</Button>
                <Button type="button" variant="secondary" onClick={() => close(false)}>انصراف</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
