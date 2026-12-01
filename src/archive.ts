import { CHAIN_ID, isAddress, isTx, type Hex } from './domain.ts';
import type { StepRecord, Verification } from './chain.ts';

export async function loadArchive(): Promise<Verification> {
  const response = await fetch('/verification/index.json');
  const archive: Verification = await response.json();
  if (!response.ok || archive.schema !== 1 || archive.chainId !== CHAIN_ID || !Array.isArray(archive.steps)
    || (archive.contract !== null && !isAddress(archive.contract))) throw new Error('Verification index is invalid');
  return archive;
}

export function confirmedAmount(records: StepRecord[]) {
  const observed = new Map<Hex, bigint>();
  for (const entry of records) {
    if (entry.delivery?.status === 'confirmed' && entry.final && entry.successful && isTx(entry.delivery.id)) {
      observed.set(entry.delivery.id, BigInt(entry.delivery.amountWei));
    }
  }
  return Array.from(observed.values()).reduce((sum, value) => sum + value, 0n);
}
