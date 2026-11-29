import { z } from "zod";
import { toLatinDigits } from "./jalali";

/* ------------------------------------------------------------------ */
/* Reusable primitives                                                 */
/* ------------------------------------------------------------------ */

export const cuid = z.string().trim().min(1, "شناسه نامعتبر است.");

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: "ایمیل معتبر وارد کنید." }));

export const password = z
  .string()
  .min(8, "رمز عبور باید حداقل ۸ کاراکتر باشد.")
  .max(100, "رمز عبور بیش از حد طولانی است.");

export const personName = z
  .string()
  .trim()
  .min(2, "نام باید حداقل ۲ حرف باشد.")
  .max(80, "نام بیش از حد طولانی است.");

const numericString = z.preprocess((value) => {
  if (typeof value === "string") {
    const normalized = toLatinDigits(value).replace(/[,\s٬]/g, "");
    if (normalized === "") return null;
    return normalized;
  }
  return value;
}, z.coerce.number());

export const moneyAmount = numericString.pipe(
  z.number({ message: "مبلغ نامعتبر است." }).min(0, "مبلغ نمی‌تواند منفی باشد.").max(1e15),
);

export const minutesAmount = numericString.pipe(
  z.number().int("زمان باید دقیقه کامل باشد.").min(0).max(60 * 24 * 365),
);

export const optionalText = z
  .string()
  .trim()
  .max(5000, "متن بیش از حد طولانی است.")
  .optional()
  .transform((v) => (v ? v : null));

const nullableDate = z.preprocess((value) => {
  if (value === "" || value === null || value === undefined) return null;
  return value;
}, z.coerce.date({ message: "تاریخ نامعتبر است." }).nullable());

export const dateOnly = nullableDate;

/* Partial-update variants: an omitted key must stay `undefined` so the
   service leaves that column untouched instead of resetting it to null. */
const clearableText = z.preprocess(
  (value) => (value === "" || value === null ? null : value),
  z.string().trim().max(5000, "متن بیش از حد طولانی است.").nullable().optional(),
);

const clearableDate = z.preprocess(
  (value) => (value === "" || value === null ? null : value),
  z.coerce.date({ message: "تاریخ نامعتبر است." }).nullable().optional(),
);

const clearableId = z.preprocess(
  (value) => (value === "" || value === null ? null : value),
  z.string().trim().nullable().optional(),
);

export const nullableId = z.preprocess(
  (value) => (value === "" || value === undefined ? null : value),
  z.string().trim().nullable(),
);

export const primaryColor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "رنگ نامعتبر است.")
  .default("#0f766e");

/* ------------------------------------------------------------------ */
/* Identity                                                            */
/* ------------------------------------------------------------------ */

export const registerSchema = z.object({
  name: personName,
  email,
  password,
  inviteToken: z.string().trim().optional(),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "رمز عبور را وارد کنید."),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10, "لینک بازیابی نامعتبر است."),
    password,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "تکرار رمز عبور مطابقت ندارد.",
    path: ["confirmPassword"],
  });

export const profileSchema = z.object({
  name: personName,
  jobTitle: z.string().trim().max(80).optional().transform((v) => v || null),
  phone: z.string().trim().max(30).optional().transform((v) => v || null),
  timezone: z.string().trim().min(1),
  locale: z.enum(["fa-IR", "en-US"]),
});

/* ------------------------------------------------------------------ */
/* Organization                                                        */
/* ------------------------------------------------------------------ */

