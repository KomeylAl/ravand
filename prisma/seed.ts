/**
 * Ravand — demo seed.
 * Creates a Persian demo organization with teams, clients, projects, tasks,
 * finance, approvals, notifications and an AI conversation.
 *
 * Run: npm run db:seed
 */
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { PrismaClient, type Prisma, type TaskStatusCategory } from "@prisma/client";
import { hashPassword } from "../src/server/auth/password";
import { DEFAULT_TASK_STATUSES, ORG_DEFAULT_SETTINGS } from "../src/lib/org-defaults";
import { evaluateProjectHealth } from "../src/modules/projects/health";

const db = new PrismaClient();

const DEMO_SLUG = "ravand-demo";
const LEGACY_DEMO_SLUG = "atrina-demo";
const DAY = 86_400_000;

const now = new Date();
const at = (days: number, hour = 10) => {
  const d = new Date(now.getTime() + days * DAY);
  d.setHours(hour, 0, 0, 0);
  return d;
};

async function main() {
  const password = process.env.SEED_PASSWORD?.trim() || "Ravand@1234";
  const passwordHash = await hashPassword(password);

  // Carry demo accounts over from the pre-rename domain so re-seeding an
  // existing database does not create duplicate users.
  const legacyUsers = await db.user.findMany({
    where: { email: { endsWith: "@atrina.demo" } },
    select: { id: true, email: true },
  });
  for (const legacy of legacyUsers) {
    const email = legacy.email.replace(/@atrina\.demo$/, "@ravand.demo");
    const clash = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (!clash) await db.user.update({ where: { id: legacy.id }, data: { email } });
  }

  console.log("→ آماده‌سازی کاربران نمونه…");
  const userSeeds = [
    { key: "arash", name: "آرش کاظمی", email: "arash@ravand.demo", jobTitle: "مدیرعامل", color: "#0f766e" },
    { key: "sara", name: "سارا محمدی", email: "sara@ravand.demo", jobTitle: "مدیر عملیات", color: "#b45309" },
    { key: "reza", name: "رضا احمدی", email: "reza@ravand.demo", jobTitle: "مدیر پروژه", color: "#0369a1" },
    { key: "maryam", name: "مریم رستمی", email: "maryam@ravand.demo", jobTitle: "سرپرست طراحی محصول", color: "#7c3aed" },
    { key: "amir", name: "امیرحسین نوری", email: "amir@ravand.demo", jobTitle: "سرپرست توسعه نرم‌افزار", color: "#0891b2" },
    { key: "negar", name: "نگار موسوی", email: "negar@ravand.demo", jobTitle: "طراح رابط کاربری", color: "#db2777" },
    { key: "mohammad", name: "محمد صادقی", email: "mohammad@ravand.demo", jobTitle: "توسعه‌دهنده ارشد", color: "#059669" },
    { key: "elham", name: "الهام شریفی", email: "elham@ravand.demo", jobTitle: "کارشناس رشد و بازاریابی", color: "#ca8a04" },
    { key: "kaveh", name: "کاوه تهرانی", email: "kaveh@parstech.demo", jobTitle: "مدیر محصول — پارس‌تک", color: "#475569" },
  ] as const;

  const users: Record<string, { id: string; name: string }> = {};
  for (const u of userSeeds) {
    const user = await db.user.upsert({
      where: { email: u.email },
      update: { name: u.name, jobTitle: u.jobTitle, avatarColor: u.color, passwordHash },
      create: {
        email: u.email,
        name: u.name,
        jobTitle: u.jobTitle,
        avatarColor: u.color,
        passwordHash,
        timezone: "Asia/Tehran",
        locale: "fa-IR",
      },
      select: { id: true, name: true },
    });
    users[u.key] = user;
  }

  console.log("→ بازسازی سازمان نمونه…");
  await db.organization.deleteMany({ where: { slug: { in: [DEMO_SLUG, LEGACY_DEMO_SLUG] } } });

  const org = await db.organization.create({
    data: {
      name: "استودیو روند",
      slug: DEMO_SLUG,
      demo: true,
      currency: "IRT",
      timezone: "Asia/Tehran",
      locale: "fa-IR",
      calendarSystem: "jalali",
      workingDays: [6, 0, 1, 2, 3, 4],
      workdayStart: 540,
      workdayEnd: 1080,
      settings: {
        ...ORG_DEFAULT_SETTINGS,
        integrations: true,
        laborHourlyRate: 420_000,
      },
    },
  });

  const memberships: Record<string, { id: string; role: string }> = {};
  const memberSeed = [
    { key: "arash", role: "OWNER", capacity: 40 },
    { key: "sara", role: "ADMIN", capacity: 40 },
    { key: "reza", role: "PROJECT_MANAGER", capacity: 40 },
    { key: "maryam", role: "TEAM_LEAD", capacity: 36 },
    { key: "amir", role: "TEAM_LEAD", capacity: 40 },
    { key: "negar", role: "MEMBER", capacity: 32 },
    { key: "mohammad", role: "MEMBER", capacity: 40 },
    { key: "elham", role: "MEMBER", capacity: 32 },
  ] as const;

  for (const m of memberSeed) {
    const created = await db.membership.create({
      data: {
        organizationId: org.id,
        userId: users[m.key].id,
        role: m.role,
        status: "ACTIVE",
        jobTitle: userSeeds.find((u) => u.key === m.key)?.jobTitle,
        capacityHoursPerWeek: m.capacity,
        joinedAt: at(-120),
      },
      select: { id: true, role: true },
    });
    memberships[m.key] = created;
  }

  console.log("→ ساخت مشتریان…");
  const parstech = await db.client.create({
    data: {
      organizationId: org.id,
      name: "پارس‌تک",
      company: "شرکت پارس‌تک",
      email: "info@parstech.demo",
      phone: "021-88001234",
      isCompany: true,
      portalEnabled: true,
      tags: ["فناوری", "مشتری کلیدی"],
      notes: "همکاری سه‌ساله؛ تمرکز روی تجربه خرید آنلاین.",
      contacts: {
        create: [
          { name: "کاوه تهرانی", role: "مدیر محصول", email: "kaveh@parstech.demo" },
          { name: "مینا فراهانی", role: "مدیر بازاریابی", email: "mina@parstech.demo" },
        ],
      },
    },
  });
  const aria = await db.client.create({
    data: {
      organizationId: org.id,
      name: "بانک آریا",
      company: "بانک آریا",
      email: "digital@ariabank.demo",
      isCompany: true,
      portalEnabled: true,
      tags: ["بانکداری", "سازمانی"],
      contacts: { create: [{ name: "حسین کریمی", role: "مدیر دیجیتال", email: "hossein@ariabank.demo" }] },
    },
  });
  const kaspian = await db.client.create({
    data: {
      organizationId: org.id,
      name: "گروه کاسپین",
      company: "گروه صنعتی کاسپین",
      email: "marketing@kaspian.demo",
      isCompany: true,
      portalEnabled: true,
      tags: ["صنعت", "کمپین"],
      contacts: { create: [{ name: "لیلا صمدی", role: "مدیر ارتباطات", email: "leila@kaspian.demo" }] },
    },
  });

  await db.membership.create({
    data: {
      organizationId: org.id,
      userId: users.kaveh.id,
      role: "CLIENT",
      status: "ACTIVE",
      clientId: parstech.id,
      jobTitle: "مدیر محصول — پارس‌تک",
      capacityHoursPerWeek: 0,
      joinedAt: at(-90),
    },
  });

  console.log("→ ساخت تیم‌ها…");
  const designTeam = await db.team.create({
    data: {
      organizationId: org.id,
      name: "تیم طراحی محصول",
      description: "پژوهش کاربر، طراحی تجربه و سیستم طراحی",
      color: "#7c3aed",
      icon: "palette",
      capacityHoursPerWeek: 36,
      members: {
        create: [
          { userId: users.maryam.id, role: "LEAD" },
          { userId: users.negar.id },
          { userId: users.reza.id },
        ],
      },
    },
  });
  const devTeam = await db.team.create({
    data: {
      organizationId: org.id,
      name: "تیم توسعه نرم‌افزار",
      description: "معماری، فرانت‌اند و بک‌اند محصولات",
      color: "#0891b2",
      icon: "code",
      capacityHoursPerWeek: 40,
      members: {
        create: [
          { userId: users.amir.id, role: "LEAD" },
          { userId: users.mohammad.id },
          { userId: users.reza.id },
        ],
      },
    },
  });
  const growthTeam = await db.team.create({
    data: {
      organizationId: org.id,
      name: "تیم رشد و بازاریابی",
      description: "کمپین، محتوا و تحلیل رشد",
      color: "#ca8a04",
      icon: "megaphone",
      capacityHoursPerWeek: 32,
      members: {
        create: [
          { userId: users.elham.id, role: "LEAD" },
          { userId: users.sara.id },
        ],
      },
    },
  });

  await db.label.createMany({
    data: [
      { organizationId: org.id, name: "طراحی", color: "#8b5cf6" },
      { organizationId: org.id, name: "توسعه", color: "#0ea5e9" },
      { organizationId: org.id, name: "بازاریابی", color: "#f59e0b" },
      { organizationId: org.id, name: "باگ", color: "#ef4444" },
      { organizationId: org.id, name: "مشتری", color: "#0f766e" },
    ],
  });

  console.log("→ ساخت پروژه‌ها…");
  const web = await db.project.create({
    data: {
      organizationId: org.id,
      name: "بازطراحی وب‌سایت پارس‌تک",
      key: "WEB",
      description: "بازطراحی کامل فروشگاه آنلاین با تمرکز بر نرخ تبدیل و دسترس‌پذیری.",
      status: "ACTIVE",
      priority: "HIGH",
      visibility: "RESTRICTED",
      color: "#0f766e",
      icon: "globe",
      clientId: parstech.id,
      teamId: designTeam.id,
      ownerId: users.arash.id,
      managerId: users.reza.id,
      startDate: at(-45),
      dueDate: at(24),
      contractValue: 2_400_000_000,
      plannedCost: 1_450_000_000,
    },
  });
  const mobile = await db.project.create({
    data: {
      organizationId: org.id,
      name: "اپلیکیشن موبایل بانک آریا",
      key: "MOB",
      description: "نسخه اول اپلیکیشن بانکداری همراه با احراز هویت زیستی.",
      status: "ACTIVE",
      priority: "URGENT",
      visibility: "ORGANIZATION",
      color: "#0369a1",
      icon: "smartphone",
      clientId: aria.id,
      teamId: devTeam.id,
      ownerId: users.arash.id,
      managerId: users.amir.id,
      startDate: at(-70),
      dueDate: at(48),
      contractValue: 4_800_000_000,
      plannedCost: 3_100_000_000,
    },
  });
  const campaign = await db.project.create({
    data: {
      organizationId: org.id,
      name: "کمپین بازاریابی زمستانه کاسپین",
      key: "MKT",
      description: "کمپین چندکاناله برای معرفی خط محصول جدید.",
      status: "PLANNING",
      priority: "MEDIUM",
      visibility: "ORGANIZATION",
      color: "#b45309",
      icon: "megaphone",
      clientId: kaspian.id,
      teamId: growthTeam.id,
      ownerId: users.sara.id,
      managerId: users.sara.id,
      startDate: at(-10),
      dueDate: at(60),
      contractValue: 900_000_000,
      plannedCost: 520_000_000,
    },
  });

  const memberMap: Record<string, string[]> = {
    [web.id]: ["reza", "maryam", "negar", "mohammad", "sara"],
    [mobile.id]: ["reza", "amir", "mohammad", "negar"],
    [campaign.id]: ["sara", "elham", "maryam"],
  };
  for (const [projectId, keys] of Object.entries(memberMap)) {
    for (const key of keys) {
      await db.projectMember.create({
        data: {
          projectId,
          userId: users[key].id,
          role: key === "reza" ? "MANAGER" : "MEMBER",
        },
      });
    }
  }

  const statusMaps: Record<string, Record<TaskStatusCategory, string>> = {};
  for (const project of [web, mobile, campaign]) {
    const map = {} as Record<TaskStatusCategory, string>;
    for (const [index, status] of DEFAULT_TASK_STATUSES.entries()) {
      const created = await db.taskStatus.create({
        data: { projectId: project.id, name: status.name, category: status.category, color: status.color, sortOrder: index },
      });
      map[status.category] = created.id;
    }
    statusMaps[project.id] = map;
  }

  console.log("→ ساخت نقاط عطف…");
  const webM1 = await db.milestone.create({
    data: {
      projectId: web.id,
      name: "تحقیق و کشف",
      description: "مصاحبه کاربران و تحلیل رقبا",
      status: "COMPLETED",
      ownerId: users.maryam.id,
      dueDate: at(-30),
      completedAt: at(-28),
      sortOrder: 0,
    },
  });
  const webM2 = await db.milestone.create({
    data: {
      projectId: web.id,
      name: "طراحی رابط کاربری",
      description: "سیستم طراحی و صفحات اصلی",
      status: "IN_PROGRESS",
      ownerId: users.negar.id,
      dueDate: at(10),
      sortOrder: 1,
    },
  });
  const webM3 = await db.milestone.create({
    data: {
      projectId: web.id,
      name: "انتشار نسخه اول",
      description: "راه‌اندازی عمومی",
      status: "PLANNED",
      ownerId: users.reza.id,
      dueDate: at(24),
      sortOrder: 2,
    },
  });
  const mobM1 = await db.milestone.create({
    data: {
      projectId: mobile.id,
      name: "معماری فنی",
      status: "COMPLETED",
      ownerId: users.amir.id,
      dueDate: at(-40),
      completedAt: at(-38),
      sortOrder: 0,
    },
  });
  const mobM2 = await db.milestone.create({
    data: {
      projectId: mobile.id,
      name: "نسخه بتا",
      status: "IN_PROGRESS",
      ownerId: users.mohammad.id,
      dueDate: at(20),
      sortOrder: 1,
    },
  });
  const mobM3 = await db.milestone.create({
    data: {
      projectId: mobile.id,
      name: "انتشار در استورها",
      status: "PLANNED",
      ownerId: users.amir.id,
      dueDate: at(48),
      sortOrder: 2,
    },
  });
  const mktM1 = await db.milestone.create({
    data: {
      projectId: campaign.id,
      name: "تدوین استراتژی",
      status: "IN_PROGRESS",
      ownerId: users.elham.id,
      dueDate: at(7),
      sortOrder: 0,
    },
  });
  const mktM2 = await db.milestone.create({
    data: {
      projectId: campaign.id,
      name: "اجرای کمپین",
      status: "PLANNED",
      ownerId: users.sara.id,
      dueDate: at(45),
      sortOrder: 1,
    },
  });

  console.log("→ ساخت وظایف…");
  type TaskSeed = {
    key: string;
    projectId: string;
    title: string;
    status: TaskStatusCategory;
    assignee?: keyof typeof users;
    priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
    due?: number;
    estimate?: number;
    actual?: number;
    progress?: number;
    milestoneId?: string;
    clientVisible?: boolean;
    labelIds?: string[];
  };

  const projectLabels = await db.label.findMany({
    where: { organizationId: org.id },
    select: { id: true, name: true },
  });
  const label = (name: string) => projectLabels.find((l) => l.name === name)?.id;

  const taskSeeds: TaskSeed[] = [
    // Web
    { key: "web-1", projectId: web.id, title: "مصاحبه با مشتریان کلیدی", status: "DONE", assignee: "maryam", due: -32, estimate: 480, actual: 510, progress: 100, milestoneId: webM1.id, labelIds: [label("طراحی")!] },
    { key: "web-2", projectId: web.id, title: "تحلیل رقبا و الگوهای فروشگاه", status: "DONE", assignee: "negar", due: -29, estimate: 360, actual: 300, progress: 100, milestoneId: webM1.id, labelIds: [label("طراحی")!] },
    { key: "web-3", projectId: web.id, title: "طراحی سیستم رنگ و تایپوگرافی", status: "REVIEW", assignee: "negar", priority: "HIGH", due: 3, estimate: 600, actual: 420, progress: 85, milestoneId: webM2.id, labelIds: [label("طراحی")!], clientVisible: true },
    { key: "web-4", projectId: web.id, title: "پیاده‌سازی صفحه محصول", status: "IN_PROGRESS", assignee: "mohammad", priority: "HIGH", due: 6, estimate: 960, actual: 380, progress: 45, milestoneId: webM2.id, labelIds: [label("توسعه")!] },
    { key: "web-5", projectId: web.id, title: "اتصال درگاه پرداخت", status: "BLOCKED", assignee: "mohammad", priority: "URGENT", due: -2, estimate: 720, actual: 240, progress: 30, milestoneId: webM2.id, labelIds: [label("توسعه")!] },
    { key: "web-6", projectId: web.id, title: "طراحی تجربه سبد خرید", status: "IN_PROGRESS", assignee: "maryam", due: 5, estimate: 480, actual: 200, progress: 40, milestoneId: webM2.id, labelIds: [label("طراحی")!], clientVisible: true },
    { key: "web-7", projectId: web.id, title: "آزمون دسترس‌پذیری صفحات", status: "TODO", assignee: "negar", due: 12, estimate: 360, progress: 0, milestoneId: webM3.id },
    { key: "web-8", projectId: web.id, title: "بهینه‌سازی سرعت و Core Web Vitals", status: "BACKLOG", priority: "LOW", due: 18, estimate: 480, progress: 0, milestoneId: webM3.id, labelIds: [label("توسعه")!] },
    { key: "web-9", projectId: web.id, title: "رفع باگ نمایش قیمت در موبایل", status: "TODO", assignee: "mohammad", priority: "URGENT", due: -1, estimate: 120, progress: 0, labelIds: [label("باگ")!] },
    // Mobile
    { key: "mob-1", projectId: mobile.id, title: "نهایی‌سازی معماری بک‌اند", status: "DONE", assignee: "amir", due: -41, estimate: 1200, actual: 1150, progress: 100, milestoneId: mobM1.id },
    { key: "mob-2", projectId: mobile.id, title: "طراحی جریان ورود و احراز هویت", status: "DONE", assignee: "negar", due: -20, estimate: 480, actual: 520, progress: 100, milestoneId: mobM1.id, labelIds: [label("طراحی")!] },
    { key: "mob-3", projectId: mobile.id, title: "پیاده‌سازی صفحه اصلی اپ", status: "IN_PROGRESS", assignee: "mohammad", priority: "HIGH", due: 9, estimate: 960, actual: 500, progress: 55, milestoneId: mobM2.id, labelIds: [label("توسعه")!], clientVisible: true },
    { key: "mob-4", projectId: mobile.id, title: "تست احراز هویت زیستی در دستگاه‌ها", status: "REVIEW", assignee: "amir", priority: "HIGH", due: 4, estimate: 600, actual: 460, progress: 80, milestoneId: mobM2.id },
    { key: "mob-5", projectId: mobile.id, title: "طراحی اعلان‌های تراکنش", status: "TODO", assignee: "negar", due: 14, estimate: 300, progress: 0, milestoneId: mobM2.id, labelIds: [label("طراحی")!] },
    { key: "mob-6", projectId: mobile.id, title: "پیکربندی خط انتشار خودکار", status: "TODO", assignee: "amir", due: 25, estimate: 480, progress: 0, milestoneId: mobM3.id, labelIds: [label("توسعه")!] },
    { key: "mob-7", projectId: mobile.id, title: "مستندسازی API برای تیم بانک", status: "BACKLOG", due: 35, estimate: 360, progress: 0, milestoneId: mobM3.id },
    { key: "mob-8", projectId: mobile.id, title: "رفع کرش هنگام بازگشت از پرداخت", status: "IN_PROGRESS", assignee: "mohammad", priority: "URGENT", due: 1, estimate: 240, actual: 130, progress: 60, labelIds: [label("باگ")!] },
    // Campaign
    { key: "mkt-1", projectId: campaign.id, title: "تحلیل مخاطب هدف", status: "DONE", assignee: "elham", due: -6, estimate: 300, actual: 320, progress: 100, milestoneId: mktM1.id, labelIds: [label("بازاریابی")!] },
    { key: "mkt-2", projectId: campaign.id, title: "تعریف پیام اصلی کمپین", status: "IN_PROGRESS", assignee: "elham", priority: "HIGH", due: 5, estimate: 240, actual: 90, progress: 35, milestoneId: mktM1.id, labelIds: [label("بازاریابی")!], clientVisible: true },
    { key: "mkt-3", projectId: campaign.id, title: "تدوین تقویم محتوا", status: "TODO", assignee: "sara", due: 8, estimate: 360, progress: 0, milestoneId: mktM1.id },
    { key: "mkt-4", projectId: campaign.id, title: "تولید پیش‌نمایش تبلیغات", status: "TODO", assignee: "elham", due: 16, estimate: 480, progress: 0, milestoneId: mktM2.id, labelIds: [label("بازاریابی")!] },
    { key: "mkt-5", projectId: campaign.id, title: "هماهنگی انتشار باستانی با مشتری", status: "BLOCKED", priority: "MEDIUM", due: 2, estimate: 120, progress: 0, milestoneId: mktM2.id, labelIds: [label("مشتری")!] },
    { key: "mkt-6", projectId: campaign.id, title: "راه‌اندازی داشبورد رصد کمپین", status: "BACKLOG", due: 30, estimate: 360, progress: 0, milestoneId: mktM2.id },
  ];

  const tasks: Record<string, { id: string; title: string; statusId: string; category: TaskStatusCategory; dueDate: Date | null }> = {};
  for (const seed of taskSeeds) {
    const statusId = statusMaps[seed.projectId][seed.status];
    const done = seed.status === "DONE";
    const created = await db.task.create({
      data: {
        projectId: seed.projectId,
        title: seed.title,
        description:
          seed.status === "BLOCKED"
            ? "وابسته به تصمیم کارفرما؛ در انتظار پاسخ تأییدکننده."
            : "خروجی طبق استانداردهای کیفیت استودیو بررسی می‌شود.",
        statusId,
        priority: seed.priority ?? "MEDIUM",
        assigneeId: seed.assignee ? users[seed.assignee].id : null,
        creatorId: users.reza.id,
        teamId: seed.projectId === campaign.id ? growthTeam.id : seed.projectId === mobile.id ? devTeam.id : designTeam.id,
        milestoneId: seed.milestoneId ?? null,
        startDate: seed.due != null ? at(seed.due - 7) : null,
        dueDate: seed.due != null ? at(seed.due, 18) : null,
        estimateMinutes: seed.estimate ?? 0,
        actualMinutes: seed.actual ?? 0,
        progress: seed.progress ?? 0,
        clientVisible: seed.clientVisible ?? false,
        completedAt: done ? at((seed.due ?? -1) + 1) : null,
        sortOrder: Object.keys(tasks).length,
      },
      select: { id: true, title: true, statusId: true, dueDate: true },
    });
    if (seed.key) tasks[seed.key] = { ...created, category: seed.status };
    if (seed.labelIds?.length) {
      await db.taskLabel.createMany({
        data: seed.labelIds.filter(Boolean).map((labelId) => ({ taskId: created.id, labelId })),
      });
    }
  }

  // Subtasks + watchers + dependencies
  for (const [parentKey, title, assigneeKey] of [
    ["web-4", "جزئیات کارت محصول در موبایل", "negar"],
    ["web-4", "بارگذاری تصاویر با کیفیت", "mohammad"],
    ["mob-3", "حالت خالی و خطای شبکه", "negar"],
  ] as const) {
    await db.task.create({
      data: {
        projectId: tasks[parentKey].id ? taskSeeds.find((t) => t.key === parentKey)!.projectId : web.id,
        parentTaskId: tasks[parentKey].id,
        title,
        statusId: statusMaps[taskSeeds.find((t) => t.key === parentKey)!.projectId].TODO,
        assigneeId: users[assigneeKey].id,
        creatorId: users.reza.id,
        dueDate: at(8),
      },
    });
  }
  await db.taskWatcher.createMany({
    data: [
      { taskId: tasks["web-5"].id, userId: users.arash.id },
      { taskId: tasks["web-5"].id, userId: users.reza.id },
      { taskId: tasks["mob-8"].id, userId: users.amir.id },
      { taskId: tasks["mkt-2"].id, userId: users.sara.id },
    ],
  });
  await db.taskDependency.createMany({
    data: [
      { fromTaskId: tasks["web-4"].id, toTaskId: tasks["web-3"].id, type: "FINISH_TO_START" },
      { fromTaskId: tasks["web-7"].id, toTaskId: tasks["web-4"].id, type: "FINISH_TO_START" },
      { fromTaskId: tasks["mob-6"].id, toTaskId: tasks["mob-4"].id, type: "FINISH_TO_START" },
    ],
  });

  console.log("→ گفتگو، فایل و رویدادها…");
  const comment1 = await db.comment.create({
    data: {
      organizationId: org.id,
      projectId: web.id,
      taskId: tasks["web-5"].id,
      authorId: users.mohammad.id,
      body: "درگاه پرداخت منتظر کلید API است. تا دریافت کلید، تست نهایی ممکن نیست. @رضا احمدی",
      mentions: [users.reza.id],
    },
  });
  await db.comment.create({
    data: {
      organizationId: org.id,
      projectId: web.id,
      taskId: tasks["web-5"].id,
      authorId: users.reza.id,
      parentId: comment1.id,
      body: "کلید آزمایشی فردا ارسال می‌شود؛ تا آن زمان روی صفحه موفقیت سفارش کار کنید.",
    },
  });
  await db.commentReaction.createMany({
    data: [
      { commentId: comment1.id, userId: users.reza.id, emoji: "👍" },
      { commentId: comment1.id, userId: users.negar.id, emoji: "👀" },
    ],
  });

  const uploadRoot = path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads"));
  const storageKey = path.join("seed", `${web.id}`, "design-system-brief.txt");
  const absolute = path.resolve(uploadRoot, storageKey);
  await mkdir(path.dirname(absolute), { recursive: true });
  const brief = "روند — خلاصه سیستم طراحی پارس‌تک\nرنگ اصلی: #0f766e\nتایپوگرافی: وزیرمتن\nتقویم: جمالی\n";
  await writeFile(absolute, brief, "utf8");
  await db.file.create({
    data: {
      organizationId: org.id,
      projectId: web.id,
      milestoneId: null,
      uploadedById: users.negar.id,
      name: "design-system-brief.txt",
      mimeType: "text/plain",
      size: Buffer.byteLength(brief),
      storageKey,
      description: "خلاصه تصمیم‌های سیستم طراحی",
      clientVisible: true,
    },
  });

  console.log("→ زمان، بودجه و هزینه…");
  const budgetCategories = await Promise.all(
    [
      { projectId: web.id, name: "طراحی و پژوهش", plannedAmount: 380_000_000 },
      { projectId: web.id, name: "توسعه و پیاده‌سازی", plannedAmount: 720_000_000 },
      { projectId: web.id, name: "زیرساخت و ابزار", plannedAmount: 150_000_000 },
      { projectId: mobile.id, name: "توسعه اپلیکیشن", plannedAmount: 1_800_000_000 },
      { projectId: mobile.id, name: "امنیت و انطباق", plannedAmount: 600_000_000 },
      { projectId: campaign.id, name: "تولید محتوا", plannedAmount: 260_000_000 },
    ].map((c) => db.budgetCategory.create({ data: c })),
  );

  const timeRows: Prisma.TimeEntryCreateManyInput[] = [];
  const timeTargets = [
    { projectId: web.id, taskKey: "web-4", userId: users.mohammad.id },
    { projectId: web.id, taskKey: "web-5", userId: users.mohammad.id },
    { projectId: web.id, taskKey: "web-3", userId: users.negar.id },
    { projectId: web.id, taskKey: "web-6", userId: users.maryam.id },
    { projectId: mobile.id, taskKey: "mob-3", userId: users.mohammad.id },
    { projectId: mobile.id, taskKey: "mob-4", userId: users.amir.id },
    { projectId: mobile.id, taskKey: "mob-8", userId: users.mohammad.id },
    { projectId: campaign.id, taskKey: "mkt-2", userId: users.elham.id },
  ];
  for (const target of timeTargets) {
    for (let day = 1; day <= 6; day += 1) {
      timeRows.push({
        organizationId: org.id,
        projectId: target.projectId,
        taskId: tasks[target.taskKey].id,
        userId: target.userId,
        minutes: 120 + ((day * 37) % 180),
        date: at(-day, 14),
        description: "جلسه کاری و پیشبرد وظیفه",
        billable: true,
      });
    }
  }
  await db.timeEntry.createMany({ data: timeRows });

  const expenses = await Promise.all([
    db.expense.create({
      data: {
        organizationId: org.id,
        projectId: web.id,
        categoryId: budgetCategories[2].id,
        title: "اشتراک سالانه ابزار طراحی",
        amount: 48_000_000,
        date: at(-20),
        createdById: users.negar.id,
        status: "APPROVED",
      },
    }),
    db.expense.create({
      data: {
        organizationId: org.id,
        projectId: web.id,
        categoryId: budgetCategories[1].id,
        title: "سرور پیش‌تولید برای آزمون بار",
        amount: 32_500_000,
        date: at(-4),
        createdById: users.mohammad.id,
        status: "PENDING",
      },
    }),
    db.expense.create({
      data: {
        organizationId: org.id,
        projectId: mobile.id,
        categoryId: budgetCategories[4].id,
        title: "آزمون نفوذ امنیتی اپلیکیشن",
        amount: 210_000_000,
        date: at(-12),
        createdById: users.amir.id,
        status: "APPROVED",
      },
    }),
    db.expense.create({
      data: {
        organizationId: org.id,
        projectId: campaign.id,
        categoryId: budgetCategories[5].id,
        title: "تولید ویدئوی معرفی محصول",
        amount: 95_000_000,
        date: at(-3),
        createdById: users.elham.id,
        status: "PENDING",
      },
    }),
  ]);

  console.log("→ تأییدیه‌ها و اعلان‌ها…");
  await db.approval.create({
    data: {
      organizationId: org.id,
      projectId: web.id,
      targetType: "MILESTONE",
      milestoneId: webM2.id,
      title: "تأیید طراحی صفحه محصول",
      description: "نسخه دوم طراحی برای بازبینی کارفرما ارسال شده است.",
      requestedById: users.reza.id,
      clientId: parstech.id,
      status: "PENDING",
      createdAt: at(-3),
    },
  });
  await db.approval.create({
    data: {
      organizationId: org.id,
      projectId: mobile.id,
      targetType: "MILESTONE",
      milestoneId: mobM2.id,
      title: "تأیید محدوده نسخه بتا",
      requestedById: users.amir.id,
      status: "PENDING",
      createdAt: at(-1),
    },
  });
  await db.approval.create({
    data: {
      organizationId: org.id,
      projectId: campaign.id,
      targetType: "PROJECT",
      targetId: campaign.id,
      title: "تأیید متن پیام کمپین",
      description: "لطفاً لحن پیام را بررسی و تأیید کنید.",
      requestedById: users.elham.id,
      clientId: kaspian.id,
      status: "CHANGES_REQUESTED",
      respondedById: users.arash.id,
      respondedAt: at(-1),
      responseNote: "لحن دوم پیشنهاد می‌شود؛ نمونه اصلاح‌شده ارسال شود.",
      createdAt: at(-5),
    },
  });
  await db.approval.create({
    data: {
      organizationId: org.id,
      projectId: web.id,
      targetType: "EXPENSE",
      targetId: expenses[1].id,
      title: "تأیید هزینه سرور پیش‌تولید",
      requestedById: users.mohammad.id,
      status: "PENDING",
      createdAt: at(-2),
    },
  });
  await db.approval.create({
    data: {
      organizationId: org.id,
      projectId: web.id,
      targetType: "MILESTONE",
      milestoneId: webM1.id,
      title: "تأیید خروجی مرحله کشف",
      requestedById: users.reza.id,
      status: "APPROVED",
      respondedById: users.arash.id,
      respondedAt: at(-27),
      responseNote: "خروجی با اهداف پروژه هم‌راستا است.",
      createdAt: at(-31),
    },
  });

  await db.notification.createMany({
    data: [
      { organizationId: org.id, userId: users.arash.id, type: "TASK_ASSIGNED", title: "وظیفه جدید در پروژه وب‌سایت", body: "رفع باگ نمایش قیمت به محمد صادقی واگذار شد.", href: `/tasks/${tasks["web-9"].id}` },
      { organizationId: org.id, userId: users.arash.id, type: "APPROVAL_REQUEST", title: "درخواست تأیید طراحی", body: "پارس‌تک باید طراحی صفحه محصول را تأیید کند.", href: "/approvals" },
      { organizationId: org.id, userId: users.arash.id, type: "TASK_OVERDUE", title: "تسک معوق", body: "اتصال درگاه پرداخت از مهلت گذشته است.", href: `/tasks/${tasks["web-5"].id}`, createdAt: at(-1) },
      { organizationId: org.id, userId: users.arash.id, type: "MENTION", title: "اشاره در گفتگو", body: "محمد صادقی شما را در تسک درگاه پرداخت منشن کرد.", href: `/tasks/${tasks["web-5"].id}`, readAt: at(-1) },
      { organizationId: org.id, userId: users.reza.id, type: "COMMENT_REPLY", title: "پاسخ جدید در گفتگو", body: "پاسخ شما در تسک درگاه پرداخت ثبت شد.", href: `/tasks/${tasks["web-5"].id}` },
      { organizationId: org.id, userId: users.negar.id, type: "TASK_DUE", title: "مهلت نزدیک است", body: "طراحی سیستم رنگ فردا موعد تحویل دارد.", href: `/tasks/${tasks["web-3"].id}` },
      { organizationId: org.id, userId: users.sara.id, type: "SYSTEM", title: "به روند خوش آمدید", body: "برای شروع، یک وظیفه تعریف کنید یا گزارش هفتگی را ببینید." },
    ],
  });

  await db.notificationPreference.createMany({
    data: [
      { userId: users.arash.id, category: "tasks", inApp: true, email: true },
      { userId: users.arash.id, category: "approvals", inApp: true, email: true },
      { userId: users.arash.id, category: "mentions", inApp: true, email: false },
      { userId: users.arash.id, category: "weekly", inApp: true, email: true },
    ],
    skipDuplicates: true,
  });

  const activityRows: Prisma.ActivityCreateManyInput[] = [
    { organizationId: org.id, projectId: web.id, actorId: users.reza.id, type: "PROJECT_CREATED", data: { name: web.name }, createdAt: at(-45) },
    { organizationId: org.id, projectId: web.id, taskId: tasks["web-1"].id, actorId: users.maryam.id, type: "TASK_COMPLETED", data: { title: tasks["web-1"].title }, createdAt: at(-30) },
    { organizationId: org.id, projectId: web.id, taskId: tasks["web-4"].id, actorId: users.reza.id, type: "TASK_ASSIGNED", data: { title: tasks["web-4"].title }, createdAt: at(-12) },
    { organizationId: org.id, projectId: web.id, taskId: tasks["web-5"].id, actorId: users.mohammad.id, type: "COMMENT_ADDED", data: { title: tasks["web-5"].title }, createdAt: at(-4) },
    { organizationId: org.id, projectId: web.id, actorId: users.mohammad.id, type: "EXPENSE_CREATED", data: { title: "سرور پیش‌تولید" }, createdAt: at(-4) },
    { organizationId: org.id, projectId: mobile.id, actorId: users.amir.id, type: "PROJECT_HEALTH_CHANGED", data: { name: mobile.name, to: "HEALTHY" }, createdAt: at(-3) },
    { organizationId: org.id, projectId: mobile.id, taskId: tasks["mob-8"].id, actorId: users.mohammad.id, type: "TASK_STATUS_CHANGED", data: { title: tasks["mob-8"].title, to: "در حال انجام" }, createdAt: at(-2) },
    { organizationId: org.id, projectId: campaign.id, actorId: users.elham.id, type: "APPROVAL_REQUESTED", data: { title: "تأیید متن پیام کمپین" }, createdAt: at(-5) },
    { organizationId: org.id, projectId: campaign.id, actorId: users.sara.id, type: "MILESTONE_CREATED", data: { name: mktM1.name }, createdAt: at(-10) },
    { organizationId: org.id, actorId: users.arash.id, type: "MEMBER_INVITED", data: { email: "negar@ravand.demo" }, createdAt: at(-120) },
  ];
  await db.activity.createMany({ data: activityRows });

  await db.auditLog.createMany({
    data: [
      { organizationId: org.id, actorId: users.arash.id, action: "organization.created", entityType: "organization", entityId: org.id, metadata: { name: org.name }, createdAt: at(-120) },
      { organizationId: org.id, actorId: users.sara.id, action: "member.role_changed", entityType: "membership", entityId: memberships.reza.id, metadata: { to: "PROJECT_MANAGER" }, createdAt: at(-30) },
      { organizationId: org.id, actorId: users.arash.id, action: "settings.updated", entityType: "organization", entityId: org.id, metadata: { fields: ["settings"] }, createdAt: at(-8) },
    ],
  });

  await db.calendarEvent.createMany({
    data: [
      { organizationId: org.id, projectId: web.id, title: "جلسه بازبینی طراحی", type: "MEETING", startAt: at(1, 11), endAt: at(1, 12), createdById: users.reza.id },
      { organizationId: org.id, projectId: mobile.id, title: "دمو نسخه بتا برای بانک", type: "MEETING", startAt: at(3, 15), endAt: at(3, 16), createdById: users.amir.id },
      { organizationId: org.id, projectId: web.id, title: "مهلت طراحی رابط کاربری", type: "DEADLINE", startAt: at(10, 18), allDay: false, createdById: users.negar.id },
      { organizationId: org.id, title: "مرور هفتگی استودیو", type: "MEETING", startAt: at(6, 9), endAt: at(6, 10), createdById: users.arash.id },
      { organizationId: org.id, projectId: campaign.id, title: "انتشار کمپین", type: "MILESTONE", startAt: at(45, 10), createdById: users.sara.id },
    ],
  });

  const conversation = await db.aiConversation.create({
    data: {
      organizationId: org.id,
      projectId: web.id,
      userId: users.arash.id,
      title: "تحلیل ریسک هفته",
      messages: {
        create: [
          { userId: users.arash.id, role: "USER", content: "ریسک اصلی این هفته در پروژه وب‌سایت چیست؟" },
          {
            role: "ASSISTANT",
            content:
              "بر اساس داده واقعی پروژه: ۲ تسک معوق (درگاه پرداخت و باگ قیمت) و ۱ تسک مسدود وجود دارد. مرحله «طراحی رابط کاربری» در ۱۰ روز آینده موعد دارد و پیشرفت وظایف مرتبط ۴۵٪ است. پیشنهاد: تمرکز ظرفیت توسعه‌دهنده ارشد روی درگاه پرداخت و بازتوزیع بررسی طراحی به تیم طراحی.",
            metadata: { grounded: true, source: "deterministic" },
          },
        ],
      },
    },
  });
  await db.aiUsageLog.create({
    data: {
      organizationId: org.id,
      userId: users.arash.id,
      provider: "local",
      model: "ravand-rules",
      feature: "insight",
      latencyMs: 18,
      success: true,
    },
  });

  console.log("→ محاسبه سلامت پروژه‌ها…");
  const memberRate = 420_000;
  const projectTime = await db.timeEntry.groupBy({ by: ["projectId"], _sum: { minutes: true } });
  const projectExpenses = await db.expense.groupBy({ by: ["projectId"], where: { status: "APPROVED" }, _sum: { amount: true } });
  const pendingApprovals = await db.approval.groupBy({ by: ["projectId"], where: { status: "PENDING" }, _count: { _all: true } });

  for (const project of [web, mobile, campaign]) {
    const projectTasks = taskSeeds.filter((t) => t.projectId === project.id);
    const total = projectTasks.length;
    const done = projectTasks.filter((t) => t.status === "DONE").length;
    const overdue = projectTasks.filter((t) => t.status !== "DONE" && (t.due ?? 99) < 0).length;
    const blocked = projectTasks.filter((t) => t.status === "BLOCKED").length;
    const minutes = projectTime.find((p) => p.projectId === project.id)?._sum.minutes ?? 0;
    const approvedExpenses = Number(projectExpenses.find((p) => p.projectId === project.id)?._sum.amount ?? 0);
    const costIncurred = (minutes / 60) * memberRate + approvedExpenses;
    const pending = pendingApprovals.find((p) => p.projectId === project.id)?._count._all ?? 0;

    const milestones = await db.milestone.findMany({
      where: { projectId: project.id },
      select: { name: true, dueDate: true, status: true },
    });

    const result = evaluateProjectHealth({
      status: project.status,
      dueDate: project.dueDate,
      progress: total > 0 ? Math.round((done / total) * 100) : 0,
      counts: { total, open: total - done, done, overdue, blocked },
      milestones: milestones.map((m) => ({
        name: m.name,
        dueDate: m.dueDate,
        status: m.status,
        progress: m.status === "COMPLETED" ? 100 : m.status === "IN_PROGRESS" ? 50 : 0,
      })),
      pendingApprovals: pending,
      oldestPendingApprovalDays: pending > 0 ? 3 : 0,
      budget: {
        contractValue: Number(project.contractValue ?? 0),
        plannedCost: Number(project.plannedCost ?? 0),
        costIncurred,
      },
      capacity: { overloadedMembers: project.id === web.id ? 1 : 0, highestUtilization: project.id === web.id ? 96 : 74 },
    });

    await db.project.update({
      where: { id: project.id },
      data: {
        health: result.health,
        healthCheckedAt: now,
        healthSignals: result.signals as unknown as Prisma.InputJsonValue,
      },
    });
  }

  const members = await db.membership.count({ where: { organizationId: org.id } });
  const taskCount = await db.task.count({ where: { project: { organizationId: org.id } } });

  console.log("");
  console.log("✓ داده نمونه روند آماده شد");
  console.log(`  سازمان: ${org.name} (${org.slug})`);
  console.log(`  اعضا: ${members} · پروژه‌ها: ۳ · وظایف: ${taskCount}`);
  console.log(`  ورود نمونه: arash@ravand.demo / ${password}`);
  console.log(`  پورتال مشتری: kaveh@parstech.demo / ${password}`);
  console.log(`  گفتگوی هوش مصنوعی: ${conversation.id}`);
}

main()
  .catch((error) => {
    console.error("✗ خطا در اجرای seed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
