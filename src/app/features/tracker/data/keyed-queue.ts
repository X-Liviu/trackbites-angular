/**
 * Makes requests about the same item wait for each other. If the user changes a food to 50 g and
 * then to 80 g, both requests could cross on the way and 50 g could be saved last. With the food's
 * id as the key they go one at a time, in order. Requests with different keys do not wait.
 */
export class KeyedQueue {
  /** The last task of each key: the next one starts when it ends. */
  private readonly tails = new Map<string, Promise<unknown>>();

  run<T>(key: string, task: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(key) ?? Promise.resolve();
    const result = previous.then(task);
    // If this task fails, the next one must still run. The caller gets the error from `result`.
    const tail = result.catch(() => undefined);
    this.tails.set(key, tail);
    void tail.then(() => {
      // Nothing else was added meanwhile: forget the key, so the map does not grow forever.
      if (this.tails.get(key) === tail) this.tails.delete(key);
    });
    return result;
  }
}
