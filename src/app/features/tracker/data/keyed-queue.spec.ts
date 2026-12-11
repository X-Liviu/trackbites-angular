import { KeyedQueue } from './keyed-queue';

/** A promise the test resolves or rejects by hand, to control when a task ends. */
function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Lets the promises that are ready run. */
const flush = () => new Promise((resolve) => setTimeout(resolve));

describe('KeyedQueue', () => {
  it('runs tasks with the same key one after another', async () => {
    const queue = new KeyedQueue();
    const first = deferred();
    const started: string[] = [];

    void queue.run('food-1', () => {
      started.push('first');
      return first.promise;
    });
    const second = queue.run('food-1', async () => {
      started.push('second');
    });

    await flush();
    expect(started).toEqual(['first']);
    first.resolve();
    await second;
    expect(started).toEqual(['first', 'second']);
  });

  it('keeps the chain going after a failed task', async () => {
    const queue = new KeyedQueue();
    const failing = queue.run('food-1', () => Promise.reject(new Error('400')));
    const next = queue.run('food-1', async () => 'ok');
    await expect(failing).rejects.toThrow('400');
    await expect(next).resolves.toBe('ok');
  });

  it('does not make different keys wait for each other', async () => {
    const queue = new KeyedQueue();
    const blocked = deferred();
    void queue.run('food-1', () => blocked.promise);
    await expect(queue.run('food-2', async () => 'free')).resolves.toBe('free');
    blocked.resolve();
  });
});
