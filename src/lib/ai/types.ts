export type AiChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type AiCompletionRequest = {
  messages: AiChatMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
};

export type AiUsage = {
  promptTokens: number;
  completionTokens: number;
};

export type AiCompletionResult = {
  content: string;
  usage: AiUsage;
  model: string;
  provider: string;
  latencyMs: number;
};

export interface AiProviderAdapter {
  name: string;
  defaultModel: string;
  complete(request: AiCompletionRequest): Promise<AiCompletionResult>;
}

export class AiProviderError extends Error {
  readonly code: string;
  constructor(message: string, code = "AI_PROVIDER_ERROR") {
    super(message);
    this.name = "AiProviderError";
    this.code = code;
  }
}

export class AiNotConfiguredError extends Error {
  constructor() {
    super("سرویس هوش مصنوعی پیکربندی نشده است.");
    this.name = "AiNotConfiguredError";
  }
}
