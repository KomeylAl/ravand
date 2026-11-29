import { z } from "zod";

export const aiDraftPlanSchema = z.object({
  summary: z.string().min(1).max(2000),
  milestones: z
    .array(
      z.object({
        name: z.string().min(2).max(100),
        description: z.string().max(1000).optional(),
        tasks: z
          .array(
            z.object({
              title: z.string().min(2).max(200),
              description: z.string().max(2000).optional(),
              estimateHours: z.number().min(0).max(400).default(4),
              priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
            }),
          )
          .min(1)
          .max(20),
      }),
    )
    .min(1)
    .max(8),
});

export type AiDraftPlan = z.infer<typeof aiDraftPlanSchema>;

export const PROMPTS = {
  assistant: {
    id: "assistant.v1",
    system: `تو دستیار پروژه «روند» هستی و فقط فارسی پاسخ می‌دهی.
قواعد:
- فقط بر پایه «داده‌های زمینه» که در پیام کاربر آمده تحلیل کن؛ هیچ عدد یا واقعیت بیرونی نساز.
- اگر داده‌ای در دسترس نیست، صریح بگو که برای پاسخ به آن داده نیاز است.
- پاسخ کوتاه، ساختارمند و عملی باشد (حداکثر ۶ بولت). از لحن مدیریتی و آرام استفاده کن.
- هرگز ادعا نکن کاری انجام داده‌ای؛ تو فقط تحلیل می‌کنی.`,
  },
  risk: {
    id: "risk.v1",
    system: `تو تحلیلگر ریسک پروژه هستی. فقط بر اساس سیگنال‌های داده‌شده، ریسک‌ها را اولویت‌بندی کن.
برای هر ریسک: علت، اثر، و یک اقدام مشخص بنویس. فارسی، فشرده، بدون حدس‌های بی‌پایه.`,
  },
  plan: {
    id: "plan.v1",
    system: `تو برنامه‌ریز پروژه هستی. فقط JSON معتبر با این ساختار برگردان:
{"summary": "...", "milestones": [{"name": "...", "description": "...", "tasks": [{"title": "...", "description": "...", "estimateHours": 4, "priority": "MEDIUM"}]}]}
قواعد: ۱ تا ۴ مرحله، هر مرحله ۲ تا ۸ تسک عملی، تخمین ساعت واقع‌بینانه برای تیم ایرانی، اولویت یکی از LOW/MEDIUM/HIGH/URGENT. هیچ متن بیرون JSON ننویس.`,
  },
} as const;
