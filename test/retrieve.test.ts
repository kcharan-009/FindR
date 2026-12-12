import { describe, expect, it } from 'vitest';
import { isShortFollowUp, toTsQuery } from '@/server/rag/retrieve';

describe('toTsQuery', () => {
  it('keeps short numbers, so "week 2" can match "Week 2"', () => {
    expect(toTsQuery('what is covered in week 2')).toContain('2');
  });
  it('drops very short words and duplicates', () => {
    const q = toTsQuery('is it a a test test')!;
    expect(q.split(' | ').sort()).toEqual(['test']);
  });
  it('returns null when nothing is searchable', () => {
    expect(toTsQuery('? !')).toBeNull();
  });
});

describe('isShortFollowUp', () => {
  it('treats only very short questions with a previous question as follow-ups', () => {
    expect(isShortFollowUp('And Basic?', 'What does Pro cost?')).toBe(true);
    expect(isShortFollowUp('And Basic?', undefined)).toBe(false);
    expect(isShortFollowUp('What is the capital of France?', 'What does Pro cost?')).toBe(false);
  });
});
