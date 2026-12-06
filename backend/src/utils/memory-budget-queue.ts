export interface MemoryBudgetQueueOptions {
  budgetBytes: number;
  maxWaiting: number;
  onRunFailure: (err: unknown) => void;
}

export interface QueueTicket {
  start(run: () => Promise<void>): void;
  cancel(): void;
}

export type QueueClaim =
  | { status: 'claimed'; ticket: QueueTicket }
  | { status: 'duplicate' }
  | { status: 'full' }
  | { status: 'closed' };

export interface MemoryBudgetQueue {
  claim(ownerId: number, reservedBytes: number): QueueClaim;
  close(): void;
}

interface QueueEntry {
  ownerId: number;
  reservedBytes: number;
  run: (() => Promise<void>) | null;
}

export function createMemoryBudgetQueue(options: MemoryBudgetQueueOptions): MemoryBudgetQueue {
  const waiting: QueueEntry[] = [];
  const owners = new Set<number>();
  let reservedBytes = 0;
  let closed = false;

  function fitsBudget(entryBytes: number): boolean {
    return reservedBytes === 0 || reservedBytes + entryBytes <= options.budgetBytes;
  }

  function startReadyEntries(): void {
    if (closed) return;
    for (let head = waiting[0]; head !== undefined; head = waiting[0]) {
      const { run } = head;
      if (run === null || !fitsBudget(head.reservedBytes)) return;
      waiting.shift();
      reservedBytes += head.reservedBytes;
      const entry = head;
      run()
        .catch(options.onRunFailure)
        .finally(() => {
          reservedBytes -= entry.reservedBytes;
          owners.delete(entry.ownerId);
          startReadyEntries();
        });
    }
  }

  return {
    claim(ownerId: number, entryBytes: number): QueueClaim {
      if (closed) return { status: 'closed' };
      if (owners.has(ownerId)) return { status: 'duplicate' };
      const startsNow = waiting.length === 0 && fitsBudget(entryBytes);
      if (!startsNow && waiting.length >= options.maxWaiting) return { status: 'full' };

      const entry: QueueEntry = { ownerId, reservedBytes: entryBytes, run: null };
      owners.add(ownerId);
      waiting.push(entry);

      return {
        status: 'claimed',
        ticket: {
          start(run: () => Promise<void>): void {
            entry.run = run;
            startReadyEntries();
          },
          cancel(): void {
            const index = waiting.indexOf(entry);
            if (index !== -1) waiting.splice(index, 1);
            owners.delete(ownerId);
            startReadyEntries();
          },
        },
      };
    },
    close(): void {
      closed = true;
    },
  };
}