const orgSlug = z
  .string()
  .trim()
  .min(2, "شناسه کوتاه حداقل ۲ حرف است.")
  .max(40, "شناسه کوتاه حداکثر ۴۰ حرف است.")
  .regex(/^[a-z0-9-]+$/, "فقط حروف کوچک انگلیسی، عدد و خط تیره مجاز است.");

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, "نام سازمان را وارد کنید.").max(80),
  slug: orgSlug.optional(),
  currency: z.enum(["IRT", "IRR", "USD", "EUR"]).default("IRT"),
  timezone: z.string().trim().default("Asia/Tehran"),
  workingDays: z.array(z.number().int().min(0).max(6)).min(1, "حداقل یک روز کاری انتخاب کنید.").default([0, 1, 2, 3, 4, 5]),
  workdayStart: z.coerce.number().int().min(0).max(1439).default(540),
  workdayEnd: z.coerce.number().int().min(0).max(1440).default(1080),
});

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(80),
  timezone: z.string().trim().min(1),
  currency: z.enum(["IRT", "IRR", "USD", "EUR"]),
  locale: z.enum(["fa-IR", "en-US"]).default("fa-IR"),
  calendarSystem: z.enum(["jalali", "gregorian"]).default("jalali"),
  workingDays: z.array(z.number().int().min(0).max(6)).min(1),
  workdayStart: z.coerce.number().int().min(0).max(1439),
  workdayEnd: z.coerce.number().int().min(0).max(1440),
  settings: z
    .object({
      ai: z.boolean().default(true),
      clientPortal: z.boolean().default(true),
      finance: z.boolean().default(true),
      timeTracking: z.boolean().default(true),
      gantt: z.boolean().default(true),
      integrations: z.boolean().default(false),
    })
    .optional(),
});

export const inviteMemberSchema = z.object({
  email,
  role: z.enum(["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD", "MEMBER", "CLIENT", "GUEST"]),
  clientId: nullableId.optional(),
  jobTitle: z.string().trim().max(80).optional().transform((v) => v || null),
});

export const updateMemberSchema = z.object({
  membershipId: cuid,
  role: z.enum(["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD", "MEMBER", "CLIENT", "GUEST"]).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  jobTitle: z.string().trim().max(80).optional().transform((v) => v || null),
  capacityHoursPerWeek: z.coerce.number().int().min(0).max(80).optional(),
  clientId: nullableId.optional(),
});

/* ------------------------------------------------------------------ */
/* Teams                                                               */
/* ------------------------------------------------------------------ */

export const teamSchema = z.object({
  name: z.string().trim().min(2, "نام تیم را وارد کنید.").max(60),
  description: optionalText,
  color: primaryColor,
  capacityHoursPerWeek: z.coerce.number().int().min(0).max(400).default(40),
  leadId: nullableId,
  memberIds: z.array(cuid).default([]),
});

export const teamMemberSchema = z.object({
  teamId: cuid,
  userId: cuid,
  role: z.enum(["LEAD", "MEMBER"]).default("MEMBER"),
});

/* ------------------------------------------------------------------ */
/* Clients                                                             */
/* ------------------------------------------------------------------ */

export const clientSchema = z.object({
  name: z.string().trim().min(2, "نام مشتری را وارد کنید.").max(80),
  company: z.string().trim().max(80).optional().transform((v) => v || null),
  email: z.union([z.literal(""), z.email({ message: "ایمیل معتبر وارد کنید." })]).optional().transform((v) => v || null),
  phone: z.string().trim().max(30).optional().transform((v) => v || null),
  notes: optionalText,
  tags: z.array(z.string().trim().max(30)).max(10).default([]),
  isCompany: z.boolean().default(false),
  portalEnabled: z.boolean().default(true),
});

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export const projectSchema = z.object({
  name: z.string().trim().min(2, "نام پروژه را وارد کنید.").max(100),
  key: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "کلید پروژه حداقل ۲ حرف است.")
    .max(10, "کلید پروژه حداکثر ۱۰ حرف است.")
    .regex(/^[A-Z0-9]+$/, "کلید فقط شامل حروف انگلیسی و عدد است."),
  description: optionalText,
  status: z.enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"]).default("PLANNING"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  visibility: z.enum(["ORGANIZATION", "RESTRICTED"]).default("ORGANIZATION"),
  color: primaryColor,
  clientId: nullableId,
  teamId: nullableId,
  managerId: nullableId,
  startDate: dateOnly,
  dueDate: dateOnly,
  contractValue: z.union([moneyAmount, z.null()]).optional(),
  plannedCost: z.union([moneyAmount, z.null()]).optional(),
  currency: z.enum(["IRT", "IRR", "USD", "EUR"]).default("IRT"),
  memberIds: z.array(cuid).default([]),
});

