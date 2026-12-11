export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface CompleteOptions {
  maxTokens: number;
  signal?: AbortSignal;
}

/** Any chat model. Business logic only depends on this. */
export interface LlmProvider {
  readonly name: string;
  readonly model: string;
  /** Returns the model's reply as JSON text. */
  completeJson(messages: ChatMessage[], options: CompleteOptions): Promise<string>;
}

export class LlmError extends Error {}
