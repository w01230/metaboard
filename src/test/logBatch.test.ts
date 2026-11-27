import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLogBatch } from '../utils/logBatch';

describe('production log batch', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('bounds 10,000 messages and schedules one commit per window', () => {
    const commit = vi.fn();
    const batch = createLogBatch<number>(300, commit, vi.fn());
    for (let i = 0; i < 10000; i++) batch.push(false, () => i);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(99);
    expect(commit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit.mock.calls[0][0]).toEqual(Array.from({ length: 300 }, (_, i) => i + 9700));
    batch.push(false, () => 10000);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(100);
    expect(commit).toHaveBeenCalledTimes(2);
  });

  it('counts paused messages without constructing or replaying them', () => {
    const commit = vi.fn();
    const unread = vi.fn();
    const create = vi.fn(() => 1);
    const batch = createLogBatch(300, commit, unread);
    for (let i = 0; i < 10000; i++) batch.push(true, create);
    expect(unread).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(100);
    expect(unread).toHaveBeenCalledTimes(1);
    expect(unread).toHaveBeenCalledWith(10000);
    batch.push(false, create);
    vi.advanceTimersByTime(100);
    expect(commit).toHaveBeenCalledWith([1]);
  });

  it('flushes before pause and discards pending work at lifecycle boundaries', () => {
    const commit = vi.fn();
    const unread = vi.fn();
    const batch = createLogBatch(300, commit, unread);
    batch.push(false, () => 1);
    batch.flush();
    batch.push(true, () => 2);
    expect(commit).toHaveBeenCalledWith([1]);
    batch.flush();
    expect(unread).toHaveBeenCalledWith(1);
    for (const boundary of ['clear', 'reconnect', 'dispose']) {
      batch.push(false, () => boundary);
      batch.push(true, () => boundary);
      batch.discard();
      expect(vi.getTimerCount()).toBe(0);
      vi.advanceTimersByTime(100);
    }
    expect(commit).toHaveBeenCalledTimes(1);
    expect(unread).toHaveBeenCalledTimes(1);
    batch.push(false, () => 'new source');
    vi.advanceTimersByTime(100);
    expect(commit).toHaveBeenLastCalledWith(['new source']);
  });

  it('drops pending unread on resume without dropping queued visible logs', () => {
    const commit = vi.fn();
    const unread = vi.fn();
    const batch = createLogBatch(300, commit, unread);
    batch.push(false, () => 'before pause');
    batch.flush(); // production pause boundary
    batch.push(true, () => 'not created');
    batch.clearUnread(); // production resume boundary resets the displayed count
    expect(vi.getTimerCount()).toBe(0);
    batch.push(false, () => 'after resume');
    batch.push(true, () => 'not created');
    batch.clearUnread();
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(100);
    expect(commit.mock.calls.map(([items]) => items)).toEqual([['before pause'], ['after resume']]);
    expect(unread).not.toHaveBeenCalled();
  });
});
