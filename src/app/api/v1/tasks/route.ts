import { NextResponse } from "next/server";
import type { Prisma, TaskStatusCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { authenticateApiRequest, badRequest } from "@/server/api-auth";

const MAX_LIMIT = 100;
const CATEGORIES: TaskStatusCategory[] = [
  "BACKLOG",
  "TODO",
  "IN_PROGRESS",
  "REVIEW",
  "BLOCKED",
  "DONE",
];

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const limitParam = Number(searchParams.get("limit") ?? "50");
  const pageParam = Number(searchParams.get("page") ?? "1");
  if (!Number.isFinite(limitParam) || !Number.isFinite(pageParam) || limitParam < 1 || pageParam < 1) {
    return badRequest("پارامترهای صفحه‌بندی معتبر نیستند.");
  }
  const limit = Math.min(MAX_LIMIT, Math.floor(limitParam));
  const page = Math.floor(pageParam);

  const projectId = searchParams.get("projectId");
  const categoryParam = searchParams.get("status");
  if (categoryParam && !CATEGORIES.includes(categoryParam as TaskStatusCategory)) {
    return badRequest("وضعیت وظیفه معتبر نیست.");
  }

  if (projectId) {
    const project = await db.project.findFirst({
      where: { id: projectId, organizationId: auth.organizationId },
      select: { id: true },
    });
    if (!project) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "پروژه یافت نشد." } },
        { status: 404 },
      );
    }
  }

  const where: Prisma.TaskWhereInput = {
    archivedAt: null,
    project: { organizationId: auth.organizationId },
    ...(projectId ? { projectId } : {}),
    ...(categoryParam ? { status: { category: categoryParam as TaskStatusCategory } } : {}),
  };

  const [total, tasks] = await Promise.all([
    db.task.count({ where }),
    db.task.findMany({
      where,
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        title: true,
        priority: true,
        progress: true,
        estimateMinutes: true,
        dueDate: true,
        completedAt: true,
        updatedAt: true,
        project: { select: { id: true, key: true, name: true } },
        status: { select: { name: true, category: true } },
        assignee: { select: { id: true, name: true } },
      },
    }),
  ]);

  return NextResponse.json({
    data: tasks,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
}
