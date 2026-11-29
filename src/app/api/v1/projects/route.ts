import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { authenticateApiRequest, badRequest } from "@/server/api-auth";

const MAX_LIMIT = 50;

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const limitParam = Number(searchParams.get("limit") ?? "20");
  const pageParam = Number(searchParams.get("page") ?? "1");
  if (!Number.isFinite(limitParam) || !Number.isFinite(pageParam) || limitParam < 1 || pageParam < 1) {
    return badRequest("پارامترهای صفحه‌بندی معتبر نیستند.");
  }
  const limit = Math.min(MAX_LIMIT, Math.floor(limitParam));
  const page = Math.floor(pageParam);
  const statusParam = searchParams.get("status");
  const allowedStatuses = ["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"] as const;
  if (statusParam && !allowedStatuses.includes(statusParam as (typeof allowedStatuses)[number])) {
    return badRequest("وضعیت پروژه معتبر نیست.");
  }
  const status = statusParam as (typeof allowedStatuses)[number] | null;

  const where = {
    organizationId: auth.organizationId,
    archivedAt: null,
    ...(status ? { status } : {}),
  };

  const [total, projects] = await Promise.all([
    db.project.count({ where }),
    db.project.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        key: true,
        name: true,
        status: true,
        health: true,
        priority: true,
        startDate: true,
        dueDate: true,
        contractValue: true,
        updatedAt: true,
        client: { select: { id: true, name: true } },
        manager: { select: { id: true, name: true } },
      },
    }),
  ]);

  const taskRows = projects.length
    ? await db.task.findMany({
        where: { projectId: { in: projects.map((p) => p.id) }, archivedAt: null },
        select: { projectId: true, status: { select: { category: true } } },
      })
    : [];
  const stats = new Map<string, { total: number; done: number }>();
  for (const task of taskRows) {
    const entry = stats.get(task.projectId) ?? { total: 0, done: 0 };
    entry.total += 1;
    if (task.status.category === "DONE") entry.done += 1;
    stats.set(task.projectId, entry);
  }

  return NextResponse.json({
    data: projects.map((project) => {
      const entry = stats.get(project.id) ?? { total: 0, done: 0 };
      return {
        ...project,
        progress: entry.total > 0 ? Math.round((entry.done / entry.total) * 100) : 0,
        taskCount: entry.total,
        doneTaskCount: entry.done,
      };
    }),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
}
