"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { FormError } from "@/components/ui/input";
import { uploadFileAction } from "@/server/actions/collaboration";

export function FileUpload({
  projectId,
  taskId,
  milestoneId,
  clientVisibleDefault = false,
  label = "بارگذاری فایل",
  triggerVariant = "secondary",
}: {
  projectId?: string;
  taskId?: string;
  milestoneId?: string;
  clientVisibleDefault?: boolean;
  label?: string;
  triggerVariant?: "primary" | "secondary";
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [visible, setVisible] = React.useState(clientVisibleDefault);
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file) {
      setError("یک فایل انتخاب کنید.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError("حجم فایل نباید بیش از ۲۰ مگابایت باشد.");
      return;
    }
    const formData = new FormData();
    formData.set("file", file);
    if (projectId) formData.set("projectId", projectId);
    if (taskId) formData.set("taskId", taskId);
    if (milestoneId) formData.set("milestoneId", milestoneId);
    if (visible) formData.set("clientVisible", "true");

    startTransition(async () => {
      setError(null);
      const result = await uploadFileAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDone(true);
      router.refresh();
      setTimeout(() => {
        setOpen(false);
        setDone(false);
        setFile(null);
        if (inputRef.current) inputRef.current.value = "";
      }, 600);
    });
  };

  return (
    <>
      <Button type="button" variant={triggerVariant} size="sm" onClick={() => setOpen(true)}>
        <Upload className="size-4" />
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="sm">
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader>
              <DialogTitle>بارگذاری فایل</DialogTitle>
              <DialogDescription>حداکثر ۲۰ مگابایت — تصویر، PDF، متن، آفیس، ZIP یا ویدیو.</DialogDescription>
            </DialogHeader>
            <DialogBody>
              {done ? (
                <div role="status" className="rounded-md border border-success/25 bg-success-soft px-3 py-2 text-[13px] text-success">
                  فایل با موفقیت بارگذاری شد.
                </div>
              ) : null}
              <FormError message={error} />
              <input
                ref={inputRef}
                type="file"
                required
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                className="block w-full cursor-pointer rounded-md border border-border-strong bg-surface px-3 py-2 text-[12px] file:me-3 file:cursor-pointer file:rounded file:border-0 file:bg-primary-soft file:px-2.5 file:py-1 file:text-[11px] file:text-primary-strong"
                aria-label="انتخاب فایل"
              />
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-[12.5px] text-foreground-soft">
                <Checkbox checked={visible} onCheckedChange={(value) => setVisible(value === true)} />
                نمایش فایل در پورتال مشتری
              </label>
            </DialogBody>
            <DialogFooter>
              <Button type="submit" loading={pending} disabled={done}>بارگذاری</Button>
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>انصراف</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
