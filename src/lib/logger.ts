type Level = "debug" | "info" | "warn" | "error";

type LogPayload = Record<string, unknown>;

const REDACTED_KEYS = /password|token|secret|authorization|cookie|apikey|api_key/i;

function redact(payload: LogPayload): LogPayload {
  const out: LogPayload = {};
  for (const [key, value] of Object.entries(payload)) {
    if (REDACTED_KEYS.test(key)) out[key] = "[redacted]";
    else if (value instanceof Error) out[key] = { name: value.name, message: value.message };
    else out[key] = value;
  }
  return out;
}

function emit(level: Level, message: string, payload?: LogPayload) {
  if (level === "debug" && process.env.NODE_ENV === "production") return;
  const entry = {
    level,
    time: new Date().toISOString(),
    message,
    ...(payload ? redact(payload) : {}),
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  debug: (message: string, payload?: LogPayload) => emit("debug", message, payload),
  info: (message: string, payload?: LogPayload) => emit("info", message, payload),
  warn: (message: string, payload?: LogPayload) => emit("warn", message, payload),
  error: (message: string, payload?: LogPayload) => emit("error", message, payload),
};