export const updateProjectSchema = z.object({
  id: cuid,
  name: z.string().trim().min(2, "نام پروژه را وارد کنید.").max(100).optional(),
  key: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "کلید پروژه حداقل ۲ حرف است.")
    .max(10, "کلید پروژه حداکثر ۱۰ حرف است.")
    .regex(/^[A-Z0-9]+$/, "کلید فقط شامل حروف انگلیسی و عدد است.")
    .optional(),
  description: clearableText,
  status: z.enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  visibility: z.enum(["ORGANIZATION", "RESTRICTED"]).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "رنگ نامعتبر است.").optional(),
  clientId: clearableId,
  teamId: clearableId,
  managerId: clearableId,
  startDate: clearableDate,
  dueDate: clearableDate,
  contractValue: z.union([moneyAmount, z.null()]).optional(),
  plannedCost: z.union([moneyAmount, z.null()]).optional(),
  currency: z.enum(["IRT", "IRR", "USD", "EUR"]).optional(),
  memberIds: z.array(cuid).optional(),
  /** Members the form was rendered with, so concurrent additions are never dropped. */
  knownMemberIds: z.array(cuid).optional(),
});

/* ------------------------------------------------------------------ */
/* Tasks                                                               */
/* ------------------------------------------------------------------ */

export const taskSchema = z.object({
  projectId: cuid,
  title: z.string().trim().min(2, "عنوان تسک را وارد کنید.").max(200),
  description: optionalText,
  statusId: nullableId,
  parentTaskId: nullableId,
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  assigneeId: nullableId,
  teamId: nullableId,
  milestoneId: nullableId,
  startDate: dateOnly,
  dueDate: dateOnly,
  estimateMinutes: minutesAmount.default(0),
  progress: z.coerce.number().int().min(0).max(100).default(0),
  clientVisible: z.boolean().default(false),
  labelIds: z.array(cuid).default([]),
  watcherIds: z.array(cuid).default([]),
});

export const updateTaskSchema = z.object({
  id: cuid,
  projectId: cuid.optional(),
  title: z.string().trim().min(2, "عنوان تسک را وارد کنید.").max(200).optional(),
  description: clearableText,
  statusId: clearableId,
  parentTaskId: clearableId,
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  assigneeId: clearableId,
  teamId: clearableId,
  milestoneId: clearableId,
  startDate: clearableDate,
  dueDate: clearableDate,
  estimateMinutes: minutesAmount.optional(),
  progress: z.coerce.number().int().min(0).max(100).optional(),
  clientVisible: z.boolean().optional(),
  labelIds: z.array(cuid).optional(),
  watcherIds: z.array(cuid).optional(),
});

export const moveTaskSchema = z.object({
  taskId: cuid,
  statusId: cuid,
  beforeTaskId: z.string().trim().nullable().optional(),
});

export const dependencySchema = z.object({
  fromTaskId: cuid,
  toTaskId: cuid,
  type: z
    .enum(["FINISH_TO_START", "START_TO_START", "FINISH_TO_FINISH", "START_TO_FINISH"])
    .default("FINISH_TO_START"),
});

/* ------------------------------------------------------------------ */
/* Milestones                                                          */
/* ------------------------------------------------------------------ */

export const milestoneSchema = z.object({
  projectId: cuid,
  name: z.string().trim().min(2, "نام مرحله را وارد کنید.").max(100),
  description: optionalText,
  dueDate: dateOnly,
  status: z.enum(["PLANNED", "IN_PROGRESS", "COMPLETED", "MISSED"]).default("PLANNED"),
  ownerId: nullableId,
});

