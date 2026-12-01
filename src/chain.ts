import { abi, createClient, isSuccessful } from 'genlayer-js';
import { studionet } from 'genlayer-js/chains';
import { TransactionHashVariant } from 'genlayer-js/types';
import type { CalldataEncodable, Hash } from 'genlayer-js/types';
import { CHAIN_ID, isAddress, sameAddress, type Hex, type Stage } from './domain.ts';

export { studionet };
export const client = createClient({ chain: studionet });
export type Wei = string | number;
export type FacilityState = {
  stage: Stage; evidence_stage: Stage; ceiling: Wei; committed: Wei; funded: boolean; native_balance: Wei;
  principal: Wei; available: Wei; excess: Wei; restriction: string; review_required: boolean;
  generation: Wei; last_cutoff: Wei; expires_at: Wei;
};
export type FacilityConfig = {
  facility: string; incident: string; scope: string; repository: string; revision: string;
  principal: Wei; allocator: Hex; guardian: Hex; recipients: Hex[]; policy_hash: string; policy_version: string; ttl: number;
};
export type Decision = { kind: 'evidence'; key: string; cutoff: number; digest: string; outcome: Stage | 'REVIEW';
  findings: Record<string, [string, string]>; scope: string; generation: Wei };
export type Allocation = { kind: 'allocation'; id: string; request: string; amount: Wei; recipient: Hex; status: 'COMMITTED'; cumulative_committed: Wei; generation: Wei };
export type FacilityEvent = Decision | Allocation | { kind: 'restriction'; stage: Stage; ceiling: Wei; committed: Wei; excess: Wei; available: Wei } | { kind: 'funding'; wei: Wei };
type StudioTx = {
  tx_id: Hex; hash?: Hex; status: string; txExecutionResultName: string; sender: Hex; recipient: Hex;
  triggered_by?: Hex | null; triggered_on?: string | null; type: number; value: Wei; value_credited?: boolean;
  data: { calldata?: string; contract_code?: string; fee_accounting?: { total_refunded?: Wei } };
  fees?: { deposit: Wei; userValue: Wei; consumed?: Record<string, unknown>; distribution?: Record<string, unknown> };
  result?: unknown; result_name?: string;
  consensus_data?: { leader_receipt?: unknown; votes?: Record<string, string> };
  consensus_history?: { latestDecision?: { status?: string } };
  execution_mode?: string;
};
export type History = { hash: Hex; status: string; type: number; value: Wei; from_address?: Hex; to_address?: Hex; triggered_by?: Hex | null };
export type Snapshot = { startedAt: string; observedAt: string; contract: Hex; recipient: Hex;
  contractWei: Hex; recipientWei: Hex; recipientNonce: Hex; recipientCode: Hex;
  contractHistory: History[]; recipientHistory: History[] };

export type Delivery = {
  status: 'confirmed'; parent: Hex; id: Hex; contract: Hex; recipient: Hex; amountWei: string;
  before: Snapshot; after: Snapshot; send: StudioTx; receipt: Record<string, unknown>;
};
export type StepRecord = {
  id: string; title: string; parent?: Hex; walletHash?: Hex; final?: boolean; status?: string; successful?: boolean;
  receipt?: StudioTx; evmReceipt?: Record<string, unknown>; state?: FacilityState; config?: FacilityConfig;
  before?: Snapshot; after?: Snapshot; delivery?: Delivery; decision?: Decision; record?: Allocation;
  quote?: { feeWei: string; userWei: string; executionWei: string; messageWei: string }; issue?: string;
};
export type Verification = { schema: 1; chainId: 61999; contract: Hex | null; sourceSha256?: string; sourceRevision?: string;
  historicalRevision?: string; capturedAt?: string; checkedAt?: string; config?: FacilityConfig; state?: FacilityState;
  steps: StepRecord[]; attempts?: StepRecord[]; runStatus?: 'paused' | 'complete' };

export async function rpc<T>(method: string, params: unknown[] = []): Promise<T> {
  const response = await fetch('https://studio.genlayer.com/api', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(10_000),
  });
  const envelope = await response.json();
  if (!response.ok || envelope.error || !Object.hasOwn(envelope, 'result')) throw new Error(envelope.error?.message || 'Studionet read failed');
  return envelope.result as T;
}

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export async function readFinal<T>(address: Hex, functionName: string, args: CalldataEncodable[] = []): Promise<T> {
  return await client.readContract({ address, functionName, args, transactionHashVariant: TransactionHashVariant.LATEST_FINAL }) as T;
}

export async function currentFacility(address: Hex) {
  const [chain, state, config] = await Promise.all([
    rpc<Hex>('eth_chainId'), readFinal<FacilityState>(address, 'get_state'), readFinal<FacilityConfig>(address, 'get_config'),
  ]);
  assert(Number(chain) === CHAIN_ID && config && state && isAddress(config.allocator) && state.stage in { LOCKED: 1, LIMITED: 1, RESTORED: 1 }, 'Unexpected finalized facility response');
  return { state, config };
}

