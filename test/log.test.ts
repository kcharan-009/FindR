import { afterEach, describe, expect, it, vi } from 'vitest';
import { logError } from '@/server/log';

describe('logError', () => {
  afterEach(() => vi.restoreAllMocks());

  it('keeps the kind and message but not extra fields that can carry user data', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = Object.assign(new Error('duplicate key value'), {
      code: '23505',
      detail: 'Key (email)=(someone@example.com) already exists.',
      parameters: ['secret question text'],
    });
    logError('Request failed', error);
    const line = String(spy.mock.calls[0]![0]);
    expect(line).toContain('23505');
    expect(line).toContain('duplicate key value');
    expect(line).not.toContain('someone@example.com');
    expect(line).not.toContain('secret question text');
  });

  it('handles values that are not errors', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    logError('Request failed', 'raw string with private text');
    expect(String(spy.mock.calls[0]![0])).not.toContain('private text');
  });
});
