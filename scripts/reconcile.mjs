/**
 * Verify the recorded run using read-only Studio APIs and retain public evidence.
 * node scripts/reconcile.mjs .local/v3-stage2-session.json [public-source-commit]
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { abi, createClient } from 'genlayer-js';
import { studionet } from 'genlayer-js/chains';
import { TransactionHashVariant } from 'genlayer-js/types';
import { hasUserError } from '../src/chain.ts';

const file = process.argv[2];
const stage2 = JSON.parse(readFileSync(file, 'utf8'));
const stage1 = JSON.parse(readFileSync('evidence/consensus-repair/stage1-verification.json', 'utf8'));
const capture = { ...stage2, ...(process.argv[3] ? { sourceRevision: process.argv[3] } : {}),
  steps: [...stage1.session.steps, ...stage2.steps] };
const source = readFileSync('contracts/sluvara.py');
const root = 'https://raw.githubusercontent.com/alaminvyn/sluvara-genlayer';
const owner = '0xf6dBF59cCaA56D044c3e7Bb72a136B96C277d52B';
const recipient = '0xD62c747bC929025ea2b337Da8dfFf8c95d84A265';
const unit = 100_000_000_000n;
const principal = 100n * unit;
const digest = value => createHash('sha256').update(value).digest('hex');
const json = object => JSON.stringify(object, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2) + '\n';
const equalAddress = (a, b) => a?.toLowerCase() === b?.toLowerCase();
const difference = (before, after) => {
  const seen = new Set(before.map(item => item.hash));
  return after.filter(item => !seen.has(item.hash));
};
const client = createClient({ chain: studionet });
const address = capture.contract;
const ids = ['deploy', 'locked', 'limited', 'fund', 'limited-delivery', 'over-cap',
  'restored', 'restored-delivery', 'downgrade', 'ambiguous'];
const outcomes = { locked: 'LOCKED', limited: 'LIMITED', restored: 'RESTORED', ambiguous: 'REVIEW' };
const publicDir = 'public/verification';
const archiveDir = 'evidence/production-v3';

async function rpc(method, params = []) {
  const response = await fetch('https://studio.genlayer.com/api', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(12_000) });
  const envelope = await response.json();
  assert.ok(response.ok && Object.hasOwn(envelope, 'result'), envelope.error?.message || method);
  return envelope.result;
}

async function finalView(functionName, args = []) {
  return client.readContract({ address, functionName, args, transactionHashVariant: TransactionHashVariant.LATEST_FINAL });
}

function decode(raw) {
  const value = abi.calldata.decode(Buffer.from(raw, 'base64'));
  return value instanceof Map ? Object.fromEntries(value) : value;
}

assert.equal(capture.chainId, 61999);
assert.equal(stage1.verdict, 'PASS');
assert.equal(stage2.phase, 'v3-stage2');
assert.equal(stage2.halted, undefined);
assert.ok(equalAddress(capture.contract, stage1.address));
assert.equal(capture.historicalRevision, stage1.session.historicalRevision);
assert.equal(capture.sourceSha256, stage1.sourceSha256);
assert.deepEqual(capture.steps.map(step => step.id), ids);
assert.ok(capture.steps.every(step => step.final && step.parent));
assert.equal(new Set(capture.steps.map(step => step.parent)).size, 10);
assert.equal(digest(source), capture.sourceSha256);
if (capture.sourceRevision) {
  assert.match(capture.sourceRevision, /^[a-f0-9]{40}$/);
  const publicSource = await fetch(`${root}/${capture.sourceRevision}/contracts/sluvara.py`);
  assert.ok(publicSource.ok);
  assert.deepEqual(Buffer.from(await publicSource.arrayBuffer()), source);
}
const config = await finalView('get_config');
assert.ok(equalAddress(config.allocator, owner) && equalAddress(config.guardian, owner)
  && config.recipients.length === 1 && equalAddress(config.recipients[0], recipient));
assert.equal(config.revision, capture.historicalRevision);
assert.equal(config.policy_version, 'sluvara/recovery/3');
assert.equal(digest(await client.getContractCode(address)), capture.sourceSha256);
assert.equal(Number(await rpc('eth_chainId')), 61999);
const events = await finalView('list_events', [0, 20]);

const compact = [];
const finalizedRecords = new Map();
const feeRows = [];
const deliveryRows = [];
for (const [position, entry] of capture.steps.entries()) {
  const [receipt, evmReceipt] = await Promise.all([
    rpc('gen_getStudioTransactionByHash', [entry.parent, true]), rpc('eth_getTransactionReceipt', [entry.parent]),
  ]);
  const failure = entry.id === 'over-cap';
  assert.equal(receipt.tx_id, entry.parent);
  assert.equal(receipt.status, 'FINALIZED');
  assert.equal(receipt.txExecutionResultName, failure ? 'FINISHED_WITH_ERROR' : 'FINISHED_WITH_RETURN');
  assert.equal(receipt.consensus_history?.latestDecision?.status, 'ACCEPTED');
  assert.ok(equalAddress(receipt.sender, owner) && equalAddress(receipt.recipient, address));
  assert.equal(evmReceipt.transactionHash, entry.parent);
  assert.ok(equalAddress(evmReceipt.from, owner) && equalAddress(evmReceipt.to, studionet.consensusMainContract.address));
  assert.equal(BigInt(receipt.value), entry.id === 'fund' ? principal : 0n);
  assert.equal(BigInt(receipt.fees.userValue), BigInt(receipt.value));
  assert.equal(BigInt(receipt.fees.deposit), BigInt(entry.quote.feeWei));
  assert.ok(BigInt(receipt.fees.deposit) <= 120_000_000_000_000_000n);
  const refund = BigInt(receipt.data.fee_accounting.total_refunded);
  const deposit = BigInt(receipt.fees.deposit);
  assert.ok(refund >= 0n && refund <= deposit);
  feeRows.push({ key: entry.id, parent: entry.parent, principalWei: String(receipt.value), protocolDepositWei: String(deposit),
    refundWei: String(refund), netFeeWei: String(deposit - refund) });
  const packed = { ...entry, receipt, evmReceipt };
  if (position > 0) {
    const call = decode(receipt.data.calldata);
    const methods = { fund: 'fund', locked: 'review', limited: 'review', restored: 'review', ambiguous: 'review', downgrade: 'restrict' };
    assert.equal(call[''], methods[entry.id] || 'allocate');
    packed.decodedCall = call;
  }
  if (entry.id in outcomes) {
    const votes = Object.values(receipt.consensus_data?.votes || {});
    assert.ok(votes.filter(vote => vote === 'agree').length > votes.filter(vote => vote === 'disagree').length);
    const decision = await finalView('get_decision', [entry.decision.key]);
    assert.deepEqual(JSON.parse(json(decision)), entry.decision);
    assert.equal(decision.outcome, outcomes[entry.id]);
    assert.equal(decision.policy_hash, config.policy_hash);
    assert.equal(decision.scope, config.scope);
    assert.deepEqual(packed.decodedCall.args, [decision.key]);
    const packet = await fetch(`${root}/${config.revision}/public/historical/${decision.key}.json`);
    assert.ok(packet.ok);
    assert.equal(digest(Buffer.from(await packet.arrayBuffer())), decision.digest);
  }
  if (entry.id === 'fund') {
    assert.ok(entry.state.funded && BigInt(entry.before.contractWei) === 0n && BigInt(entry.after.contractWei) === principal);
    assert.equal(entry.after.recipientWei, entry.before.recipientWei);
    assert.equal(BigInt(entry.before.recipientWei), BigInt(stage1.baseline.recipientBalanceWei));
    assert.deepEqual(difference(entry.before.contractHistory, entry.after.contractHistory).map(item => item.hash), [entry.parent]);
    assert.equal(difference(entry.before.recipientHistory, entry.after.recipientHistory).length, 0);
  }
  if (entry.delivery || failure) {
    const start = entry.before;
    const end = entry.after;
    assert.ok(start.observedAt <= end.startedAt);
    assert.ok(equalAddress(start.contract, address) && equalAddress(end.contract, address));
    assert.ok(equalAddress(start.recipient, recipient) && equalAddress(end.recipient, recipient));
    assert.equal(start.recipientCode, '0x');
    assert.equal(end.recipientNonce, start.recipientNonce);
    const contractHistory = difference(start.contractHistory, end.contractHistory);
    const recipientHistory = difference(start.recipientHistory, end.recipientHistory);
    const args = packed.decodedCall.args;
    assert.equal(args.length, 6);
    assert.equal(args[0], config.facility);
    assert.equal(args[1], config.incident);
    assert.equal(BigInt(args[2]), entry.id === 'restored-delivery' ? 3n : 2n);
    assert.equal(args[3], entry.id);
    assert.ok(equalAddress(args[4], recipient));
    if (failure) {
      assert.equal(BigInt(args[5]), 16n * unit);
      assert.ok(hasUserError(receipt, 'OUTSIDE_CAPACITY'));
      assert.deepEqual(contractHistory.map(tx => tx.hash), [entry.parent]);
      assert.equal(recipientHistory.length, 0);
      assert.equal(BigInt(start.contractWei), BigInt(end.contractWei));
      assert.equal(BigInt(start.recipientWei), BigInt(end.recipientWei));
      assert.equal(BigInt(entry.state.committed), 10n * unit);
    } else {
      const allocation = await finalView('get_allocation', [entry.record.id]);
      assert.deepEqual(JSON.parse(json(allocation)), entry.record);
      const amount = (entry.id === 'limited-delivery' ? 10n : 20n) * unit;
      const { id, parent } = entry.delivery;
      assert.equal(parent, entry.parent);
      assert.equal(BigInt(allocation.amount), amount);
      assert.equal(BigInt(args[5]), amount);
      assert.ok(equalAddress(allocation.recipient, recipient));
      const [send, transfer] = await Promise.all([
        rpc('gen_getStudioTransactionByHash', [id, true]), rpc('eth_getTransactionReceipt', [id]),
      ]);
      assert.equal(send.tx_id, id);
      assert.equal(send.status, 'FINALIZED');
      assert.equal(send.type, 0);
      assert.equal(send.triggered_on, 'finalized');
      assert.equal(send.triggered_by, parent);
      assert.equal(send.value_credited, true);
      assert.equal(BigInt(send.value), amount);
      assert.ok(equalAddress(send.sender, address) && equalAddress(send.recipient, recipient));
      assert.equal(transfer.status, '0x1');
      assert.equal(transfer.transactionHash, id);
      assert.ok(equalAddress(transfer.from, address) && equalAddress(transfer.to, recipient));
      assert.deepEqual(new Set(contractHistory.map(tx => tx.hash)), new Set([parent, id]));
      assert.deepEqual(recipientHistory.map(tx => tx.hash), [id]);
      assert.equal(BigInt(start.contractWei) - BigInt(end.contractWei), amount);
      assert.equal(BigInt(end.recipientWei) - BigInt(start.recipientWei), amount);
      packed.delivery = { ...entry.delivery, send, receipt: transfer };
      deliveryRows.push({ parent, send: id, allocation: allocation.id, recipient, amountWei: String(amount),
        before: { contractWei: start.contractWei, recipientWei: start.recipientWei, at: start.observedAt },
        after: { contractWei: end.contractWei, recipientWei: end.recipientWei, at: end.observedAt } });
    }
  }
  if (entry.id === 'downgrade') {
    assert.deepEqual(packed.decodedCall.args, ['LIMITED']);
    assert.equal(entry.state.restriction, 'LIMITED');
    assert.deepEqual([entry.state.ceiling, entry.state.committed, entry.state.available, entry.state.excess].map(BigInt),
      [25n * unit, 30n * unit, 0n, 5n * unit]);
  }
  if (entry.id === 'ambiguous') assert.equal(entry.state.review_required, true);
  const raw = json(packed);
  finalizedRecords.set(entry.id, raw);
  const { receipt: ignored, evmReceipt: ignoredEvm, ...publicEntry } = packed;
  compact.push({ ...publicEntry, receiptSha256: digest(raw), raw: `/verification/receipts/${entry.id}.json` });
  console.log(entry.id, entry.parent, entry.delivery?.id || entry.decision?.outcome || receipt.txExecutionResultName);
}
assert.equal(deliveryRows.length, 2);
assert.equal(events.filter(event => event.kind === 'allocation').length, 2);
const current = await finalView('get_state');
const [contractBalance, recipientBalance, chronology, recipientChronology, priorReserves, latestNonce, pendingNonce] = await Promise.all([
  rpc('eth_getBalance', [address, 'latest']), rpc('eth_getBalance', [recipient, 'latest']),
  rpc('sim_getTransactionsForAddress', [address]), rpc('sim_getTransactionsForAddress', [recipient]),
  Promise.all(stage1.baseline.previousReserves.map(async prior => ({ ...prior,
    currentWei: String(BigInt(await rpc('eth_getBalance', [prior.address, 'latest']))) }))),
  rpc('eth_getTransactionCount', [owner, 'latest']), rpc('eth_getTransactionCount', [owner, 'pending']),
]);
assert.ok(priorReserves.every(prior => prior.currentWei === prior.balanceWei));
assert.equal(latestNonce, pendingNonce);
assert.equal(BigInt(latestNonce) - BigInt(stage1.baseline.latest), 10n);
assert.equal(BigInt(contractBalance), 70n * unit);
assert.equal(BigInt(current.committed), 30n * unit);
assert.equal(BigInt(current.available), 0n);
assert.equal(BigInt(current.generation), 5n);
assert.ok(current.funded && current.review_required && current.restriction === 'LIMITED');
assert.equal(recipientBalance, deliveryRows[1].after.recipientWei);
assert.equal(BigInt(recipientBalance) - BigInt(deliveryRows[0].before.recipientWei), 30n * unit);
assert.deepEqual(new Set(chronology.map(tx => tx.hash)),
  new Set([...capture.steps.map(step => step.parent), ...deliveryRows.map(row => row.send)]));
const firstSnapshot = capture.steps.find(step => step.id === 'limited-delivery').before;
assert.deepEqual(new Set(recipientChronology.map(tx => tx.hash)),
  new Set([...firstSnapshot.recipientHistory.map(tx => tx.hash), ...deliveryRows.map(row => row.send)]));
let reserve = BigInt(contractBalance);
let recipientCredit = BigInt(recipientBalance);
for (const delivery of [...deliveryRows].reverse()) {
  assert.equal(BigInt(delivery.after.contractWei), reserve);
  assert.equal(BigInt(delivery.after.recipientWei), recipientCredit);
  reserve += BigInt(delivery.amountWei);
  recipientCredit -= BigInt(delivery.amountWei);
  assert.equal(BigInt(delivery.before.contractWei), reserve);
  assert.equal(BigInt(delivery.before.recipientWei), recipientCredit);
}
assert.equal(reserve, principal);
const previousFees = BigInt(stage1.baseline.previousFeeDepositsWei);
const totalDeposit = feeRows.reduce((sum, row) => sum + BigInt(row.protocolDepositWei), 0n);
assert.ok(previousFees + totalDeposit <= 1_530_000_000_000_000_000n);
const checkedAt = new Date().toISOString();
const reconciliation = { checkedAt, chainId: 61999, contract: address, recipient, sourceSha256: capture.sourceSha256,
  principalWei: String(principal), deliveredWei: String(30n * unit), contractBalance, recipientBalance,
  priorFacilityProtocolDepositWei: String(previousFees), facilityProtocolDepositWei: String(totalDeposit),
  aggregateProtocolDepositWei: String(previousFees + totalDeposit),
  netFeeWei: String(feeRows.reduce((sum, row) => sum + BigInt(row.netFeeWei), 0n)),
  transfers: deliveryRows, fees: feeRows, finalState: current, priorReserves, signerNonces: { latestNonce, pendingNonce },
  balanceMethod: 'Captured latest balance observations with isolated histories, corroborated by fresh history and backward reconciliation from final balances',
};
mkdirSync(`${publicDir}/receipts`, { recursive: true });
mkdirSync(archiveDir, { recursive: true });
for (const [id, raw] of finalizedRecords) writeFileSync(`${publicDir}/receipts/${id}.json`, raw);
writeFileSync(`${archiveDir}/wallet-session.json`, json(capture));
writeFileSync(`${archiveDir}/stage2-wallet-session.json`, readFileSync(file));
writeFileSync(`${archiveDir}/independent-reconciliation.json`, json(reconciliation));
writeFileSync(`${publicDir}/reconciliation.json`, json(reconciliation));
writeFileSync(`${publicDir}/index.json`, json({ ...capture, checkedAt, steps: compact, runStatus: 'complete' }));
console.log('Verified both deliveries, all ten parent receipts, final decisions, and the aggregate fee cap.');
