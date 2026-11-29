"use server";

import { revalidatePath } from "next/cache";
import { action, validationError } from "@/lib/errors";
import { clientSchema, cuid } from "@/lib/validation";
import { requireOrgContext } from "@/server/auth/context";
import {
  addClientContact,
  createClient,
  deleteClient,
  deleteClientContact,
  updateClient,
} from "@/server/services/clients";

export async function createClientAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = clientSchema.parse(input);
    const client = await createClient(ctx, data);
    revalidatePath("/clients");
    return { id: client.id };
  });
}

export async function updateClientAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const parsed = clientSchema.extend({ id: cuid }).parse(input);
    const client = await updateClient(ctx, parsed);
    revalidatePath("/clients");
    revalidatePath(`/clients/${client.id}`);
    return { id: client.id };
  });
}

export async function deleteClientAction(clientId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await deleteClient(ctx, clientId);
    revalidatePath("/clients");
    return { ok: true };
  });
}

export async function addClientContactAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = input as { clientId?: string; name?: string; email?: string; phone?: string; role?: string };
    if (!data?.clientId || !data?.name) throw validationError("اطلاعات مخاطب کامل نیست.");
    const contact = await addClientContact(ctx, {
      clientId: data.clientId,
      name: data.name,
      email: data.email ?? null,
      phone: data.phone ?? null,
      role: data.role ?? null,
    });
    revalidatePath(`/clients/${data.clientId}`);
    return { id: contact.id };
  });
}

export async function deleteClientContactAction(clientId: string, contactId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await deleteClientContact(ctx, contactId);
    revalidatePath(`/clients/${clientId}`);
    return { ok: true };
  });
}
