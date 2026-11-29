import "server-only";
import { AiNotConfiguredError, AiProviderError, type AiCompletionRequest, type AiCompletionResult, type AiProviderAdapter } from "./types";

type Config = {
  provider: string;
  apiKey: string;
  model: string;
  baseUrl: string;
  timeoutMs: number;
};

export function getAiConfig(): Config | null {
  const apiKey = process.env.AI_API_KEY?.trim();
  if (!apiKey) return null;
  return {
    provider: (process.env.AI_PROVIDER || "openai").trim(),
    apiKey,
    model: (process.env.AI_MODEL || "gpt-4o-mini").trim(),
    baseUrl: (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
    timeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 30_000),
  };
}

export function aiStatus() {
  const config = getAiConfig();
  return {
    configured: Boolean(config),
    provider: config?.provider ?? null,
    model: config?.model ?? null,
  };
}

/**
 * Adapter for any OpenAI-compatible chat-completions API
 * (OpenAI, Azure-compatible gateways, OpenRouter, LM Studio, Ollama…).
 * The rest of the app depends only on `AiProviderAdapter`.
 */
export function createOpenAiCompatibleAdapter(config: Config): AiProviderAdapter {
  return {
    name: config.provider,
    defaultModel: config.model,
    async complete(request: AiCompletionRequest): Promise<AiCompletionResult> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), config.timeoutMs);
      const started = Date.now();
      try {
        const response = await fetch(`${config.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${config.apiKey}`,
          },
          body: JSON.stringify({
            model: request.model || config.model,
            messages: request.messages,
            temperature: request.temperature ?? 0.3,
            max_tokens: request.maxTokens ?? 900,
            ...(request.json ? { response_format: { type: "json_object" } } : {}),
          }),
          signal: controller.signal,
          cache: "no-store",
        });

        const body = (await response.json().catch(() => null)) as
          | {
              choices?: { message?: { content?: string } }[];
              usage?: { prompt_tokens?: number; completion_tokens?: number };
              error?: { message?: string };
            }
          | null;

        if (!response.ok) {
          throw new AiProviderError(
            body?.error?.message || `پاسخ ناموفق از سرویس هوش مصنوعی (${response.status})`,
            response.status === 401 ? "AI_AUTH" : response.status === 429 ? "AI_RATE_LIMIT" : "AI_PROVIDER_ERROR",
          );
        }

        const content = body?.choices?.[0]?.message?.content?.trim();
        if (!content) throw new AiProviderError("پاسخ خالی از سرویس هوش مصنوعی دریافت شد.", "AI_EMPTY_RESPONSE");

        return {
          content,
          usage: {
            promptTokens: body?.usage?.prompt_tokens ?? 0,
            completionTokens: body?.usage?.completion_tokens ?? 0,
          },
          model: request.model || config.model,
          provider: config.provider,
          latencyMs: Date.now() - started,
        };
      } catch (error) {
        if (error instanceof AiProviderError) throw error;
        if (error instanceof Error && error.name === "AbortError") {
          throw new AiProviderError("سرویس هوش مصنوعی در زمان مجاز پاسخ نداد.", "AI_TIMEOUT");
        }
        throw new AiProviderError("ارتباط با سرویس هوش مصنوعی برقرار نشد.", "AI_NETWORK");
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export function getAdapter(): AiProviderAdapter {
  const config = getAiConfig();
  if (!config) throw new AiNotConfiguredError();
  return createOpenAiCompatibleAdapter(config);
}
