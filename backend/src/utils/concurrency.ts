export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  const pending = items.entries();
  let failed = false;

  async function work(): Promise<void> {
    const next = pending.next();
    if (failed || next.done === true) return;
    const [index, item] = next.value;
    try {
      results[index] = await fn(item, index);
    } catch (err) {
      failed = true;
      throw err;
    }
    return work();
  }

  const workerCount = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: workerCount }, work));
  return results;
}
