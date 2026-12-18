// DOC-DEPS: src/store/README.md -> src/store/useOutboxStore.ts
// A deletion must follow any already-sent upsert for this account and message.
const writes = new Map<string, Promise<void>>();

export function waitForMessageWrites(owner: string, id: string): Promise<void> {
  return writes.get(owner + ':' + id) ?? Promise.resolve();
}

export function writeMessage(owner: string, id: string, write: () => Promise<void>): Promise<void> {
  const key = owner + ':' + id;
  const pending = writes.get(key);
  const task = pending ? pending.then(write) : write();
  const settled = task.catch(() => undefined);
  writes.set(key, settled);
  void settled.then(() => {
    if (writes.get(key) === settled) writes.delete(key);
  });
  return task;
}