export async function snapshot(contract: Hex, recipient: Hex): Promise<Snapshot> {
  const startedAt = new Date().toISOString();
  const [contractWei, recipientWei, nonce, code, contractHistory, recipientHistory] = await Promise.all([
    rpc<Hex>('eth_getBalance', [contract, 'latest']), rpc<Hex>('eth_getBalance', [recipient, 'latest']),
    rpc<Hex>('eth_getTransactionCount', [recipient, 'latest']), rpc<Hex>('eth_getCode', [recipient, 'latest']),
    rpc<History[]>('sim_getTransactionsForAddress', [contract]), rpc<History[]>('sim_getTransactionsForAddress', [recipient]),
  ]);
  assert(code === '0x', 'Approved recipient has code');
  const extract = (items: History[]) => items.map(({ hash, status, type, value, from_address, to_address, triggered_by }) =>
    ({ hash, status, type, value: String(value), from_address, to_address, triggered_by }));
  return { startedAt, observedAt: new Date().toISOString(), contract, recipient, contractWei, recipientWei,
    recipientNonce: nonce, recipientCode: code, contractHistory: extract(contractHistory), recipientHistory: extract(recipientHistory) };
}

export function newHistory(before: History[], after: History[]) {
  const previous = new Set(before.map(event => event.hash));
  return after.filter(event => !previous.has(event.hash));
}

export function reconciliation(before: Snapshot, after: Snapshot, parent: Hex, child: Hex, amount: bigint) {
  const contractHistory = newHistory(before.contractHistory, after.contractHistory);
  const recipientHistory = newHistory(before.recipientHistory, after.recipientHistory);
  return before.observedAt <= after.startedAt && sameAddress(before.contract, after.contract) && sameAddress(before.recipient, after.recipient)
    && BigInt(before.contractWei) - BigInt(after.contractWei) === amount
    && BigInt(after.recipientWei) - BigInt(before.recipientWei) === amount
    && before.recipientNonce === after.recipientNonce && contractHistory.length === 2
    && contractHistory.some(event => event.hash === parent) && contractHistory.some(event => event.hash === child && event.triggered_by === parent)
    && recipientHistory.length === 1 && recipientHistory[0].hash === child;
}

export async function deliveryProof(before: Snapshot, parent: Hex, amount: bigint, after: Snapshot): Promise<Delivery | null> {
  const linked = newHistory(before.contractHistory, after.contractHistory).filter(event => event.triggered_by === parent);
  if (linked.length === 0 || linked[0].status !== 'FINALIZED') return null;
  assert(linked.length === 1, 'Unexpected count of child transactions');
  const id = linked[0].hash;
  const [send, receipt] = await Promise.all([
    rpc<StudioTx>('gen_getStudioTransactionByHash', [id, true]), rpc<Record<string, unknown>>('eth_getTransactionReceipt', [id]),
  ]);
  assert(send.tx_id === id && send.type === 0 && send.status === 'FINALIZED' && send.triggered_on === 'finalized'
    && send.value_credited === true && send.triggered_by === parent && BigInt(send.value) === amount
    && sameAddress(send.sender, before.contract) && sameAddress(send.recipient, before.recipient)
    && receipt.status === '0x1' && receipt.transactionHash === id
    && sameAddress(receipt.from, before.contract) && sameAddress(receipt.to, before.recipient), 'Unproven SEND settlement');
  assert(reconciliation(before, after, parent, id, amount), 'Balance reconciliation failed');
  return { status: 'confirmed', parent, id, contract: before.contract, recipient: before.recipient, amountWei: amount.toString(),
    before, after, send, receipt };
}

export async function statusOf(hash: Hex) {
  const tx = await client.getTransaction({ hash: hash as Hash });
  const decoded = tx.txDataDecoded;
  return { name: tx.statusName ?? 'SUBMITTED', execution: tx.txExecutionResultName, successful: isSuccessful(tx),
    contract: decoded && 'contractAddress' in decoded ? decoded.contractAddress : undefined };
}

export async function finalizedReceipt(hash: Hex) {
  const [receipt, evmReceipt] = await Promise.all([
    rpc<StudioTx>('gen_getStudioTransactionByHash', [hash, true]), rpc<Record<string, unknown>>('eth_getTransactionReceipt', [hash]),
  ]);
  assert(receipt?.tx_id === hash && receipt.status === 'FINALIZED', 'GenLayer final receipt not available');
  return { receipt, evmReceipt };
}

export function callFrom(receipt: StudioTx) {
  const raw = receipt.data.calldata;
  if (!raw) return {};
  const array = Uint8Array.from(atob(raw), c => c.charCodeAt(0));
  const decoded = abi.calldata.decode(array);
  if (decoded instanceof Map) return { method: decoded.get(''), args: decoded.get('args') };
  if (decoded && typeof decoded === 'object') {
    const object = decoded as Record<string, unknown>;
    return { method: object[''], args: object.args };
  }
  return {};
}

export function hasUserError(receipt: StudioTx, reason: string) {
  if (receipt.txExecutionResultName !== 'FINISHED_WITH_ERROR') return false;
  const leader = receipt.consensus_data?.leader_receipt;
  const entries: unknown[] = Array.isArray(leader) ? leader : [leader];
  return receipt.result === reason || entries.some(entry => {
    if (!entry || typeof entry !== 'object' || !('mode' in entry) || entry.mode !== 'leader'
      || !('result' in entry) || typeof entry.result !== 'string') return false;
    try {
      const bytes = Uint8Array.from(atob(entry.result), char => char.charCodeAt(0));
      return bytes[0] === 1 && new TextDecoder().decode(bytes.subarray(1)) === reason;
    } catch {
      return false;
    }
  });
}
