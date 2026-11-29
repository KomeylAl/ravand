export type AppErrorCode =
  | "VALIDATION_ERROR"
  | "AUTHENTICATION_ERROR"
  | "AUTHORIZATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMIT"
  | "EXTERNAL_SERVICE"
  | "INTERNAL";

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly status: number;
  readonly details?: Record<string, string[]>;

  constructor(
    code: AppErrorCode,
    message: string,
    options?: { status?: number; details?: Record<string, string[]> },
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = options?.status ?? DEFAULT_STATUS[code];
    this.details = options?.details;
  }
}

const DEFAULT_STATUS: Record<AppErrorCode, number> = {
  VALIDATION_ERROR: 422,
  AUTHENTICATION_ERROR: 401,
  AUTHORIZATION_ERROR: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMIT: 429,
  EXTERNAL_SERVICE: 502,
  INTERNAL: 500,
};

export const validationError = (message: string, details?: Record<string, string[]>) =>
  new AppError("VALIDATION_ERROR", message, { details });
export const authError = (message = "برای ادامه باید وارد حساب خود شوید.") =>
  new AppError("AUTHENTICATION_ERROR", message);
export const forbidden = (message = "شما اجازه انجام این عملیات را ندارید.") =>
  new AppError("AUTHORIZATION_ERROR", message);
export const notFound = (message = "موردی یافت نشد.") => new AppError("NOT_FOUND", message);
export const conflict = (message: string) => new AppError("CONFLICT", message);
export const rateLimited = (message = "تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.") =>
  new AppError("RATE_LIMIT", message);
export const externalServiceError = (message = "سرویس خارجی در دسترس نیست.") =>
  new AppError("EXTERNAL_SERVICE", message);

export function isAuthorizationError(error: unknown): boolean {
  return error instanceof AppError && error.code === "AUTHORIZATION_ERROR";
}

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; code: AppErrorCode; details?: Record<string, string[]> };

export function toActionResult(error: unknown): ActionResult<never> {
  if (isZodError(error)) {
    const first = error.issues[0];
    const details: Record<string, string[]> = {};
    for (const issue of error.issues) {
      const key = String(issue.path[0] ?? "_form");
      (details[key] ||= []).push(issue.message);
    }
    return {
      ok: false,
      error: first?.message ?? "اطلاعات واردشده معتبر نیست.",
      code: "VALIDATION_ERROR",
      details,
    };
  }
  if (error instanceof AppError) {
    return { ok: false, error: error.message, code: error.code, details: error.details };
  }
  return {
    ok: false,
    error: "خطای غیرمنتظره‌ای رخ داد. دوباره تلاش کنید.",
    code: "INTERNAL",
  };
}

/**
 * Wraps a server action body, converting domain errors into a serializable
 * result. Re-throws Next.js control-flow errors (redirect / notFound).
 */
export async function action<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data };
  } catch (error) {
    if (isFrameworkError(error)) throw error;
    return toActionResult(error);
  }
}

function isZodError(error: unknown): error is { issues: { path: PropertyKey[]; message: string }[] } {
  return (
    typeof error === "object" &&
    error !== null &&
    "issues" in error &&
    Array.isArray((error as { issues?: unknown }).issues) &&
    "name" in error &&
    (error as { name?: unknown }).name === "ZodError"
  );
}

function isFrameworkError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_")
  );
}
