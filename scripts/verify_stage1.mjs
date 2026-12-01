/** Independently read and reconcile the existing Stage 1 transactions. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { abi, createClient } from 'genlayer-js';
import { studionet } from 'genlayer-js/chains';
import { TransactionHashVariant } from 'genlayer-js/types';

const sessionFile = process.argv[2] || '.local/v3-stage1-session.json';
const destination = process.argv[3] || 'evidence/consensus-repair/stage1-verification.json';
const read = path => JSON.parse(readFileSync(path));
const session = read(sessionFile);
const baseline = read('.local/v3-stage1-baseline.json');
const rehearsal = read('evidence/consensus-repair/unsigned-rehearsal.json');
const quote = read('evidence/consensus-repair/fee-budget.json');
const catalog = read('public/historical/index.json');
const expected = [
  { id: 'deploy', generation: 0, outcome: 'LOCKED' },
  { id: 'locked', generation: 1, outcome: 'LOCKED', key: 'apr20' },
  { id: 'limited', generation: 2, outcome: 'LIMITED', key: 'may14' },
];
const client = createClient({ chain: studionet });
const same = (first, second) => typeof first === 'string' && typeof second === 'string'
  && first.toLowerCase() === second.toLowerCase();
const digest = content => createHash('sha256').update(content).digest('hex');
const json = content => JSON.stringify(content, (_, field) => typeof field === 'bigint' ? String(field) : field, 2) + '\n';

async function rpc(method, params = []) {
  const response = await fetch('https://studio.genlayer.com/api', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(12000) });
  const payload = await response.json();
  assert.ok(response.ok && Object.hasOwn(payload, 'result') && !payload.error, payload.error?.message || method);
  return payload.result;
}

const observed = { verifiedAt: new Date().toISOString(), baseline, session, parents: [] };
try {
  assert.equal(session.phase, 'v3-stage1');
  assert.equal(Number(await rpc('eth_chainId')), 61999);
  assert.ok(rehearsal.allPassed && session.sourceSha256 === rehearsal.sha256 && session.historicalRevision === rehearsal.historicalRevision);
  const steps = session.steps;
  assert.ok(steps.length > 0 && steps.length <= expected.length && steps.every(step => step.parent));
  observed.parents = await Promise.all(steps.map(async entry => ({
    key: entry.id, parent: entry.parent,
    studio: await rpc('gen_getStudioTransactionByHash', [entry.parent, true]),
    evm: await rpc('eth_getTransactionReceipt', [entry.parent]),
  })));
  const address = session.contract || observed.parents[0]?.studio?.recipient;
  assert.match(address, /^0x[0-9a-f]{40}$/i);
  observed.address = address;
  const final = (functionName, args = []) => client.readContract({
    address, functionName, args, transactionHashVariant: TransactionHashVariant.LATEST_FINAL,
  });
  const [config, state, policy, apr20, may14, bytes, balance, facilityHistory, recipientBalance, reserves, latest, pending] = await Promise.all([
    final('get_config'), final('get_state'), final('finalized_policy_checkpoint'), final('get_decision', ['apr20']),
    final('get_decision', ['may14']), client.getContractCode(address), rpc('eth_getBalance', [address, 'latest']),
    rpc('sim_getTransactionsForAddress', [address]), rpc('eth_getBalance', [baseline.recipient, 'latest']),
    Promise.all(baseline.previousReserves.map(async reserve => ({ ...reserve,
      actualWei: BigInt(await rpc('eth_getBalance', [reserve.address, 'latest'])).toString() }))),
    rpc('eth_getTransactionCount', [baseline.signer, 'latest']), rpc('eth_getTransactionCount', [baseline.signer, 'pending']),
  ]);
  const decisions = { apr20, may14 };
  Object.assign(observed, { config, state, policy, decisions, balance, facilityHistory, recipientBalance,
    reserves, signerNonces: { latest, pending }, sourceSha256: digest(bytes) });
  assert.equal(bytes, readFileSync('contracts/sluvara.py', 'utf8'));
  assert.equal(observed.sourceSha256, rehearsal.sha256);
  assert.equal(config.policy_version, 'sluvara/recovery/3');
  assert.equal(config.revision, rehearsal.historicalRevision);
  assert.equal(config.incident, catalog.incident);
  assert.equal(config.scope, catalog.scope);
  assert.equal(BigInt(config.principal), 10000000000000n);
  assert.ok(same(config.allocator, baseline.signer) && same(config.guardian, baseline.signer)
    && config.recipients.length === 1 && same(config.recipients[0], baseline.recipient));
  assert.ok(reserves.every(reserve => reserve.balanceWei === reserve.actualWei));
  assert.equal(BigInt(recipientBalance), BigInt(baseline.recipientBalanceWei));
  assert.equal(latest, pending);
  assert.equal(BigInt(latest) - BigInt(baseline.latest), BigInt(steps.length));
  const fees = [];
  for (const [index, { key, parent, studio, evm }] of observed.parents.entries()) {
    const action = expected[index];
    assert.equal(key, action.id);
    assert.equal(studio?.tx_id, parent);
    assert.equal(studio.status, 'FINALIZED');
    assert.equal(studio.consensus_history?.latestDecision?.status, 'ACCEPTED');
    const votes = Object.values(studio.consensus_data?.votes || {});
    assert.ok(votes.filter(vote => vote === 'agree').length > votes.filter(vote => vote === 'disagree').length);
    assert.equal(studio.txExecutionResultName, 'FINISHED_WITH_RETURN');
    assert.ok(same(studio.sender, baseline.signer) && same(studio.recipient, address));
    assert.equal(evm.transactionHash, parent);
    assert.equal(evm.status, '0x1');
    assert.ok(same(evm.from, baseline.signer) && same(evm.to, studionet.consensusMainContract.address));
    assert.equal(BigInt(studio.value), 0n);
    assert.equal(BigInt(studio.fees.userValue), 0n);
    const deposit = BigInt(studio.fees.deposit);
    assert.equal(deposit, BigInt(quote.rows[index].depositWei));
    assert.equal(deposit, BigInt(steps[index].quote.feeWei));
    assert.ok(deposit <= BigInt(quote.perTransactionCap));
    const refund = BigInt(studio.data.fee_accounting.total_refunded);
    assert.ok(refund >= 0n && refund <= deposit);
    fees.push({ key, parent, deposit, refund, net: deposit - refund, votes });
    if (action.key) {
      const decoded = abi.calldata.decode(Buffer.from(studio.data.calldata, 'base64'));
      const call = decoded instanceof Map ? Object.fromEntries(decoded) : decoded;
      assert.equal(call[''], 'review');
      assert.deepEqual(call.args, [action.key]);
      const decision = decisions[action.key];
      assert.equal(decision.key, action.key);
      assert.equal(decision.outcome, action.outcome);
      assert.equal(Number(decision.generation), action.generation);
      assert.equal(decision.policy_hash, config.policy_hash);
      assert.equal(decision.scope, config.scope);
      assert.equal(decision.digest, catalog.packets.find(packet => packet.id === action.key)?.sha256);
    }
  }
  const last = expected[steps.length - 1];
  assert.equal(state.stage, last.outcome);
  assert.equal(Number(state.generation), last.generation);
  assert.equal(Number(policy.generation), last.generation);
  assert.equal(state.evidence_stage, last.outcome);
  assert.equal(BigInt(state.ceiling), last.outcome === 'LIMITED' ? 2500000000000n : 0n);
  assert.ok(!state.funded && !policy.funded && !state.review_required && !state.restriction);
  assert.ok([state.available, state.committed, state.native_balance, balance].every(value => BigInt(value) === 0n));
  assert.deepEqual(Object.keys(decisions).filter(key => Object.keys(decisions[key]).length),
    expected.slice(1, steps.length).map(action => action.key));
  assert.deepEqual(new Set(facilityHistory.map(entry => entry.hash)), new Set(steps.map(entry => entry.parent)));
  assert.ok(facilityHistory.every(entry => entry.status === 'FINALIZED' && entry.type !== 0 && BigInt(entry.value) === 0n));
  observed.fees = fees;
  observed.stage1Deposits = fees.reduce((total, fee) => total + fee.deposit, 0n);
  observed.aggregateDeposits = BigInt(baseline.previousFeeDepositsWei) + observed.stage1Deposits;
  observed.stage1NetFees = fees.reduce((total, fee) => total + fee.net, 0n);
  assert.ok(observed.stage1Deposits <= BigInt(quote.stage1.depositWei) && observed.aggregateDeposits <= BigInt(quote.currentCap));
  observed.verdict = steps.length === expected.length && !session.halted ? 'PASS' : 'INCOMPLETE';
} catch (error) {
  observed.verdict = 'FAIL';
  observed.verificationError = error.message;
  process.exitCode = 1;
} finally {
  writeFileSync(destination, json(observed));
  console.log(json({ verdict: observed.verdict, contract: observed.address, generation: observed.state?.generation,
    evidenceStage: observed.state?.stage, funded: observed.state?.funded, available: observed.state?.available,
    depositsWei: observed.stage1Deposits, aggregateDepositsWei: observed.aggregateDeposits, issue: observed.verificationError,
    parents: observed.parents.map(entry => ({ action: entry.key, parent: entry.parent, status: entry.studio?.status,
      consensus: entry.studio?.consensus_history?.latestDecision?.status })) }));
}
