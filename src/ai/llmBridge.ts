export interface LlmBridgeConfig {
  providerName: string;
  endpoint: string;
  model: string;
  consentGranted: boolean;
  maxRequestsPerSession: number;
  maxCostUsd: number;
  timeoutMs: number;
  requestsUsed: number;
  costUsedUsd: number;
  tokensUsed: number;
}

export interface LlmBridgeResponse {
  ok: boolean;
  text?: string;
  error?: string;
  tokensUsed?: number;
  estimatedCostUsd?: number;
}

export function createDefaultLlmConfig(): LlmBridgeConfig {
  return {
    providerName: 'openai-compatible',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
    consentGranted: false,
    maxRequestsPerSession: 10,
    maxCostUsd: 0.25,
    timeoutMs: 15000,
    requestsUsed: 0,
    costUsedUsd: 0,
    tokensUsed: 0,
  };
}

/**
 * Безопасный мост для необязательных внешних ИИ-вызовов.
 * Всегда блокирует сетевой вызов без явного разрешения пользователя («Разрешить подключение»)
 * и при превышении лимитов запросов или бюджета.
 */
export async function invokeExternalLlmSafely(
  config: LlmBridgeConfig,
  prompt: string,
  signal?: AbortSignal
): Promise<LlmBridgeResponse> {
  if (!config.consentGranted) {
    return {
      ok: false,
      error:
        'Внешнее подключение не разрешено. Нажмите кнопку «Разрешить подключение» или используйте автономного символического ученика.',
    };
  }
  if (config.requestsUsed >= config.maxRequestsPerSession) {
    return {
      ok: false,
      error: `Достигнут лимит запросов сессии (${config.maxRequestsPerSession}).`,
    };
  }
  if (config.costUsedUsd >= config.maxCostUsd) {
    return {
      ok: false,
      error: `Достигнут лимит бюджета сессии (\$${config.maxCostUsd}).`,
    };
  }
  if (signal?.aborted) {
    return { ok: false, error: 'Запрос отменён пользователем.' };
  }

  if (typeof window !== 'undefined' && window.worldlabDesktop?.isElectron) {
    return window.worldlabDesktop.callExternalLlm({
      provider: config.providerName,
      endpoint: config.endpoint,
      model: config.model,
      prompt,
      maxTokens: 450,
      timeoutMs: config.timeoutMs,
    });
  }

  return {
    ok: false,
    error:
      'Внешний API-ключ защищённо хранится только в настольной среде Electron (safeStorage). В текущем режиме используйте автономного символического ученика.',
  };
}
