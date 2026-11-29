import { faNum } from "./jalali";
import { formatMinutes, formatMoney } from "./format";

type ActivityData = Record<string, unknown> | null | undefined;

const s = (data: ActivityData, key: string): string | null => {
  const value = data?.[key];
  return typeof value === "string" && value.trim() ? value : null;
};
const n = (data: ActivityData, key: string): number | null => {
  const value = data?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
};
const quoted = (value: string | null) => (value ? `«${value}»` : "مورد");

/** Turns a structured activity row into a Persian sentence (no actor name). */
export function describeActivity(type: string, data: ActivityData): string {
  switch (type) {
    case "PROJECT_CREATED":
      return `پروژه ${quoted(s(data, "name"))} را ساخت`;
    case "PROJECT_UPDATED":
      return `اطلاعات پروژه ${quoted(s(data, "name"))} را به‌روزرسانی کرد`;
    case "PROJECT_ARCHIVED":
      return data?.archived === false
        ? `پروژه ${quoted(s(data, "name"))} را از بایگانی خارج کرد`
        : `پروژه ${quoted(s(data, "name"))} را بایگانی کرد`;
    case "PROJECT_HEALTH_CHANGED": {
      const to = s(data, "to");
      const label =
        to === "CRITICAL" ? "بحرانی" : to === "AT_RISK" ? "در معرض خطر" : to === "HEALTHY" ? "سالم" : "نامشخص";
      return `سلامت پروژه ${quoted(s(data, "name"))} را ${label} علامت زد`;
    }
    case "TASK_CREATED":
      return `تسک ${quoted(s(data, "title"))} را ایجاد کرد`;
    case "TASK_UPDATED":
      return `تسک ${quoted(s(data, "title"))} را ویرایش کرد`;
    case "TASK_ASSIGNED":
      return `تسک ${quoted(s(data, "title"))} را واگذار کرد`;
    case "TASK_COMPLETED":
      return `تسک ${quoted(s(data, "title"))} را تکمیل کرد`;
    case "TASK_REOPENED":
      return `تسک ${quoted(s(data, "title"))} را بازگشایی کرد`;
    case "TASK_STATUS_CHANGED":
      return `وضعیت تسک ${quoted(s(data, "title"))} را به ${quoted(s(data, "to"))} تغییر داد`;
    case "TASK_DELETED":
      return `تسک ${quoted(s(data, "title"))} را حذف کرد`;
    case "TASK_DEPENDENCY_ADDED":
      return `وابستگی «${s(data, "from") ?? "یک تسک"}» به «${s(data, "to") ?? "تسک دیگر"}» را ثبت کرد`;
    case "COMMENT_ADDED": {
      const reply = data?.isReply === true;
      return reply
        ? `به گفتگوی ${quoted(s(data, "title"))} پاسخ داد`
        : `در ${quoted(s(data, "title"))} دیدگاه جدیدی ثبت کرد`;
    }
    case "FILE_UPLOADED":
      return `فایل ${quoted(s(data, "name"))} را بارگذاری کرد`;
    case "MEMBER_INVITED":
      return `دعوت‌نامه‌ای برای ${s(data, "email") ?? "عضو جدید"} ارسال کرد`;
    case "MEMBER_JOINED":
      return `به سازمان پیوست`;
    case "MEMBER_ROLE_CHANGED":
      return `نقش ${quoted(s(data, "name"))} را به ${quoted(s(data, "role"))} تغییر داد`;
    case "MEMBER_REMOVED":
      return `${quoted(s(data, "name"))} را از سازمان حذف کرد`;
    case "MILESTONE_CREATED":
      return `مرحله ${quoted(s(data, "name"))} را تعریف کرد`;
    case "MILESTONE_UPDATED":
      return `مرحله ${quoted(s(data, "name"))} را به‌روزرسانی کرد`;
    case "MILESTONE_COMPLETED":
      return `مرحله ${quoted(s(data, "name"))} را تکمیل کرد`;
    case "APPROVAL_REQUESTED":
      return `درخواست تأیید ${quoted(s(data, "title"))} را ثبت کرد`;
    case "APPROVAL_APPROVED":
      return `درخواست ${quoted(s(data, "title"))} را تأیید کرد`;
    case "APPROVAL_CHANGES_REQUESTED":
      return `برای ${quoted(s(data, "title"))} درخواست اصلاح ثبت کرد`;
    case "TIME_LOGGED": {
      const minutes = n(data, "minutes");
      return `زمان ${minutes !== null ? formatMinutes(minutes) : "کاری"} ثبت کرد`;
    }
    case "EXPENSE_CREATED": {
      const amount = n(data, "amount");
      return `هزینه ${quoted(s(data, "title"))}${amount !== null ? ` به مبلغ ${formatMoney(amount, "IRT", true)}` : ""} را ثبت کرد`;
    }
    case "EXPENSE_APPROVED":
      return `هزینه ${quoted(s(data, "title"))} را تأیید کرد`;
    case "TEAM_CREATED":
      return `تیم ${quoted(s(data, "name"))} را ساخت`;
    case "CLIENT_CREATED":
      return `مشتری ${quoted(s(data, "name"))} را اضافه کرد`;
    case "AI_INSIGHT_GENERATED":
      return `تحلیل هوشمند ${quoted(s(data, "scope"))} را اجرا کرد`;
    default:
      return `رویدادی در سازمان ثبت کرد`;
  }
}

export const ACTIVITY_ICON_TONE: Record<string, "primary" | "success" | "warning" | "danger" | "neutral" | "info"> = {
  PROJECT_CREATED: "primary",
  PROJECT_UPDATED: "neutral",
  PROJECT_ARCHIVED: "neutral",
  PROJECT_HEALTH_CHANGED: "danger",
  TASK_CREATED: "info",
  TASK_UPDATED: "neutral",
  TASK_ASSIGNED: "info",
  TASK_COMPLETED: "success",
  TASK_REOPENED: "warning",
  TASK_STATUS_CHANGED: "info",
  TASK_DELETED: "danger",
  TASK_DEPENDENCY_ADDED: "neutral",
  COMMENT_ADDED: "info",
  FILE_UPLOADED: "neutral",
  MEMBER_INVITED: "info",
  MEMBER_JOINED: "success",
  MEMBER_ROLE_CHANGED: "info",
  MEMBER_REMOVED: "danger",
  MILESTONE_CREATED: "info",
  MILESTONE_COMPLETED: "success",
  APPROVAL_REQUESTED: "warning",
  APPROVAL_APPROVED: "success",
  APPROVAL_CHANGES_REQUESTED: "danger",
  TIME_LOGGED: "neutral",
  EXPENSE_CREATED: "neutral",
  EXPENSE_APPROVED: "success",
  TEAM_CREATED: "primary",
  CLIENT_CREATED: "primary",
  AI_INSIGHT_GENERATED: "primary",
};

export function activityTime(minutes: number): string {
  return `${faNum(minutes)} دقیقه`;
}
