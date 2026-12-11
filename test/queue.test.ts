import { describe, expect, it, vi } from 'vitest';
import { JobQueue } from '@/server/ingestion/queue';

describe('JobQueue', () => {
  it('runs jobs one at a time, in order', async () => {
    const log: string[] = [];
    let active = 0;
    let overlapped = false;
    const queue = new JobQueue(async (id) => {
      active++;
      overlapped ||= active > 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      log.push(id);
      active--;
    });
    ['a', 'b', 'c'].forEach((id) => queue.enqueue(id));
    await queue.idle();
    expect(log).toEqual(['a', 'b', 'c']);
    expect(overlapped).toBe(false);
  });

  it('keeps going after a job fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const done: string[] = [];
    const queue = new JobQueue(async (id) => {
      if (id === 'bad') throw new Error('boom');
      done.push(id);
    });
    ['bad', 'good'].forEach((id) => queue.enqueue(id));
    await queue.idle();
    expect(done).toEqual(['good']);
    error.mockRestore();
  });

  it('ignores an id that is already waiting', async () => {
    const seen: string[] = [];
    const queue = new JobQueue(async (id) => void seen.push(id));
    queue.enqueue('a');
    queue.enqueue('b');
    queue.enqueue('b');
    await queue.idle();
    expect(seen).toEqual(['a', 'b']);
  });
});
