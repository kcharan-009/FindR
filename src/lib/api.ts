import type { ApiError, Message } from '@/shared/api';
import { supabase } from './supabase';

export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase().auth.getSession();
  return data.session ? { authorization: `Bearer ${data.session.access_token}` } : {};
}

async function fail(res: Response): Promise<never> {
  const body = (await res.json().catch(() => null)) as ApiError | null;
  throw new ApiClientError(res.status, body?.error.code ?? 'UNKNOWN', body?.error.message ?? 'Request failed');
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api/v1${path}`, {
    method: init.method ?? 'GET',
    headers: { ...(await authHeader()), ...(init.body ? { 'content-type': 'application/json' } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  if (!res.ok) await fail(res);
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export async function upload<T>(path: string, file: File): Promise<T> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`/api/v1${path}`, { method: 'POST', headers: await authHeader(), body: form });
  if (!res.ok) await fail(res);
  return (await res.json()) as T;
}

export type Stage = 'searching' | 'writing' | 'checking';

/** Sends a question and reports progress. Resolves with the saved answer. */
export async function ask(
  conversationId: string,
  question: string,
  onStage: (stage: Stage) => void,
  documentIds?: string[] | null,
): Promise<Message> {
  const res = await fetch(`/api/v1/conversations/${conversationId}/messages`, {
    method: 'POST',
    headers: { ...(await authHeader()), 'content-type': 'application/json' },
    body: JSON.stringify({ question, ...(documentIds?.length ? { documentIds } : {}) }),
  });
  if (!res.ok) await fail(res);
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() ?? '';
    for (const block of blocks) {
      const [eventLine, dataLine] = block.split('\n');
      const event = eventLine?.replace('event: ', '');
      const data = JSON.parse(dataLine?.replace('data: ', '') ?? 'null');
      if (event === 'status') onStage(data.stage);
      else if (event === 'done') return data.message as Message;
      else if (event === 'error') throw new ApiClientError(500, data.code, data.message);
    }
  }
  throw new ApiClientError(500, 'STREAM_ENDED', 'The connection closed before an answer arrived');
}
