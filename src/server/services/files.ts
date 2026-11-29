import "server-only";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { forbidden, notFound, validationError } from "@/lib/errors";
import type { OrgContext } from "@/server/auth/context";
import { can } from "@/server/auth/context";
import { scopedFile, scopedProject, scopedTask } from "./guards";
import { ACTIVITY, recordActivity } from "./activity";

export const MAX_FILE_BYTES = 20 * 1024 * 1024;

const ALLOWED_MIME = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/csv",
  "text/markdown",
  "application/zip",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "video/mp4",
];

export function uploadRoot(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads"));
}

function safeExtension(name: string): string {
  const ext = path.extname(name).toLowerCase();
  return /^\.[a-z0-9]{1,8}$/.test(ext) ? ext : "";
}

function resolveStoragePath(storageKey: string): string {
  const root = uploadRoot();
  const resolved = path.resolve(root, storageKey);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw notFound("فایل یافت نشد.");
  }
  return resolved;
}

export type UploadInput = {
  formData: FormData;
  projectId?: string | null;
  taskId?: string | null;
  milestoneId?: string | null;
  clientVisible?: boolean;
  parentFileId?: string | null;
};

export async function saveUploadedFile(ctx: OrgContext, input: UploadInput) {
  if (!can(ctx, "file.upload")) throw forbidden("اجازه بارگذاری فایل را ندارید.");
  if (ctx.isClient) throw forbidden("مشتریان نمی‌توانند فایل بارگذاری کنند.");

  const blob = input.formData.get("file");
  if (!(blob instanceof File) || blob.size === 0) {
    throw validationError("فایلی انتخاب نشده است.", { file: ["فایل را انتخاب کنید."] });
  }
  if (blob.size > MAX_FILE_BYTES) {
    throw validationError("حجم فایل بیش از ۲۰ مگابایت است.", { file: ["حداکثر حجم مجاز ۲۰ مگابایت است."] });
  }
  const mimeType = blob.type || "application/octet-stream";
  if (!ALLOWED_MIME.includes(mimeType)) {
    throw validationError("نوع فایل مجاز نیست.", { file: ["فقط تصویر، PDF، متن، آفیس، ZIP و ویدیو MP4 مجاز است."] });
  }

  let projectId = input.projectId ?? null;
  const taskId = input.taskId ?? null;
  const milestoneId = input.milestoneId ?? null;

  if (taskId) {
    const { task } = await scopedTask(ctx, taskId);
    if (projectId && projectId !== task.projectId) throw validationError("تسک به این پروژه تعلق ندارد.");
    projectId = task.projectId;
  }
  if (projectId) await scopedProject(ctx, projectId);
  if (milestoneId) {
    const milestone = await db.milestone.findUnique({ where: { id: milestoneId }, include: { project: true } });
    if (!milestone || milestone.project.organizationId !== ctx.organization.id) {
      throw validationError("مرحله انتخاب‌شده معتبر نیست.");
    }
    if (projectId && milestone.projectId !== projectId) throw validationError("مرحله به این پروژه تعلق ندارد.");
    projectId = milestone.projectId;
  }
  if (!projectId) throw validationError("فایل باید به یک پروژه، تسک یا مرحله متصل باشد.");

  let version = 1;
  if (input.parentFileId) {
    const parent = await scopedFile(ctx, input.parentFileId);
    if (parent.projectId !== projectId) throw validationError("نسخه قبلی متعلق به پروژه دیگری است.");
    version = parent.version + 1;
  }

  const originalName = blob.name.replace(/[\\/:*?"<>|]/g, "_").slice(0, 180) || "file";
  const storageKey = path.join(/*turbopackIgnore: true*/ ctx.organization.id, projectId, `${randomUUID()}${safeExtension(originalName)}`);
  const absolutePath = resolveStoragePath(storageKey);
  await fs.mkdir(path.dirname(absolutePath), { recursive: true });
  await fs.writeFile(absolutePath, Buffer.from(await blob.arrayBuffer()));

  const file = await db.file.create({
    data: {
      organizationId: ctx.organization.id,
      projectId,
      taskId,
      milestoneId,
      uploadedById: ctx.user.id,
      name: originalName,
      mimeType,
      size: blob.size,
      storageKey,
      version,
      parentFileId: input.parentFileId ?? null,
      clientVisible: input.clientVisible ?? false,
      description: typeof input.formData.get("description") === "string" ? String(input.formData.get("description")).slice(0, 500) : null,
    },
    include: { uploadedBy: { select: { id: true, name: true, avatarColor: true } } },
  });

  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: ACTIVITY.FILE_UPLOADED,
    projectId,
    taskId,
    data: { name: file.name, size: file.size, version },
  });

  return file;
}

export async function listProjectFiles(ctx: OrgContext, projectId: string) {
  const project = await scopedProject(ctx, projectId);
  return db.file.findMany({
    where: {
      organizationId: ctx.organization.id,
      projectId: project.id,
      deletedAt: null,
      ...(ctx.isClient ? { clientVisible: true } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      uploadedBy: { select: { id: true, name: true, avatarColor: true } },
      task: { select: { id: true, title: true } },
      _count: { select: { approvals: true } },
    },
  });
}

export async function listAllFiles(ctx: OrgContext, options: { search?: string; projectId?: string } = {}) {
  const access = ctx.isClient
    ? { clientId: ctx.membership.clientId ?? "__none__" }
    : {};
  return db.file.findMany({
    where: {
      organizationId: ctx.organization.id,
      deletedAt: null,
      ...(ctx.isClient ? { clientVisible: true } : {}),
      ...(options.projectId ? { projectId: options.projectId } : {}),
      ...(options.search ? { name: { contains: options.search, mode: "insensitive" } } : {}),
      ...(Object.keys(access).length ? { project: access } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      uploadedBy: { select: { id: true, name: true, avatarColor: true } },
      project: { select: { id: true, name: true, key: true, color: true } },
    },
  });
}

export async function deleteFile(ctx: OrgContext, fileId: string) {
  const file = await scopedFile(ctx, fileId);
  if (file.uploadedById !== ctx.user.id && !can(ctx, "file.delete")) {
    throw forbidden("اجازه حذف این فایل را ندارید.");
  }
  await db.file.update({ where: { id: file.id }, data: { deletedAt: new Date() } });
}

/** Returns file bytes for the authorized download route; access is re-checked. */
export async function readFileForDownload(ctx: OrgContext, fileId: string) {
  const file = await scopedFile(ctx, fileId);
  const absolutePath = resolveStoragePath(file.storageKey);
  try {
    const data = await fs.readFile(/*turbopackIgnore: true*/ absolutePath);
    return { file, data };
  } catch {
    throw notFound("فایل روی فضای ذخیره‌سازی موجود نیست.");
  }
}

export function isInlineMime(mimeType: string): boolean {
  return (
    mimeType.startsWith("image/") ||
    mimeType === "application/pdf" ||
    mimeType === "text/plain"
  );
}
