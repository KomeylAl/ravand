"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound } from "lucide-react";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FormError, Input } from "@/components/ui/input";
import { createApiKeyAction } from "@/server/actions/integrations";

export function CreateApiKey() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [scopes, setScopes] = React.useState<string[]>(["read"]);
  const [error, setError] = React.useState<string | null>(null);
  const [token, setToken] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();
  const [copied, setCopied] = React.useState(false);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      setError(null);
      const result = await createApiKeyAction({ name: form.get("name"), scopes });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setToken((result.data as { token: string }).token);
      router.refresh();
    });
  }

  return (
    <>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <KeyRound className="size-3.5" />
        کلید API جدید
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) {
            setToken(null);
            setError(null);
            setScopes(["read"]);
            setCopied(false);
          }
          setOpen(next);
        }}
      >
        <DialogContent size="sm">
          {token ? (
            <>
              <DialogHeader>
                <DialogTitle>کلید ساخته شد</DialogTitle>
                <DialogDescription>
                  این کلید فقط یک‌بار نمایش داده می‌شود. آن را در محل امن نگه دارید؛ سرور فقط هش آن را ذخیره کرده است.
                </DialogDescription>
              </DialogHeader>
              <DialogBody>
                <div className="flex items-center gap-2 rounded-md border border-warning/30 bg-warning-soft p-2">
                  <code dir="ltr" className="min-w-0 flex-1 break-all text-[10.5px] text-warning">{token}</code>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      await navigator.clipboard.writeText(token);
                      setCopied(true);
                    }}
                  >
                    <Copy className="size-3.5" />
                    {copied ? "کپی شد" : "کپی"}
                  </Button>
                </div>
              </DialogBody>
              <DialogFooter>
                <Button type="button" onClick={() => setOpen(false)}>بستن</Button>
              </DialogFooter>
            </>
          ) : (
            <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
              <DialogHeader>
                <DialogTitle>ساخت کلید API</DialogTitle>
                <DialogDescription>دسترسی کلید را با حداقل دامنه لازم تعیین کنید.</DialogDescription>
              </DialogHeader>
              <DialogBody className="space-y-3">
                <FormError message={error} />
                <Field label="نام کلید" htmlFor="key-name" required>
                  <Input id="key-name" name="name" placeholder="مثلاً GitHub Actions" required />
                </Field>
                <div className="space-y-1.5">
                  <p className="text-[12.5px] font-medium text-foreground-soft">دامنه دسترسی</p>
                  {[
                    { value: "read", label: "خواندن", description: "دسترسی به داده‌های سازمان" },
                    { value: "write", label: "نوشتن", description: "ایجاد و تغییر داده (با همان قواعد RBAC)" },
                  ].map((scope) => (
                    <label key={scope.value} className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-2">
                      <Checkbox
                        checked={scopes.includes(scope.value)}
                        onCheckedChange={(value) =>
                          setScopes((current) =>
                            value === true ? [...current, scope.value] : current.filter((s) => s !== scope.value),
                          )
                        }
                        className="mt-0.5"
                      />
                      <span>
                        <span className="block text-[12px] font-medium">{scope.label}</span>
                        <span className="block text-[10px] text-muted">{scope.description}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </DialogBody>
              <DialogFooter>
                <Button type="submit" loading={pending} disabled={scopes.length === 0}>ساخت کلید</Button>
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>انصراف</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
