// DOC-DEPS: src/store/README.md -> docs/AI_USAGE_INVENTORY.md
let generation = 0;
export function invalidateAccountSession(): void { generation++; }

export function captureAccountSession(id?: string) {
  const start = generation;
  return (currentId?: string) => Boolean(id && currentId === id && generation === start);
}