/* ------------------------------------------------------------------ */
/* Comments, files, approvals                                          */
/* ------------------------------------------------------------------ */

export const commentSchema = z.object({
  entity: z.enum(["task", "project"]),
  entityId: cuid,
  body: z.string().trim().min(1, "متن دیدگاه خالی است.").max(5000, "دیدگاه بیش از حد طولانی است."),
  parentId: nullableId,
});

export const reactionSchema = z.object({
  commentId: cuid,
  emoji: z.enum(["👍", "❤️", "🎉", "👀", "🙏"]),
});

export const approvalRequestSchema = z.object({
  projectId: cuid,
  targetType: z.enum(["MILESTONE", "TASK", "FILE", "DELIVERABLE", "EXPENSE", "PROJECT"]),
  targetId: nullableId,
  title: z.string().trim().min(2, "عنوان درخواست را وارد کنید.").max(120),
  description: optionalText,
  clientId: nullableId,
});

export const approvalRespondSchema = z.object({
  approvalId: cuid,
  decision: z.enum(["APPROVED", "CHANGES_REQUESTED"]),
  note: z.string().trim().max(1000).optional().transform((v) => v || null),
});

/* ------------------------------------------------------------------ */
/* Finance                                                             */
/* ------------------------------------------------------------------ */

export const timeEntrySchema = z.object({
  projectId: cuid,
  taskId: nullableId,
  minutes: numericString.pipe(z.number().int().min(1, "زمان باید بیشتر از صفر باشد.").max(1440)),
  date: z.coerce.date({ message: "تاریخ نامعتبر است." }),
  description: z.string().trim().max(500).optional().transform((v) => v || null),
  billable: z.boolean().default(true),
});

export const expenseSchema = z.object({
  projectId: cuid,
  categoryId: nullableId,
  title: z.string().trim().min(2, "عنوان هزینه را وارد کنید.").max(120),
  description: optionalText,
  amount: moneyAmount,
  currency: z.enum(["IRT", "IRR", "USD", "EUR"]).default("IRT"),
  date: z.coerce.date({ message: "تاریخ نامعتبر است." }),
});

export const expenseDecisionSchema = z.object({
  expenseId: cuid,
  decision: z.enum(["APPROVED", "REJECTED"]),
});

export const budgetCategorySchema = z.object({
  projectId: cuid,
  name: z.string().trim().min(2).max(60),
  plannedAmount: moneyAmount,
});

/* ------------------------------------------------------------------ */
/* Calendar / search / AI / settings                                   */
/* ------------------------------------------------------------------ */

export const calendarEventSchema = z.object({
  title: z.string().trim().min(2, "عنوان رویداد را وارد کنید.").max(120),
  projectId: nullableId,
  type: z.enum(["MEETING", "DEADLINE", "APPROVAL", "MILESTONE", "PERSONAL", "OTHER"]).default("MEETING"),
  startAt: z.coerce.date({ message: "زمان شروع نامعتبر است." }),
  endAt: dateOnly,
  allDay: z.boolean().default(false),
  description: optionalText,
});

export const notificationPreferenceSchema = z.object({
  category: z.string().min(1),
  inApp: z.boolean(),
  email: z.boolean(),
});

export const aiAskSchema = z.object({
  conversationId: nullableId,
  projectId: nullableId,
  message: z.string().trim().min(2, "سؤال خود را بنویسید.").max(2000),
});

export const aiDraftPlanSchema = z.object({
  projectId: cuid,
  requirements: z.string().trim().min(20, "توضیحات پروژه را کامل‌تر بنویسید.").max(8000),
});

/** Flattens Zod issues into the first message per field. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export function zodMessage(error: z.ZodError, fallback = "اطلاعات واردشده معتبر نیست."): string {
  return error.issues[0]?.message ?? fallback;
}
