import { loadEnv } from '../../config/env';
import { LlmError, type ChatMessage, type CompleteOptions, type LlmProvider } from './types';

/** Works with Groq, Gemini, Ollama and other services that copy the OpenAI chat API. */
export class OpenAiCompatibleProvider implements LlmProvider {
  constructor(
    readonly name: string,
    private readonly baseUrl: string,
    private readonly apiKey: string,
    readonly model: string,
    private readonly timeoutMs = 60_000,
  ) {}

  async completeJson(messages: ChatMessage[], { maxTokens, signal }: CompleteOptions): Promise<string> {
    const timeout = AbortSignal.timeout(this.timeoutMs);
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: 0.1,
          max_tokens: maxTokens,
          response_format: { type: 'json_object' },
        }),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new LlmError(`${this.name} request failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
    if (!response.ok) throw new LlmError(`${this.name} returned HTTP ${response.status}`);
    const body = (await response.json()) as { choices?: { message?: { content?: string | null } }[] };
    const content = body.choices?.[0]?.message?.content;
    if (!content) throw new LlmError(`${this.name} returned an empty reply`);
    return content;
  }
}

/** Primary first, then the optional fallback. Empty if no model is configured. */
export function getLlmProviders(): LlmProvider[] {
  const env = loadEnv();
  const providers: LlmProvider[] = [];
  if (env.LLM_PRIMARY_BASE_URL && env.LLM_PRIMARY_API_KEY && env.LLM_PRIMARY_MODEL)
    providers.push(
      new OpenAiCompatibleProvider('primary', env.LLM_PRIMARY_BASE_URL, env.LLM_PRIMARY_API_KEY, env.LLM_PRIMARY_MODEL),
    );
  if (env.LLM_FALLBACK_BASE_URL && env.LLM_FALLBACK_API_KEY && env.LLM_FALLBACK_MODEL)
    providers.push(
      new OpenAiCompatibleProvider('fallback', env.LLM_FALLBACK_BASE_URL, env.LLM_FALLBACK_API_KEY, env.LLM_FALLBACK_MODEL),
    );
  return providers;
}
