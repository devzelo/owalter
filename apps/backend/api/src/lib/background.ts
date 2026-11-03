/**
 * Work that runs after the response is sent. Used where the amount of work
 * depends on whether an account exists (issuing a code, writing a profile),
 * so how long a request takes can't reveal that. Failures are logged by type
 * only, like every other error.
 */
const pending = new Set<Promise<unknown>>();

export function inBackground(label: string, work: () => Promise<unknown>) {
  const task: Promise<unknown> = work()
    .catch((err: Error) => console.error(`[background] ${label} failed: ${err.name}`))
    .finally(() => pending.delete(task));
  pending.add(task);
}

/** Resolves once all background work has finished: for graceful shutdown, and for tests. */
export async function backgroundSettled() {
  while (pending.size > 0) await Promise.all([...pending]);
}
