"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col items-center justify-center px-4 py-16 text-center">
      <div className="mb-4 grid size-12 place-items-center rounded-xl bg-danger-soft text-danger">
        <AlertTriangle className="size-5" />
      </div>
      <h1 className="text-[18px] font-semibold">مشکلی در نمایش این صفحه پیش آمد</h1>
      <p className="mt-2 text-[13px] leading-6 text-muted">
        ممکن است دسترسی شما به این بخش تغییر کرده باشد یا خطای موقتی رخ داده باشد. دوباره تلاش کنید یا به داشبورد بازگردید.
      </p>
      {process.env.NODE_ENV !== "production" ? (
        <code dir="ltr" className="mt-3 max-w-full break-all rounded bg-surface-3 px-2 py-1 text-[10.5px] text-muted">
          {error.message}
        </code>
      ) : null}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Button type="button" onClick={reset}>تلاش دوباره</Button>
        <Button asChild variant="secondary">
          <Link href="/dashboard">بازگشت به داشبورد</Link>
        </Button>
      </div>
    </div>
  );
}
