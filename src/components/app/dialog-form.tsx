"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button, type ButtonProps } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FormError, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { JalaliDatePicker, JalaliDateTimePicker } from "@/components/ui/date-picker";
import { toLatinDigits } from "@/lib/jalali";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/lib/errors";

export type FormOption = { value: string; label: string };

export type FormFieldDef = {
  name: string;
  label: string;
  type:
    | "text"
    | "email"
    | "password"
    | "number"
    | "textarea"
    | "select"
    | "date"
    | "datetime"
    | "checkbox"
    | "checkboxes"
    | "tags"
    | "color"
    | "hidden";
  placeholder?: string;
  hint?: string;
  required?: boolean;
  defaultValue?: string | boolean | string[] | null;
  options?: FormOption[];
  full?: boolean;
  min?: number;
  max?: number;
  step?: number | string;
  rows?: number;
  disabled?: boolean;
};

type FormValue = string | boolean | string[];

function initialValues(fields: FormFieldDef[]): Record<string, FormValue> {
  const values: Record<string, FormValue> = {};
  for (const field of fields) {
    if (field.type === "checkboxes" || field.type === "tags") {
      values[field.name] = Array.isArray(field.defaultValue) ? [...field.defaultValue] : [];
    } else if (field.type === "checkbox") {
      values[field.name] = Boolean(field.defaultValue);
    } else {
      values[field.name] = typeof field.defaultValue === "string" ? field.defaultValue : "";
    }
  }
  return values;
}

