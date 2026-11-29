"use server";

import { revalidatePath } from "next/cache";
import { action } from "@/lib/errors";
import {
  budgetCategorySchema,
  expenseDecisionSchema,
  expenseSchema,
  timeEntrySchema,
} from "@/lib/validation";
import { requireOrgContext } from "@/server/auth/context";
import {
  createBudgetCategory,
  createExpense,
  decideExpense,
  deleteBudgetCategory,
  deleteTimeEntry,
  logTime,
} from "@/server/services/finance";

export async function logTimeAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = timeEntrySchema.parse(input);
    const entry = await logTime(ctx, data);
    revalidatePath(`/projects/${entry.projectId}/finance`);
    revalidatePath(`/projects/${entry.projectId}`);
    revalidatePath("/reports");
    revalidatePath("/my-work");
    return { id: entry.id };
  });
}

export async function deleteTimeEntryAction(projectId: string, entryId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await deleteTimeEntry(ctx, entryId);
    revalidatePath(`/projects/${projectId}/finance`);
    revalidatePath("/reports");
    return { ok: true };
  });
}

export async function createExpenseAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = expenseSchema.parse(input);
    const expense = await createExpense(ctx, data);
    revalidatePath(`/projects/${expense.projectId}/finance`);
    revalidatePath("/reports");
    return { id: expense.id };
  });
}

export async function decideExpenseAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = expenseDecisionSchema.parse(input);
    const expense = await decideExpense(ctx, data);
    revalidatePath(`/projects/${expense.projectId}/finance`);
    revalidatePath("/reports");
    return { status: expense.status };
  });
}

export async function createBudgetCategoryAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = budgetCategorySchema.parse(input);
    await createBudgetCategory(ctx, data);
    revalidatePath(`/projects/${data.projectId}/finance`);
    return { ok: true };
  });
}

export async function deleteBudgetCategoryAction(projectId: string, categoryId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await deleteBudgetCategory(ctx, categoryId);
    revalidatePath(`/projects/${projectId}/finance`);
    return { ok: true };
  });
}
