"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { acceptInviteAction } from "@/server/actions/organizations";
import { loginAndAcceptInviteAction } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/input";
import { useActionState } from "react";
import type { AuthState } from "@/server/actions/auth";

export function AcceptInviteButton({ token, loggedIn }: { token: string; loggedIn: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  function accept() {
    startTransition(async () => {
      const result = await acceptInviteAction(token);
      if (result.ok) {
        toast.success("به سازمان پیوستید.");
        router.push("/dashboard");
      } else {
        toast.error(result.error);
      }
    });
  }

  if (!loggedIn) return null;
  return (
    <Button className="h-10 w-full" loading={pending} onClick={accept}>
      پیوستن به سازمان
    </Button>
  );
}

const initialState: AuthState = {};

export function InviteLoginForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(loginAndAcceptInviteAction, initialState);
  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="inviteToken" value={token} />
      {state.error ? <FormError message={state.error} /> : null}
      <Field label="ایمیل" htmlFor="invite-email" error={state.fieldErrors?.email}>
        <Input id="invite-email" name="email" type="email" dir="ltr" className="h-10 text-start" required />
      </Field>
      <Field label="رمز عبور" htmlFor="invite-password" error={state.fieldErrors?.password}>
        <Input id="invite-password" name="password" type="password" className="h-10" required />
      </Field>
      <Button type="submit" className="h-10 w-full" loading={pending}>
        ورود و پذیرش دعوت
      </Button>
    </form>
  );
}