export function DialogForm({
  triggerLabel,
  triggerVariant = "primary",
  triggerSize = "sm",
  triggerIcon,
  triggerClassName,
  title,
  description,
  submitLabel = "ذخیره",
  fields,
  action,
  hidden,
  autoOpen,
  autoOpenCloseHref,
  onSuccess,
  successMessage = "با موفقیت ذخیره شد.",
  wide,
}: {
  triggerLabel: React.ReactNode;
  triggerVariant?: ButtonProps["variant"];
  triggerSize?: ButtonProps["size"];
  triggerIcon?: React.ReactNode;
  triggerClassName?: string;
  title: string;
  description?: string;
  submitLabel?: string;
  fields: FormFieldDef[];
  action: (payload: Record<string, unknown>) => Promise<ActionResult<unknown>>;
  hidden?: Record<string, string | number | boolean | string[]>;
  autoOpen?: boolean;
  /** URL to return to when an auto-opened dialog closes, so it can open again later. */
  autoOpenCloseHref?: string;
  onSuccess?: (data: unknown) => void;
  successMessage?: string;
  wide?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(Boolean(autoOpen));
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});
  const [done, setDone] = React.useState<string | null>(null);

  const [values, setValues] = React.useState<Record<string, FormValue>>(() => initialValues(fields));

  const reset = React.useCallback(() => {
    setValues(initialValues(fields));
    setError(null);
    setFieldErrors({});
    setDone(null);
  }, [fields]);

  const openDialog = React.useCallback(() => {
    reset();
    setOpen(true);
  }, [reset]);

  const close = React.useCallback(() => {
    setOpen(false);
    reset();
    if (autoOpen && autoOpenCloseHref) {
      router.replace(autoOpenCloseHref, { scroll: false });
    }
  }, [autoOpen, autoOpenCloseHref, reset, router]);

  const set = (name: string, value: FormValue) => {
    setValues((prev) => ({ ...prev, [name]: value }));
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload: Record<string, unknown> = { ...hidden };
    for (const field of fields) {
      let value = values[field.name];
      if (field.type === "hidden") continue;
      if (typeof value === "string") value = toLatinDigits(value).trim();
      if (field.type === "number") {
        payload[field.name] = value === "" ? undefined : Number(value);
      } else if (field.type === "checkbox") {
        payload[field.name] = Boolean(value);
      } else if (field.type === "checkboxes" || field.type === "tags") {
        payload[field.name] = value;
      } else if (field.type === "date") {
        payload[field.name] = value === "" ? null : value;
      } else if (field.type === "datetime") {
        payload[field.name] = value === "" ? null : String(value);
      } else {
        payload[field.name] = value;
      }
    }

    startTransition(async () => {
      setError(null);
      setFieldErrors({});
      const result = await action(payload);
      if (!result.ok) {
        setError(result.error);
        setFieldErrors(result.details ?? {});
        return;
      }
      setDone(successMessage);
      onSuccess?.(result.data);
      router.refresh();
      setTimeout(() => {
        setDone(null);
        close();
      }, 450);
    });
  };

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        size={triggerSize}
        className={cn(triggerClassName)}
        onClick={openDialog}
      >
        {triggerIcon}
        {triggerLabel}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (next) openDialog();
          else close();
        }}
      >
        <DialogContent size={wide ? "lg" : "md"} aria-describedby={description ? "dialog-desc" : undefined}>
          <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              {description ? <DialogDescription id="dialog-desc">{description}</DialogDescription> : null}
            </DialogHeader>
            <DialogBody>
              {done ? (
                <div role="status" className="rounded-md border border-success/25 bg-success-soft px-3 py-2 text-[13px] text-success">
                  {done}
                </div>
              ) : null}
              <FormError message={error} />
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.map((field) => {
                  if (field.type === "hidden") return null;
                  const id = `field-${field.name}`;
                  const value = values[field.name];
                  const errorText = fieldErrors[field.name]?.[0];
                  return (
                    <Field
                      key={field.name}
                      label={field.label}
                      htmlFor={id}
                      required={field.required}
                      hint={field.hint}
                      error={errorText}
                      className={cn(field.full && "sm:col-span-2")}
                    >
                      {field.type === "textarea" ? (
                        <Textarea
                          id={id}
                          name={field.name}
                          value={String(value ?? "")}
                          onChange={(event) => set(field.name, event.target.value)}
                          placeholder={field.placeholder}
                          required={field.required}
                          rows={field.rows ?? 3}
                          disabled={field.disabled}
                        />
                      ) : field.type === "select" ? (
                        <NativeSelect
                          id={id}
                          name={field.name}
                          value={String(value ?? "")}
                          onChange={(event) => set(field.name, event.target.value)}
                          disabled={field.disabled}
                        >
                          <option value="">{field.placeholder ?? "انتخاب کنید…"}</option>
                          {field.options?.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </NativeSelect>
                      ) : field.type === "date" ? (
                        <JalaliDatePicker
                          id={id}
                          value={String(value ?? "") || null}
                          onChange={(iso) => set(field.name, iso ?? "")}
                          disabled={field.disabled}
                        />
                      ) : field.type === "datetime" ? (
                        <JalaliDateTimePicker
                          id={id}
                          value={String(value ?? "") || null}
                          onChange={(iso) => set(field.name, iso ?? "")}
                          disabled={field.disabled}
                        />
                      ) : field.type === "checkbox" ? (
                        <label className="flex cursor-pointer items-center gap-2 py-1.5 text-[13px] text-foreground-soft">
                          <Checkbox
                            checked={Boolean(value)}
                            onCheckedChange={(checked) => set(field.name, checked === true)}
                          />
                          <span>{field.placeholder ?? field.label}</span>
                        </label>
                      ) : field.type === "checkboxes" ? (
                        <div className="scrollbar-thin grid max-h-44 gap-1 overflow-y-auto rounded-md border border-border bg-surface-2 p-2">
                          {field.options?.length ? (
                            field.options.map((option) => {
                              const list = Array.isArray(value) ? value : [];
                              const checked = list.includes(option.value);
                              return (
                                <label
                                  key={option.value}
                                  className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[12.5px] text-foreground-soft hover:bg-surface-3"
                                >
                                  <Checkbox
                                    checked={checked}
                                    onCheckedChange={(next) =>
                                      set(
                                        field.name,
                                        next === true
                                          ? [...list, option.value]
                                          : list.filter((item) => item !== option.value),
                                      )
                                    }
                                  />
                                  <span>{option.label}</span>
                                </label>
                              );
                            })
                          ) : (
                            <p className="px-1 py-1 text-[12px] text-muted">گزینه‌ای موجود نیست.</p>
                          )}
                        </div>
                      ) : field.type === "tags" ? (
                        <Input
                          id={id}
                          name={field.name}
                          value={Array.isArray(value) ? value.join("، ") : ""}
                          onChange={(event) =>
                            set(
                              field.name,
                              event.target.value
                                .split(/[،,]/)
                                .map((item) => item.trim())
                                .filter(Boolean),
                            )
                          }
                          placeholder={field.placeholder ?? "با ویرگول جدا کنید"}
                          disabled={field.disabled}
                        />
                      ) : (
                        <Input
                          id={id}
                          name={field.name}
                          type={field.type === "color" ? "text" : field.type}
                          value={String(value ?? "")}
                          onChange={(event) => set(field.name, event.target.value)}
                          placeholder={field.placeholder}
                          required={field.required}
                          disabled={field.disabled}
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          dir={field.type === "email" || field.type === "password" || field.type === "color" ? "ltr" : undefined}
                        />
                      )}
                    </Field>
                  );
                })}
              </div>
            </DialogBody>
            <DialogFooter>
              <Button type="submit" loading={pending} disabled={Boolean(done)}>
                {submitLabel}
              </Button>
              <Button type="button" variant="secondary" onClick={close} disabled={pending}>
                انصراف
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
