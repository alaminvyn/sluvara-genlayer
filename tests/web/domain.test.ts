import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAIN_ID, UNIT, gen, MAX_FEE, parseUnits, quoteCurrent, RECIPIENT, SIGNER, units, verifyQuote, type Hex, type WalletProvider } from '../../src/domain.ts';
import { guardWalletSend } from '../../src/wallet.ts';
import { hasUserError, reconciliation, type Snapshot } from '../../src/chain.ts';

test('unit conversion keeps all wei precise', () => {
  assert.equal(parseUnits('0.00000000001'), 1n);
  assert.equal(parseUnits('100'), 100n * UNIT);
  assert.equal(units(10n * UNIT), '10');
  assert.equal(gen(10n * UNIT), '0.000001');
  for (const bad of ['0', '-1', '1e-1', '1.000000000001', '', ' 1', 'Infinity']) assert.equal(parseUnits(bad), null);
});

test('quotes fail on changed principal, oversized fee or expiry', () => {
  const quote = { verification: { status: 'verified' }, feeValue: MAX_FEE, userValue: 0n, total: MAX_FEE };
  assert.ok(verifyQuote(quote, 0n));
  assert.ok(!verifyQuote(quote, 1n));
  assert.ok(!verifyQuote({ ...quote, feeValue: MAX_FEE + 1n, total: MAX_FEE + 1n }, 0n));
  assert.ok(!verifyQuote({ ...quote, verification: { status: 'mismatch' } }, 0n));
  assert.ok(quoteCurrent(10, 90_010));
  assert.ok(!quoteCurrent(10, 90_011));
});

test('wallet forwards one signature for the approved network, account and exact fee', async () => {
  let forwarded = 0;
  let account: Hex = SIGNER;
  const tx = ('0x' + '1'.repeat(64)) as Hex;
  const provider: WalletProvider = { async request({ method }) {
    if (method === 'eth_accounts') return [account];
    if (method === 'eth_chainId') return '0xf22f';
    if (method === 'eth_sendTransaction') { forwarded++; return tx; }
    throw new Error(method);
  }};
  let stored = 0;
  const guard = () => guardWalletSend({ provider, wallet: { account: SIGNER, chain: CHAIN_ID }, destination: RECIPIENT,
    expectedValue: 16n, permitted: () => true, beforeForward: async () => { stored++; }, broadcast: () => {} });
  const data = { from: SIGNER, to: RECIPIENT, chainId: '0xf22f', value: '0x10' };
  await assert.rejects(guard().request({ method: 'eth_sendTransaction', params: [{ ...data, value: '0x11' }] }), /does not match/);
  account = RECIPIENT;
  await assert.rejects(guard().request({ method: 'eth_sendTransaction', params: [data] }), /changed/);
  account = SIGNER;
  const selected = guard();
  assert.equal(await selected.request({ method: 'eth_sendTransaction', params: [data] }), tx);
  await assert.rejects(selected.request({ method: 'eth_sendTransaction', params: [data] }), /Only one/);
  assert.deepEqual([forwarded, stored], [1, 1]);
});

test('reconciliation rejects isolated balance or receipt lookalikes', () => {
  const parent = ('0x' + 'a'.repeat(64)) as Hex;
  const child = ('0x' + 'b'.repeat(64)) as Hex;
  const before: Snapshot = { startedAt: '2026-12-01T00:00:00Z', observedAt: '2026-12-01T00:00:01Z',
    contract: SIGNER, recipient: RECIPIENT, contractWei: '0x64', recipientWei: '0xa',
    recipientNonce: '0x0', recipientCode: '0x', contractHistory: [], recipientHistory: [] };
  const send = { hash: child, status: 'FINALIZED', type: 0, value: '20', triggered_by: parent };
  const after: Snapshot = { ...before, startedAt: '2026-12-01T00:01:00Z', observedAt: '2026-12-01T00:01:01Z',
    contractWei: '0x50', recipientWei: '0x1e',
    contractHistory: [{ hash: parent, status: 'FINALIZED', type: 2, value: '0' }, send], recipientHistory: [send] };
  assert.ok(reconciliation(before, after, parent, child, 20n));
  assert.ok(!reconciliation(before, { ...after, recipientWei: '0x1f' }, parent, child, 20n));
  assert.ok(!reconciliation(before, { ...after, recipientNonce: '0x1' }, parent, child, 20n));
  assert.ok(!reconciliation(before, { ...after, contractHistory: [send] }, parent, child, 20n));
});

test('over-cap proof requires an exact user error in failed leader execution', () => {
  const address = SIGNER;
  const result = Buffer.concat([Buffer.from([1]), Buffer.from('OUTSIDE_CAPACITY')]).toString('base64');
  const leader = { mode: 'leader', result };
  const receipt = { tx_id: ('0x' + 'b'.repeat(64)) as Hex, status: 'FINALIZED',
    txExecutionResultName: 'FINISHED_WITH_ERROR', sender: address, recipient: RECIPIENT, type: 2, value: '0',
    data: {}, consensus_data: { leader_receipt: [leader] } };
  assert.ok(hasUserError(receipt, 'OUTSIDE_CAPACITY'));
  assert.ok(!hasUserError(receipt, 'OUTSIDE'));
  assert.ok(!hasUserError({ ...receipt, txExecutionResultName: 'FINISHED_WITH_RETURN' }, 'OUTSIDE_CAPACITY'));
  assert.ok(!hasUserError({ ...receipt, consensus_data: { leader_receipt: [{ ...leader, mode: 'validator' }] } }, 'OUTSIDE_CAPACITY'));
});
